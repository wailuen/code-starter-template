// Self-tests for `.harness/bin/find-leftovers.mjs` and `.harness/lib/leftovers.cjs`: the script
// lists this project's long-running processes and never another folder's, never itself, a
// session, a terminal host, an editor or an interactive shell, and scrubs secrets from command
// lines on a best-effort basis (the shapes below).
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
const { parsePs, parseComm, parseLsofFields, scrubCommand, neverOffered, pickProcesses, parseProfileRow } = require("../lib/leftovers.cjs");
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
    "  206     1    00:05 /Applications/Claude.app/Contents/MacOS/claude --add-dir /home/u/app",
    "  300   204    00:01 node /home/u/app/.harness/bin/find-leftovers.mjs",
  ].join("\n"));
  const comm = parseComm(["100 /bin/zsh", "200 node", "201 python3", "202 node", "203 node", "204 /Applications/Claude.app/Contents/MacOS/claude", "205 node", "206 /Applications/Claude.app/Contents/MacOS/claude", "300 node"].join("\n"));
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
  for (const pid of [202, 204, 206, 300, 100]) assert.ok(!pids.includes(pid), `listed ${pid}`);
});

test("a port the project profile names is listed, marked as a port match only", () => {
  const got = pickProcesses({ ...fixture(), ports: ["3000"] });
  const p = got.find((x) => x.pid === 205);
  assert.ok(p, "port match not listed");
  assert.match(p.why.join(), /may be another project's/);
});

test("secrets in command lines are replaced", () => {
  const S = "SECRETVALUE";
  const cases = [
    `node s.js --token=${S}`, `node s.js --password ${S}`, `API_KEY=${S} node s.js`,
    `psql postgres://user:${S}@db/x`, `git clone https://${S}@github.com/o/r`, `node s.js --auth-token ${S}`,
    `STRIPE_KEY=${S} npm run dev`, `zsh -c OPENAI_KEY=${S} npm run dev`, `node s.js --key ${S}`, `node s.js --pass ${S}`,
    `openssl enc -pass pass:${S}`, `redis-server --requirepass ${S}`, `redis-cli -a ${S}`, `mysql -p${S}`,
    `sshpass -p ${S} ssh h`, `tool -t ${S}`, `tool --jwt ${S}`, `tool --bearer=${S}`, `tool --webhook-signing-key ${S}`,
    `java -Ddb.pass=${S} -jar a.jar`, `curl -H Authorization: Bearer ${S} http://h`, `curl https://h/x?access_token=${S}`,
    `curl https://h/x?a=1&password=${S}`, `docker run --env=DB_PASSWORD=${S} img`, `docker run -e=X=${S} img`,
    `node s.js --config {"password":"${S}"}`, `node s.js '{"password":"${S}"}'`, `psql postgres://u:p@ss${S}@db/x`,
    `tool --secret -${S}`, `tool --webhook https://hooks.example/services/${S}`,
  ];
  for (const cmd of cases) assert.ok(!scrubCommand(cmd).includes(S), scrubCommand(cmd));
  assert.equal(scrubCommand("node /home/u/app/server.js --port 3000"), "node /home/u/app/server.js --port 3000");
  assert.equal(scrubCommand("npm run dev"), "npm run dev");
  const listed = pickProcesses(fixture()).find((p) => p.pid === 203);
  assert.ok(!listed.command.includes("SECRETVALUE"));
});

test("sessions, terminal hosts, editors and interactive shells are never offered", () => {
  for (const [exe, cmd] of [
    ["/Applications/Claude.app/Contents/MacOS/claude", "claude"], ["/home/u/.local/share/claude/versions/2.1.333", "/home/u/.local/share/claude/versions/2.1.333 --add-dir /home/u/app"],
    ["node", "node /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js --add-dir /home/u/app"], ["codex", "codex --cd /home/u/app"],
    ["tmux", "tmux new-session -c /home/u/app"], ["screen", "screen -S x"], ["/usr/bin/vim", "vim /home/u/app/a.js"],
    ["/Applications/Visual Studio Code.app/Contents/MacOS/code", "code /home/u/app"], ["-zsh", "-zsh"], ["/bin/zsh", "/bin/zsh -l"],
  ]) assert.equal(neverOffered(exe, cmd), true, cmd);
  for (const [exe, cmd] of [
    ["/Applications/Visual Studio Code.app/Contents/MacOS/Code", "/Applications/Visual Studio Code.app/Contents/MacOS/Code"],
    ["/Applications/Cursor.app/Contents/MacOS/Cursor", "/Applications/Cursor.app/Contents/MacOS/Cursor"],
    ["/Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper.app/Contents/MacOS/Code Helper", "/Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper.app/Contents/MacOS/Code Helper --type=renderer"],
    ["/bin/zsh", "/bin/zsh -i"], ["node", "node --max-old-space-size=4096 /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js"],
    ["npm", "npm exec @anthropic-ai/claude-code"], ["tmux", "tmux: server"], ["zellij", "zellij"], ["/usr/bin/pwsh", "pwsh"],
  ]) assert.equal(neverOffered(exe, cmd), true, cmd);
  for (const [exe, cmd] of [
    ["/bin/zsh", "/bin/zsh -c npm run dev"], ["/bin/bash", "bash -lc npm run dev"], ["/bin/bash", "/bin/bash scripts/dev.sh"],
    ["/bin/bash", "/bin/bash ../../other/loop.sh"], ["node", "node server.js"], ["node", "node /Users/x/codex/server.js"],
    ["node", "node /Users/x/claude-code/server.js"],
  ]) assert.equal(neverOffered(exe, cmd), false, cmd);
});

test("a process started by a running session is listed apart, as not offered", () => {
  const procs = parsePs(["  10     1  1:00 /Applications/Claude.app/Contents/MacOS/claude", "  11    10  0:30 node /home/u/app/mcp.js", "  12     1  0:30 node /home/u/app/old.js"].join("\n"));
  const comm = parseComm(["10 /Applications/Claude.app/Contents/MacOS/claude", "11 node", "12 node"].join("\n"));
  const got = pickProcesses({ procs, comm, listeners: new Map(), cwds: new Map(), main: MAIN, wt: WT, selfPid: 999 });
  assert.equal(got.find((p) => p.pid === 11).underSession, 10);
  assert.equal(got.find((p) => p.pid === 12).underSession, null);
});

test("a container tool is marked: stopping it can stop containers", () => {
  const got = pickProcesses({ procs: parsePs("  60     1  0:30 docker compose up"), comm: parseComm("60 /usr/local/bin/docker"), listeners: new Map(), cwds: parseLsofFields("p60\nn/home/u/app"), main: MAIN, wt: WT, selfPid: 999 });
  assert.match(got[0].why.join(), /container tool/);
});

test("a project folder named codex is not mistaken for a session", () => {
  const procs = parsePs("  50     1  0:30 node server.js");
  const got = pickProcesses({ procs, comm: parseComm("50 node"), listeners: new Map(), cwds: parseLsofFields("p50\nn/home/u/codex"), main: "/home/u/codex", wt: "/home/u/.codex-wt", selfPid: 999 });
  assert.deepEqual(got.map((p) => p.pid), [50]);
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
    const watcher = await new Promise((resolve, reject) => {
      const k = spawn(process.execPath, ["-e", "console.log('ready'); setInterval(() => {}, 1000)", "watching"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] });
      kids.push(k);
      k.stdout.once("data", () => resolve(k));
      k.once("error", reject);
    });
    const out = execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8" });
    const got = JSON.parse(out);
    // Run from inside a Claude Code session, the test's own servers are filed under underSession.
    const pids = [...got.processes, ...got.underSession].map((p) => p.pid);
    assert.ok(pids.includes(inFolder.pid), "server in the project folder not listed");
    assert.ok(pids.includes(byArg.pid), "process naming the project folder not listed");
    assert.ok(pids.includes(watcher.pid), "non-listening process in the project folder not listed");
    assert.ok([...got.processes, ...got.underSession].every((p) => p.started && p.started !== "unknown"), "start time missing");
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

test("live: Not checked names containers the profile row leaves out or no container tool can see", { skip: process.platform === "win32" ? "not on Windows" : false }, () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  const root = path.join(base, "proj");
  try {
    mkdirSync(path.join(root, ".harness/guides"), { recursive: true });
    const profile = path.join(root, ".harness/guides/project-profile.md");
    writeFileSync(profile, "| Long-running processes and their ports | ports: 47393 |\n");
    let text = execFileSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8" });
    assert.match(text, /names no compose project or label/);
    writeFileSync(profile, "| Long-running processes and their ports | ports: 47393; compose project: `probe` |\n");
    const bin = path.join(base, "bin");
    mkdirSync(bin);
    for (const tool of ["ps", "lsof", "id"]) {
      const where = execFileSync("sh", ["-c", `command -v ${tool} || true`], { encoding: "utf8" }).trim();
      if (where) execFileSync("ln", ["-s", where, path.join(bin, tool)]);
    }
    text = execFileSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8", env: { ...process.env, PATH: bin } });
    assert.match(text, /neither `docker` nor `podman` was found/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("live: a command line naming the project through the short form of a /private path is listed", { skip: process.platform !== "darwin" ? "macOS only" : false }, async () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  if (!base.startsWith("/private/")) return;
  const root = path.join(base, "proj");
  mkdirSync(root);
  const k = spawn(process.execPath, ["-e", "console.log('ready'); setInterval(() => {}, 1000)", path.join(base.slice("/private".length), "proj", "x")], { cwd: base, stdio: ["ignore", "pipe", "ignore"] });
  try {
    await new Promise((resolve, reject) => { k.stdout.once("data", resolve); k.once("error", reject); });
    const got = JSON.parse(execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8" }));
    assert.ok([...got.processes, ...got.underSession].some((p) => p.pid === k.pid), "short-form path not matched");
  } finally {
    k.kill();
    rmSync(base, { recursive: true, force: true });
  }
});
