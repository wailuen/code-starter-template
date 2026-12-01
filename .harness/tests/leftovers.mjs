// Self-tests for `.harness/bin/find-leftovers.mjs` and `.harness/lib/leftovers.cjs`: the script
// lists this project's long-running processes and never another folder's, never itself or a
// Claude Code session, and never prints a secret from a command line.
// Run from the repository root: `node --test ".harness/tests/*.mjs"`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { parsePs, parseComm, parseLsofFields, scrubCommand, pickProcesses, parseProfileRow } = require("../lib/leftovers.cjs");
const SCRIPT = fileURLToPath(new URL("../bin/find-leftovers.mjs", import.meta.url));

const MAIN = "/home/u/app";
const WT = "/home/u/.app-wt";

function fixture() {
  const procs = parsePs([
    "  100     1    10:00 /bin/zsh",
    "  200   100    00:05 node /home/u/app/node_modules/.bin/vite",
    "  201   100    00:05 python3 -m http.server 8000",
    "  202   100    00:05 node /home/u/app-old/server.js",
    "  203   100    00:05 node /home/u/.app-wt/feat-x/server.js --token=SECRETVALUE",
    "  204   100    00:05 /Applications/Claude.app/Contents/MacOS/claude --cwd /home/u/app",
    "  205   100    00:05 node /elsewhere/server.js",
    "  300   204    00:01 node /home/u/app/.harness/bin/find-leftovers.mjs",
  ].join("\n"));
  const comm = parseComm(["100 /bin/zsh", "200 node", "201 python3", "202 node", "203 node", "204 /Applications/Claude.app/Contents/MacOS/claude", "205 node", "300 node"].join("\n"));
  const listeners = parseLsofFields(["p201", "n*:8000", "p205", "n127.0.0.1:3000", "p202", "n*:4000"].join("\n"));
  const cwds = parseLsofFields(["p201", "n/home/u/app", "p205", "n/elsewhere", "p202", "n/home/u/app-old"].join("\n"));
  return { procs, comm, listeners, cwds, main: MAIN, wt: WT, selfPid: 300 };
}

test("lists processes by command line or by working folder, and no others", () => {
  const got = pickProcesses(fixture());
  assert.deepEqual(got.map((p) => p.pid).sort(), [200, 201, 203]);
  assert.match(got.find((p) => p.pid === 201).why.join(), /runs in this project's folders/);
});

test("never lists a look-alike folder, a Claude Code session, or the script's own ancestors", () => {
  const pids = pickProcesses(fixture()).map((p) => p.pid);
  for (const pid of [202, 204, 300, 100]) assert.ok(!pids.includes(pid), `listed ${pid}`);
});

test("a port the project profile names is listed, marked as a port match only", () => {
  const got = pickProcesses({ ...fixture(), ports: ["3000"] });
  const p = got.find((x) => x.pid === 205);
  assert.ok(p, "port match not listed");
  assert.match(p.why.join(), /may be another project's/);
});

test("secrets in command lines are replaced", () => {
  const cases = [
    ["node s.js --token=SECRETVALUE", "SECRETVALUE"],
    ["node s.js --password SECRETVALUE", "SECRETVALUE"],
    ["API_KEY=SECRETVALUE node s.js", "SECRETVALUE"],
    ["psql postgres://user:SECRETVALUE@db/x", "SECRETVALUE"],
    ["git clone https://SECRETVALUE@github.com/o/r", "SECRETVALUE"],
    ["node s.js --auth-token SECRETVALUE", "SECRETVALUE"],
  ];
  for (const [cmd, secret] of cases) assert.ok(!scrubCommand(cmd).includes(secret), scrubCommand(cmd));
  assert.equal(scrubCommand("node /home/u/app/server.js --port 3000"), "node /home/u/app/server.js --port 3000");
  const listed = pickProcesses(fixture()).find((p) => p.pid === 203);
  assert.ok(!listed.command.includes("SECRETVALUE"));
});

test("the profile row is read only when it is filled in", () => {
  assert.equal(parseProfileRow("| Long-running processes and their ports | `<unset>` — ... |"), null);
  assert.equal(parseProfileRow("| Other | x |"), null);
  assert.deepEqual(parseProfileRow("| Long-running processes and their ports | ports: 3000, 5173; compose project: `myapp`; label: `com.myapp.test` |"),
    { ports: ["3000", "5173"], composeProject: "myapp", label: "com.myapp.test" });
});

// Live: start real processes and run the script. Needs `ps` and `lsof` (macOS and most Linux).
function have(cmd) {
  try { execFileSync("sh", ["-c", `command -v ${cmd}`], { stdio: "ignore" }); return true; } catch { return false; }
}

test("live: finds a server in the project folder and one named on its command line, not one elsewhere", { skip: process.platform === "win32" || !have("lsof") ? "needs ps and lsof (not on this machine)" : false }, async () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  const root = path.join(base, "proj");
  const other = path.join(base, "other");
  mkdirSync(root);
  mkdirSync(other);
  const server = "require('net').createServer().listen(0, '127.0.0.1', () => console.log('ready')); setInterval(() => {}, 1000)";
  const kids = [];
  const start = (cwd, extra = []) => new Promise((resolve, reject) => {
    const k = spawn(process.execPath, ["-e", server, ...extra], { cwd, stdio: ["ignore", "pipe", "ignore"] });
    kids.push(k);
    k.stdout.once("data", () => resolve(k));
    k.once("error", reject);
  });
  try {
    writeFileSync(path.join(root, "x"), "");
    const inFolder = await start(root);
    const byArg = await start(other, [path.join(root, "x"), "--token=LIVESECRET"]);
    const elsewhere = await start(other);
    const out = execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8" });
    const got = JSON.parse(out);
    const pids = got.processes.map((p) => p.pid);
    assert.ok(pids.includes(inFolder.pid), "server in the project folder not listed");
    assert.ok(pids.includes(byArg.pid), "process naming the project folder not listed");
    assert.ok(!pids.includes(elsewhere.pid), "server in another folder listed");
    assert.ok(!pids.includes(process.pid), "the test itself listed");
    assert.ok(!out.includes("LIVESECRET"), "secret printed");
    const text = execFileSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8" });
    assert.match(text, /Lists only; nothing was stopped/);
    assert.ok(!text.includes("None running"));
  } finally {
    for (const k of kids) k.kill();
    rmSync(base, { recursive: true, force: true });
  }
});

test("live: an empty project folder gives \"None running\"", { skip: process.platform === "win32" ? "not on Windows" : false }, () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  try {
    const text = execFileSync(process.execPath, [SCRIPT, "--root", path.join(base, "empty")], { encoding: "utf8" });
    assert.match(text, /None running\./);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
