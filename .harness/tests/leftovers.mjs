// Self-tests for `.harness/bin/find-leftovers.mjs` and `.harness/lib/leftovers.cjs`. The property:
// a matched process is OFFERED for a stop only when the top of its tree has lost its starter
// (parent pid 1), that tree has no terminal and no session, terminal host, editor or interactive
// shell, and the system does not manage it; every other match is INFORMATION; nothing that
// matches is hidden; and no command-line argument is printed.
// Run from the repository root: `node --test ".harness/tests/*.mjs"`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { parseSnapshot, parseCommands, parseLsofFields, decodeLsofName, undecodedName, parseLaunchctl, protectedKind, classify, parseProfileRow } = require("../lib/leftovers.cjs");
const SCRIPT = fileURLToPath(new URL("../bin/find-leftovers.mjs", import.meta.url));

const MAIN = "/home/u/app";
const WT = "/home/u/.app-wt";
const T = "Tue Dec  1 10:00:00 2026";

// rows: [pid, ppid, tty, program, command, cwd, uid?]
function world(rows, { managed = new Set(), ports = [], listen = [] } = {}) {
  const snap = parseSnapshot(rows.map(([pid, ppid, tty, prog, , , uid = 501]) => `${pid} ${ppid} ${uid} ${tty} ${T} ${prog}`).join("\n"));
  const commands = parseCommands(rows.map(([pid, , , , cmd]) => `${pid} ${cmd}`).join("\n"));
  const cwds = parseLsofFields(rows.filter((r) => r[5]).map(([pid, , , , , cwd]) => `p${pid}\nn${cwd}`).join("\n"));
  const listeners = parseLsofFields(listen.map(([pid, port]) => `p${pid}\nn*:${port}`).join("\n"));
  return classify({ snap, commands, cwds, listeners, mainRoots: [MAIN], wtRoots: [WT], ports, selfPid: 999, managed, uid: 501 });
}
const pidsOf = (list) => list.map((p) => p.pid).sort((a, b) => a - b);

test("an orphaned tree of this project with no terminal is offered, wrapper and children alike", () => {
  const r = world([
    [10, 1, "??", "zsh", "/bin/zsh -c npm run dev", `${WT}/feat`],
    [11, 10, "??", "node", "npm run dev", `${WT}/feat`],
    [12, 11, "??", "node", "node vite", `${WT}/feat`],
  ], { listen: [[12, "5173"]] });
  assert.deepEqual(pidsOf(r.offered), [10, 11, 12]);
  assert.equal(r.offered.find((p) => p.pid === 10).below, 2);
});

test("anything under a living session, shell or terminal is information, whatever its name", () => {
  const r = world([
    [20, 1, "??", "tmux", "tmux new-session -s x", MAIN],
    [21, 20, "ttys001", "zsh", "-zsh", MAIN],
    [22, 21, "ttys001", "node", "node /opt/homebrew/bin/codex", MAIN],
    [23, 22, "??", "codex", "codex", MAIN],
    [24, 23, "??", "node", "npm run dev", MAIN],
    [25, 21, "ttys001", "bash", "/bin/bash --init-file /x/shellIntegration-bash.sh", MAIN],
    [26, 21, "ttys001", "2.1.332", "/home/u/.local/share/claude/versions/2.1.332", MAIN],
    [28, 1, "??", "chrome_crashpad_", "/Applications/Google Chrome.app/Contents/Frameworks/x/chrome_crashpad_handler", MAIN],
    [27, 26, "??", "node", "node server.js", MAIN],
  ]);
  assert.deepEqual(r.offered, []);
  assert.deepEqual(pidsOf(r.information), [20, 21, 22, 23, 24, 25, 26, 27, 28]);
});

test("the tree and terminal checks protect even when no name rule matches", () => {
  const r = world([
    [30, 1, "??", "mysterymux", "mysterymux server", MAIN],
    [31, 30, "ttys002", "weirdsh", "weirdsh", MAIN],
    [32, 30, "??", "node", "node server.js", MAIN],
  ]);
  assert.deepEqual(r.offered, []);
  assert.match(r.information.find((p) => p.pid === 32).reason, /terminal/);
});

test("names only move a process to information: a protected kind under an orphan blocks the offer", () => {
  const r = world([
    [40, 1, "??", "tmux", "tmux new-session -d", MAIN],
    [41, 40, "??", "node", "node server.js", MAIN],
  ]);
  assert.deepEqual(r.offered, []);
  assert.deepEqual(pidsOf(r.information), [40, 41]);
});

test("a tree the system manages, a port-only match, or an unreadable parent is information", () => {
  const r = world([
    [50, 1, "??", "node", "node agent.js", MAIN],
    [51, 1, "??", "node", "node /elsewhere/server.js", "/elsewhere"],
    [52, 4242, "??", "node", "node server.js", MAIN],
  ], { managed: new Set([50]), ports: ["3000"], listen: [[51, "3000"]] });
  assert.deepEqual(r.offered, []);
  assert.match(r.information.find((p) => p.pid === 50).reason, /manages/);
  assert.match(r.information.find((p) => p.pid === 51).reason, /port match only/);
  assert.match(r.information.find((p) => p.pid === 52).reason, /could not be read/);
  assert.deepEqual(world([[53, 1, "??", "node", "node s.js", MAIN]], { managed: null }).offered, []);
});

test("a copied or mirrored folder, a command-only match and another user's process are information", () => {
  const r = world([
    [80, 1, "??", "node", "node /home/u/app copy/server.js", "/home/u/app copy"],
    [81, 1, "??", "node", "node /backup/home/u/app/server.js", "/backup/home/u/app"],
    [82, 1, "??", "node", "node /home/u/app/server.js", "/tmp"],
    [83, 1, "??", "node", "node server.js", MAIN, 0],
  ]);
  assert.deepEqual(r.offered, []);
  assert.deepEqual(pidsOf(r.information), [82, 83]);
  assert.match(r.information.find((p) => p.pid === 82).reason, /only its command/);
  assert.match(r.information.find((p) => p.pid === 83).reason, /another user/);
});

test("an orphaned top that only names the project in its command, but runs elsewhere, makes its tree information", () => {
  const r = world([
    [90, 1, "??", "node", "node /home/u/app/scripts/runner.js", "/tmp"],
    [91, 90, "??", "node", "node server.js", MAIN],
  ]);
  assert.deepEqual(r.offered, []);
  assert.match(r.information.find((p) => p.pid === 91).reason, /not this project's/);
});

test("a project process whose starter still runs outside the project, with no terminal, is information", () => {
  const r = world([
    [70, 1, "??", "node", "PM2 v5: God Daemon", "/home/u"],
    [71, 70, "??", "node", "node server.js", MAIN],
  ]);
  assert.deepEqual(r.offered, []);
  assert.match(r.information.find((p) => p.pid === 71).reason, /not this project's/);
});

test("look-alike folders and the script's own ancestors are not listed; a folder named codex is not a session", () => {
  const snap = parseSnapshot([`60 1 501 ?? ${T} node`, `61 1 501 ?? ${T} node`, `999 62 501 ?? ${T} node`, `62 1 501 ?? ${T} zsh`].join("\n"));
  const commands = parseCommands(["60 node /home/u/app-old/s.js", "61 node server.js", "999 node find-leftovers.mjs", "62 /bin/zsh -c node find-leftovers.mjs"].join("\n"));
  const cwds = parseLsofFields(["p60", "n/home/u/app-old", "p61", "n/home/u/codex", "p999", "n/home/u/codex", "p62", "n/home/u/codex"].join("\n"));
  const r = classify({ snap, commands, cwds, listeners: new Map(), mainRoots: ["/home/u/codex"], wtRoots: ["/home/u/.codex-wt"], selfPid: 999, managed: new Set() });
  assert.deepEqual(pidsOf(r.offered), [61]);
  assert.deepEqual(r.information, []);
});

test("random trees: nothing with a living non-starter top or a terminal in its tree is offered, and nothing matched is hidden", () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let round = 0; round < 200; round++) {
    const rows = [];
    for (let pid = 100; pid < 130; pid++) {
      const ppid = rnd(4) === 0 ? 1 : 100 + rnd(Math.max(1, pid - 100)) || 1;
      const tty = rnd(5) === 0 ? "ttys003" : "??";
      const prog = ["node", "zsh", "python3", "tmux", "x"][rnd(5)];
      const cmd = prog === "zsh" ? (rnd(2) ? "-zsh" : "/bin/zsh -c x") : `${prog} s`;
      rows.push([pid, ppid === pid ? 1 : ppid, tty, prog, cmd, rnd(3) ? MAIN : "/other"]);
    }
    const r = world(rows);
    const byPid = new Map(rows.map((x) => [x[0], x]));
    for (const p of r.offered) {
      let top = p.pid;
      while (byPid.get(top)[1] !== 1) top = byPid.get(top)[1];
      const tree = [top];
      for (let i = 0; i < tree.length; i++) for (const x of rows) if (x[1] === tree[i]) tree.push(x[0]);
      assert.ok(tree.every((x) => byPid.get(x)[2] === "??"), `offered ${p.pid} has a terminal in its tree`);
      assert.ok(tree.every((x) => !protectedKind(byPid.get(x)[3], byPid.get(x)[4])), `offered ${p.pid} has a protected kind in its tree`);
    }
    const matched = rows.filter((x) => x[5] === MAIN).map((x) => x[0]).sort((a, b) => a - b);
    assert.deepEqual([...pidsOf(r.offered), ...pidsOf(r.information)].sort((a, b) => a - b), matched);
  }
});

test("the profile row is read only when it is filled in; launchctl pids are read", () => {
  assert.equal(parseProfileRow("| Long-running processes and their ports | `<unset>` — ... |"), null);
  assert.equal(parseProfileRow("| Other | x |"), null);
  assert.deepEqual(parseProfileRow("| Long-running processes and their ports | ports: 3000, 5173; compose project: `myapp`; label: `com.myapp.test` |"),
    { ports: ["3000", "5173"], composeProject: "myapp", label: "com.myapp.test" });
  assert.deepEqual([...parseLaunchctl("PID\tStatus\tLabel\n123\t0\tcom.x\n-\t0\tcom.y\n")], [123]);
});

// Live tests. They need `ps` and `lsof` (macOS and most Linux).
function have(cmd) {
  try { execFileSync("sh", ["-c", `command -v ${cmd}`], { stdio: "ignore" }); return true; } catch { return false; }
}
const live = process.platform === "win32" || !have("lsof") ? "needs ps and lsof (not on this machine)" : false;
function waitFor(check, ms = 5000) {
  const until = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tick = () => { const v = check(); if (v) resolve(v); else if (Date.now() > until) reject(new Error("timed out")); else setTimeout(tick, 100); };
    tick();
  });
}

test("live: a real orphan in the project is offered; a child of this test is information; no argument is printed", { skip: live }, async () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  const root = path.join(base, "proj");
  mkdirSync(root);
  const pidFile = path.join(base, "orphan.pid");
  const kids = [];
  let orphan = 0;
  try {
    // A detached starter that starts a detached server in the project folder, then exits: the
    // server's parent becomes pid 1 and it has no terminal, like a leftover from an ended session.
    const starter = `const c=require("child_process").spawn(process.execPath,["-e","setTimeout(()=>{},60000)","ORPHANMARKER"],{cwd:${JSON.stringify(root)},detached:true,stdio:"ignore"});require("fs").writeFileSync(${JSON.stringify(pidFile)},String(c.pid));c.unref();`;
    spawn(process.execPath, ["-e", starter], { detached: true, stdio: "ignore" }).unref();
    orphan = Number(await waitFor(() => existsSync(pidFile) && readFileSync(pidFile, "utf8")));
    await waitFor(() => execFileSync("ps", ["-o", "ppid=", "-p", String(orphan)], { encoding: "utf8" }).trim() === "1");
    const child = spawn(process.execPath, ["-e", "setTimeout(()=>{},60000)", "CHILDMARKER"], { cwd: root, stdio: "ignore" });
    kids.push(child);
    await waitFor(() => { try { return execFileSync("ps", ["-o", "pid=", "-p", String(child.pid)], { encoding: "utf8" }).trim(); } catch { return false; } });
    const out = execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8" });
    const got = JSON.parse(out);
    assert.ok(pidsOf(got.offered).includes(orphan), "orphan not offered");
    assert.ok(pidsOf(got.information).includes(child.pid), "live child not shown as information");
    assert.ok(!pidsOf(got.offered).includes(child.pid), "live child offered");
    const text = execFileSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8" });
    for (const s of [out, text]) assert.ok(!s.includes("ORPHANMARKER") && !s.includes("CHILDMARKER"), "an argument was printed");
    assert.match(text, /Offered \(the process that started its tree has ended/);
    assert.match(text, /may still belong to a running program or session/);
    // --check: same for the listed values; changed for a different start time or program.
    const item = got.offered.find((p) => p.pid === orphan);
    const check = (started, program) => { try { return execFileSync(process.execPath, [SCRIPT, "--check", String(orphan), "--started", started, "--program", program, "--root", root], { encoding: "utf8" }).trim(); } catch (e) { return String(e.stdout).trim(); } };
    assert.equal(check(item.started, item.program), "same");
    assert.match(check("Mon  1 Jan 00:00:00 2001", item.program), /^changed: the start time/);
    assert.match(check(item.started, "other"), /^changed: it now runs another program/);
    const childItem = got.information.find((p) => p.pid === child.pid);
    const checkPid = (pid, started, program) => { try { return execFileSync(process.execPath, [SCRIPT, "--check", String(pid), "--started", started, "--program", program, "--root", root], { encoding: "utf8" }).trim(); } catch (e) { return String(e.stdout).trim(); } };
    assert.match(checkPid(child.pid, childItem.started, childItem.program), /^changed: it is no longer offered/);
    process.kill(orphan);
    await waitFor(() => { try { execFileSync("ps", ["-o", "pid=", "-p", String(orphan)]); return false; } catch { return true; } });
    assert.match(check(item.started, item.program), /^changed: the process is gone/);
    orphan = 0;
  } finally {
    for (const k of kids) k.kill();
    if (orphan) { try { process.kill(orphan); } catch { /* already gone */ } }
    rmSync(base, { recursive: true, force: true });
  }
});

test("live: the process list is read the same in any language setting", { skip: process.platform === "win32" ? "not on Windows" : false }, () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  try {
    for (const LANG of ["ja_JP.UTF-8", "ko_KR.UTF-8", "zh_CN.UTF-8"]) {
      const text = execFileSync(process.execPath, [SCRIPT, "--root", path.join(base, "empty")], { encoding: "utf8", env: { ...process.env, LANG, LC_ALL: LANG } });
      assert.ok(!/could not be read/.test(text), `${LANG}: ${text}`);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("live: a process in a project folder with non-English letters is listed, in any language setting", { skip: live }, async () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  const root = path.join(base, "café-プロジェクト");
  mkdirSync(root);
  const k = spawn(process.execPath, ["-e", "console.log('ready'); setInterval(() => {}, 1000)"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] });
  // A second process runs elsewhere and only names the folder in its command line.
  const named = spawn(process.execPath, ["-e", "console.log('ready'); setInterval(() => {}, 1000)", path.join(root, "x")], { cwd: base, stdio: ["ignore", "pipe", "ignore"] });
  try {
    for (const p of [k, named]) await new Promise((resolve, reject) => { p.stdout.once("data", resolve); p.once("error", reject); });
    for (const [LANG, extra] of [[undefined], ["C"], ["ja_JP.UTF-8"], [undefined, { LANG: "xx_XX.MISSING" }], [undefined, { LC_MESSAGES: "xx_XX.MISSING" }]]) {
      const env = { ...process.env };
      for (const k of Object.keys(env)) if (k === "LANG" || k.startsWith("LC_")) delete env[k];
      if (LANG) { env.LANG = LANG; env.LC_ALL = LANG; }
      Object.assign(env, extra);
      const got = JSON.parse(execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8", env }));
      for (const p of [k, named]) assert.ok([...got.offered, ...got.information].some((q) => q.pid === p.pid), `${p === k ? "folder" : "command"} match not listed with LANG=${LANG} ${JSON.stringify(extra || {})}`);
    }
  } finally {
    k.kill();
    named.kill();
    rmSync(base, { recursive: true, force: true });
  }
});

test("lsof escapes in folder names are decoded; what cannot be decoded is flagged", () => {
  assert.equal(decodeLsofName("/home/u/proj\\\\back"), "/home/u/proj\\back");
  assert.equal(decodeLsofName("/home/u/proj\\ttab\\nline\\rcr"), "/home/u/proj\ttab\nline\rcr");
  assert.equal(decodeLsofName("/home/u/caf\\xc3\\xa9-\\xe3\\x83\\x97"), "/home/u/café-プ");
  assert.equal(decodeLsofName("/home/u/\\\\x41"), "/home/u/\\x41");
  assert.deepEqual(parseLsofFields("p7\nn/home/u/app\\\\x\\tz").get(7), ["/home/u/app\\x\tz"]);
  assert.ok(undecodedName(decodeLsofName("/home/u/a\\xffb")));
  assert.ok(undecodedName("/home/u/a^Ab"));
  assert.ok(!undecodedName("/home/u/café\\back\ttab"));
});

// Starts an idle process in `cwd`, runs `fn`, then stops it and removes `base`.
async function withIdle(base, cwd, fn) {
  const k = spawn(process.execPath, ["-e", "console.log('ready'); setInterval(() => {}, 1000)"], { cwd, stdio: ["ignore", "pipe", "ignore"] });
  try {
    await new Promise((resolve, reject) => { k.stdout.once("data", resolve); k.once("error", reject); });
    return await fn(k.pid);
  } finally {
    k.kill();
    rmSync(base, { recursive: true, force: true });
  }
}
const listedIn = (got, pid) => [...got.offered, ...got.information].some((p) => p.pid === pid);

test("live: a project folder with a backslash, tab or line break in its name is listed", { skip: live }, async () => {
  for (const name of ["proj\\back", "proj\ttab", "proj\nline"]) {
    const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
    const root = path.join(base, name);
    mkdirSync(root);
    await withIdle(base, root, (pid) => {
      const got = JSON.parse(execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8" }));
      assert.ok(listedIn(got, pid), `not listed: ${JSON.stringify(name)}`);
      assert.deepEqual(got.notChecked.filter((n) => /could not be read exactly/.test(n)), []);
    });
  }
});

test("live: an lsof that escapes non-English letters still matches; a control character is reported under Not checked", { skip: live }, async () => {
  const lsofPath = execFileSync("sh", ["-c", "command -v lsof || true"], { encoding: "utf8" }).trim();
  if (!lsofPath) return;
  for (const [name, expectListed] of [["café-プロジェクト", true], ["proj\x01ctl", false]]) {
    const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
    const root = path.join(base, name);
    mkdirSync(root);
    const bin = path.join(base, "bin");
    mkdirSync(bin);
    writeFileSync(path.join(bin, "lsof"), `#!/bin/sh\nLC_ALL=C exec ${JSON.stringify(lsofPath)} "$@"\n`, { mode: 0o755 });
    await withIdle(base, root, (pid) => {
      const got = JSON.parse(execFileSync(process.execPath, [SCRIPT, "--json", "--root", root], { encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } }));
      const noted = got.notChecked.some((n) => /could not be read exactly/.test(n));
      if (expectListed) assert.ok(listedIn(got, pid) && !noted, `${name}: listed=${listedIn(got, pid)} noted=${noted}`);
      else assert.ok(listedIn(got, pid) || noted, `${JSON.stringify(name)}: hidden with no note`);
    });
  }
});

test("live: when ps prints non-English letters as escape codes, Not checked says command lines may not have matched", { skip: live }, () => {
  const psPath = execFileSync("sh", ["-c", "command -v ps"], { encoding: "utf8" }).trim();
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  try {
    // A copy of the script in a folder with non-English letters, and a `ps` forced to the C setting.
    const copy = path.join(base, "café-copy", ".harness");
    for (const d of ["bin", "lib"]) mkdirSync(path.join(copy, d), { recursive: true });
    writeFileSync(path.join(copy, "bin/find-leftovers.mjs"), readFileSync(SCRIPT));
    writeFileSync(path.join(copy, "lib/leftovers.cjs"), readFileSync(new URL("../lib/leftovers.cjs", import.meta.url)));
    const bin = path.join(base, "bin");
    mkdirSync(bin);
    writeFileSync(path.join(bin, "ps"), `#!/bin/sh\nLC_ALL=C exec ${JSON.stringify(psPath)} "$@"\n`, { mode: 0o755 });
    const run = (env) => JSON.parse(execFileSync(process.execPath, [path.join(copy, "bin/find-leftovers.mjs"), "--json", "--root", path.join(base, "empty")], { encoding: "utf8", env })).notChecked.some((n) => /^command lines:/.test(n));
    assert.equal(run(process.env), false, "noted with the normal ps");
    assert.equal(run({ ...process.env, PATH: `${bin}:${process.env.PATH}` }), true, "not noted with a ps that prints escape codes");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("live: a --root typed in the other Unicode form of the folder name still matches", { skip: live }, async () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), "leftovers-")));
  const stored = path.join(base, "cafe\u0301");
  mkdirSync(stored);
  await withIdle(base, stored, (pid) => {
    const got = JSON.parse(execFileSync(process.execPath, [SCRIPT, "--json", "--root", path.join(base, "caf\u00e9")], { encoding: "utf8" }));
    assert.ok(listedIn(got, pid), "not listed when --root uses the composed form");
  });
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
    for (const tool of ["ps", "lsof", "id", "launchctl"]) {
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
    assert.ok([...got.offered, ...got.information].some((p) => p.pid === k.pid), "short-form path not matched");
  } finally {
    k.kill();
    rmSync(base, { recursive: true, force: true });
  }
});
