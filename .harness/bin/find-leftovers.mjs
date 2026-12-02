#!/usr/bin/env node
/**
 * find-leftovers.mjs — LIST this project's long-running processes and containers, such as ones
 * left from earlier sessions. It stops nothing and changes nothing; whether to stop any of them
 * is the user's call (`.claude/rules/worktree-isolation.md` Rule 10).
 *
 *   node .harness/bin/find-leftovers.mjs [--json] [--root <main checkout>]
 *   node .harness/bin/find-leftovers.mjs --check <pid> --started "<start time>" --program <program> [--root …]
 *
 * "This project" is the main checkout (found from any worktree with
 * `git rev-parse --git-common-dir`, or `--root`) and its sibling worktree folder
 * `<parent>/.<name>-wt/`. A process matches when its working folder is inside them, its command
 * line names a path inside them (the path must start a word and continue with "/", a quote or
 * the end of the line, so "<root> copy/x" and a bare "<root>" followed by a space do not count),
 * or it listens on a port the project profile's "Long-running processes" row names.
 *
 * Each match is either OFFERED or INFORMATION, decided from the process tree:
 *   - offered: it runs in this project's folders and belongs to this user; the top of its tree has
 *     lost the process that started it (the top's parent is the system's process starter: pid 1,
 *     or a `systemd --user` manager on Linux); the top runs in this project's folders; no process
 *     anywhere in that tree has a terminal; none is a Claude Code or Codex session, terminal host,
 *     editor or interactive shell; and the system does not manage the top (`launchctl list` on
 *     macOS, which sees only this user's services; a `.service` group on Linux, not tested). An
 *     offered process can still belong to a running program or session that left it in the
 *     background (a detached start, or a helper a program backgrounds itself); the user decides;
 *   - information: everything else, with the reason (for example its tree has a terminal, or it
 *     was started under a process that is still running). Nothing that matches is hidden, except
 *     this script and the processes that ran it.
 * Containers with the compose project or label the profile row names are listed too
 * (`docker ps` and `podman ps`, whichever is found); Rule 10's container warnings apply to them.
 *
 * No command-line arguments are printed: each process shows its start time, its program (`ucomm`;
 * a process cannot rename it on macOS, and on Linux it can), which project folder matched, its ports, its parent and how many
 * processes run below it. To see a full command, the user runs `ps -ww -o command= -p <pid>`
 * themselves; it may hold secrets.
 *
 * --check: re-reads the process list and prints "same" (exit 0) only when that pid is still
 * offered with the same start time and program (it does not compare command lines); otherwise "changed: <reason>" (exit 1). Rule 10
 * runs it right before a stop.
 *
 * Exit 0 after listing, 2 when it could not run (no git repository, no `ps`, or Windows). What it
 * could not check is printed under "Not checked", never skipped silently.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { parseSnapshot, parseCommands, parseLsofFields, undecodedName, parseLaunchctl, classify, parseProfileRow } = require("../lib/leftovers.cjs");

const args = process.argv.slice(2);
const json = args.includes("--json");
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const notChecked = [];

// Every command runs with English dates (LC_TIME=C), so start times have one fixed shape, and with
// UTF-8 text (LC_CTYPE), so folder names with non-English letters are printed as they are, not as
// escape codes. Every other language variable (LANG, LC_ALL, LC_MESSAGES, …) is removed: LC_ALL
// would override both, and a language name the system lacks makes `ps` fall back to escape codes.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "LANG" && !k.startsWith("LC_")));
Object.assign(ENV, { LC_TIME: "C", LC_CTYPE: process.platform === "darwin" ? "UTF-8" : "C.UTF-8" });
function run(cmd, argv) {
  return execFileSync(cmd, argv, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024, env: ENV });
}
function fail(msg) {
  console.error(`find-leftovers: ${msg}`);
  process.exit(2);
}

if (process.platform === "win32") fail("Windows is not supported; nothing was checked.");

let main = opt("--root");
if (args.includes("--root") && !main) fail("--root needs a folder.");
if (main) main = path.resolve(main);
else {
  try {
    main = path.dirname(run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim());
  } catch {
    fail("not inside a git repository; nothing was checked.");
  }
}
const wt = path.join(path.dirname(main), `.${path.basename(main)}-wt`);
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
// Each root with its real path and, on macOS, the short form of a path under /private (/tmp, /var),
// each in both Unicode forms (an "é" can be stored as one character or as "e" plus an accent).
const aliases = (p) => [...new Set([p, real(p)].flatMap((r) => (r.startsWith("/private/") ? [r, r.slice("/private".length)] : [r])).flatMap((r) => [r, r.normalize("NFC"), r.normalize("NFD")]))];
const mainRoots = aliases(main);
const wtRoots = aliases(wt);

let snap, commands;
try {
  const psText = run("ps", ["-wwAo", "pid=,ppid=,uid=,tty=,lstart=,ucomm="]);
  snap = parseSnapshot(psText);
  const lines = psText.split("\n").filter((l) => l.trim()).length;
  if (lines !== snap.size) notChecked.push(`${lines - snap.size} line(s) of the process list could not be read, so those processes were not checked`);
  commands = parseCommands(run("ps", ["-wwAo", "pid=,command="]));
} catch {
  fail("`ps` did not run; nothing was checked.");
}
// This script's own command line names its own path. When that path has non-English letters and
// `ps` did not print it as it is, command lines were printed as escape codes and may not match.
const selfPath = process.argv[1] || "";
if (/[^\x00-\x7f]/.test(selfPath) && !(commands.get(process.pid) || "").includes(selfPath))
  notChecked.push("command lines: `ps` printed non-English letters as escape codes, so a command that names this project may not have matched");

// lsof exits non-zero when it finds nothing or cannot read some processes; keep what it printed.
function lsof(argv) {
  try {
    return { text: run("lsof", argv) };
  } catch (e) {
    if (e.code === "ENOENT") return { missing: true };
    return { text: e.stdout ? String(e.stdout) : "", failed: e.status };
  }
}
const listen = lsof(["-nP", "-iTCP", "-sTCP:LISTEN", "-Fpn"]);
const listeners = listen.missing ? new Map() : parseLsofFields(listen.text);
let user = "";
try { user = run("id", ["-un"]).trim(); } catch { /* reported below */ }
const cwdOut = user && !listen.missing ? lsof(["-a", "-d", "cwd", "-u", user, "-Fpn"]) : { missing: true };
const cwds = cwdOut.missing ? new Map() : parseLsofFields(cwdOut.text);
if (listen.missing) notChecked.push("ports and working folders: `lsof` is not installed (only command lines were checked)");
else if (!user) notChecked.push("working folders: `id -un` did not run, so processes were not looked up by folder");
else if (!cwds.size && cwdOut.failed !== undefined) notChecked.push(`working folders: \`lsof\` returned nothing (exit ${cwdOut.failed})`);
if ([...cwds.values()].flat().some(undecodedName)) notChecked.push("working folders: some folder names could not be read exactly (bytes that are not UTF-8, or a control character), so a folder with such a name may not have matched");

// Which processes does the system manage? macOS: launchctl; Linux: a `.service` cgroup.
let managed = null;
if (process.platform === "darwin") {
  try { managed = parseLaunchctl(run("launchctl", ["list"])); } catch { notChecked.push("which processes the system manages: `launchctl list` did not run, so nothing is offered"); }
} else if (existsSync("/proc")) {
  managed = new Set();
  for (const d of readdirSync("/proc").filter((x) => /^\d+$/.test(x))) {
    try {
      const last = readFileSync(`/proc/${d}/cgroup`, "utf8").trim().split("\n").pop().split("/").pop();
      if (/\.service$/.test(last)) managed.add(Number(d));
    } catch { /* process gone */ }
  }
  notChecked.push("which processes the system manages: the Linux `.service` check has not been tested");
} else {
  notChecked.push("which processes the system manages: no way to check on this system, so nothing is offered");
}

const profilePath = path.join(main, ".harness/guides/project-profile.md");
const row = existsSync(profilePath) ? parseProfileRow(readFileSync(profilePath, "utf8")) : null;
if (!row) notChecked.push("ports and containers the project profile names: its \"Long-running processes\" row is missing or <unset>");

// Per-user service managers that adopt orphans (Linux): found from /proc/<pid>/exe, which a
// process cannot rename.
const starters = new Set();
if (process.platform === "linux") {
  for (const p of snap.values()) {
    try {
      if (/\/systemd$/.test(readlinkSync(`/proc/${p.pid}/exe`)) && /\s--user(\s|$)/.test(commands.get(p.pid) || "")) starters.add(p.pid);
    } catch { /* another user's process, or gone */ }
  }
}
const { offered, information } = classify({ snap, commands, cwds, listeners, mainRoots, wtRoots, ports: row?.ports || [], selfPid: process.pid, managed, uid: process.getuid(), starters });

if (args.includes("--check")) {
  const pid = Number(opt("--check"));
  const item = offered.find((p) => p.pid === pid);
  const info = information.find((p) => p.pid === pid);
  let verdict = "same";
  if (!snap.has(pid)) verdict = "changed: the process is gone";
  else if (snap.get(pid).started !== opt("--started")) verdict = "changed: the start time differs from the one given (copy it exactly as listed), or the pid now belongs to another process";
  else if (snap.get(pid).program !== opt("--program")) verdict = "changed: it now runs another program";
  else if (!item) verdict = `changed: it is no longer offered${info ? ` (${info.reason})` : ""}`;
  console.log(verdict);
  process.exit(verdict === "same" ? 0 : 1);
}

const containers = [];
if (row && (row.composeProject || row.label)) {
  const filters = [];
  if (row.composeProject) filters.push(`label=com.docker.compose.project=${row.composeProject}`);
  if (row.label) filters.push(`label=${row.label}`);
  let found = 0;
  for (const tool of ["docker", "podman"]) {
    try {
      run(tool, ["--version"]);
    } catch (e) {
      if (e.code === "ENOENT") continue;
    }
    found++;
    try {
      for (const f of filters) {
        const outText = run(tool, ["ps", "--filter", f, "--format", "{{.ID}}\t{{.Names}}\t{{.Image}}\t{{.RunningFor}}\t{{.Status}}"]);
        for (const l of outText.split("\n").filter(Boolean)) {
          const [id, name, image, runningFor, status] = l.split("\t");
          if (!containers.some((c) => c.id === id)) containers.push({ tool, id, name, image, runningFor, status, filter: f });
        }
      }
    } catch {
      notChecked.push(`containers: \`${tool} ps\` did not run (not running?)`);
    }
  }
  if (!found) notChecked.push("containers: neither `docker` nor `podman` was found on the search path");
} else if (row) {
  notChecked.push("containers: the project profile's \"Long-running processes\" row names no compose project or label");
}

if (json) {
  console.log(JSON.stringify({ main, worktreeFolder: wt, offered, information, containers, notChecked }, null, 2));
} else {
  const line = (p) => `process ${p.pid}, started ${p.started}, program ${p.program}, ${p.where}${p.ports.length ? `, ports ${p.ports.join(", ")}` : ""}, parent ${p.parent.pid} (${p.parent.program})${p.below ? `, ${p.below} process(es) below it` : ""}`;
  console.log(`This project: ${main} and ${wt}/`);
  console.log("Lists only; nothing was stopped. Stopping any of these needs the user (Rule 10).");
  if (!offered.length && !containers.length) console.log(information.length ? "Nothing to offer for a stop." : "None running.");
  if (offered.length) {
    console.log("Offered (the process that started its tree has ended, and nothing in that tree has a terminal;");
    console.log("it may still belong to a running program or session that left it in the background):");
    for (const p of offered) console.log(`- ${line(p)}`);
  }
  for (const c of containers) console.log(`- container ${c.name} (${c.id}, ${c.tool}), image ${c.image}, up ${c.runningFor}, ${c.status}`);
  if (information.length) {
    console.log("Information only (not offered for a stop):");
    for (const p of information) console.log(`- ${line(p)}: ${p.reason}`);
  }
  if (offered.length || information.length) console.log("To see a full command, run `ps -ww -o command= -p <pid>` yourself; it may hold secrets.");
  if (notChecked.length) {
    console.log("Not checked:");
    for (const n of notChecked) console.log(`- ${n}`);
  }
}
