#!/usr/bin/env node
/**
 * find-leftovers.mjs — LIST this project's long-running processes and containers, such as ones
 * left from earlier sessions. It stops nothing and changes nothing; whether to stop any of them
 * is the user's call (`.claude/rules/worktree-isolation.md` Rule 10).
 *
 *   node .harness/bin/find-leftovers.mjs [--json] [--root <main checkout>]
 *
 * "This project" is the main checkout (found from any worktree with
 * `git rev-parse --git-common-dir`, or `--root`) and its sibling worktree folder
 * `<parent>/.<name>-wt/`. Listed:
 *   - a process whose command line names a path inside those folders;
 *   - a process that listens on a TCP port and runs in those folders (found with `lsof`);
 *   - a process that listens on a port the project profile's "Long-running processes" row names
 *     (marked as a port match only: it may be another project's);
 *   - containers with the compose project or label that row names (found with `docker ps`).
 * Never listed: this script, the shell and Claude Code session that ran it, and any process whose
 * executable is named `claude`. Secrets in command lines are replaced with `***` (URL user names
 * and passwords, and options or variables named like a token, password or key).
 *
 * Exit 0 after listing (even when something was found), 2 when it could not run (no git
 * repository, no `ps`, or Windows). What it could not check (no `lsof`, no Docker, an unset
 * profile row) is printed under "Not checked", never skipped silently.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { parsePs, parseComm, parseLsofFields, pickProcesses, parseProfileRow } = require("../lib/leftovers.cjs");

const args = process.argv.slice(2);
const json = args.includes("--json");
const rootAt = args.indexOf("--root");
const notChecked = [];

function run(cmd, argv, opts = {}) {
  return execFileSync(cmd, argv, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024, ...opts });
}
function fail(msg) {
  console.error(`find-leftovers: ${msg}`);
  process.exit(2);
}

if (process.platform === "win32") fail("Windows is not supported; nothing was checked.");

let main;
if (rootAt >= 0) {
  main = args[rootAt + 1];
  if (!main) fail("--root needs a folder.");
  main = path.resolve(main);
} else {
  try {
    main = path.dirname(run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim());
  } catch {
    fail("not inside a git repository; nothing was checked.");
  }
}
const wt = path.join(path.dirname(main), `.${path.basename(main)}-wt`);
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const extraRoots = [...new Set([real(main), real(wt)])].filter((r) => r !== main && r !== wt);

let procs, comm;
try {
  procs = parsePs(run("ps", ["-wwAo", "pid=,ppid=,etime=,command="]));
  comm = parseComm(run("ps", ["-Ao", "pid=,comm="]));
} catch {
  fail("`ps` did not run; nothing was checked.");
}

let listeners = new Map();
let cwds = new Map();
try {
  listeners = parseLsofFields(run("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", "-Fpn"]));
} catch (e) {
  if (e.status === undefined || e.code === "ENOENT") notChecked.push("ports and working folders: `lsof` is not installed");
  // lsof exits 1 when nothing listens; that is an empty result, not a failure.
}
if (listeners.size) {
  try {
    cwds = parseLsofFields(run("lsof", ["-a", "-d", "cwd", "-p", [...listeners.keys()].join(","), "-Fpn"]));
  } catch (e) {
    if (e.stdout) cwds = parseLsofFields(e.stdout);
  }
}

const profilePath = path.join(main, ".harness/guides/project-profile.md");
const row = existsSync(profilePath) ? parseProfileRow(readFileSync(profilePath, "utf8")) : null;
if (!row) notChecked.push("ports and containers the project profile names: its \"Long-running processes\" row is missing or <unset>");

const processes = pickProcesses({ procs, comm, listeners, cwds, main, wt, extraRoots, ports: row?.ports || [], selfPid: process.pid });

const containers = [];
if (row && (row.composeProject || row.label)) {
  const filters = [];
  if (row.composeProject) filters.push(`label=com.docker.compose.project=${row.composeProject}`);
  if (row.label) filters.push(`label=${row.label}`);
  try {
    for (const f of filters) {
      const outText = run("docker", ["ps", "--filter", f, "--format", "{{.ID}}\t{{.Names}}\t{{.Image}}\t{{.RunningFor}}\t{{.Status}}"]);
      for (const l of outText.split("\n").filter(Boolean)) {
        const [id, name, image, runningFor, status] = l.split("\t");
        if (!containers.some((c) => c.id === id)) containers.push({ id, name, image, runningFor, status, filter: f });
      }
    }
  } catch {
    notChecked.push("containers: `docker ps` did not run (Docker not installed or not running)");
  }
}

if (json) {
  console.log(JSON.stringify({ main, worktreeFolder: wt, processes, containers, notChecked }, null, 2));
} else {
  console.log(`This project: ${main} and ${wt}/`);
  console.log("Lists only; nothing was stopped. Stopping any of these needs the user (Rule 10).");
  if (!processes.length && !containers.length) console.log("None running.");
  for (const p of processes)
    console.log(`- process ${p.pid}, running ${p.etime}, folder ${p.folder}${p.ports.length ? `, ports ${p.ports.join(", ")}` : ""} (${p.why.join("; ")}): ${p.command}`);
  for (const c of containers) console.log(`- container ${c.name} (${c.id}), image ${c.image}, up ${c.runningFor}, ${c.status}`);
  if (notChecked.length) {
    console.log("Not checked:");
    for (const n of notChecked) console.log(`- ${n}`);
  }
}
