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
 *   - a process whose working folder is inside them (found with `lsof`);
 *   - a process that listens on a port the project profile's "Long-running processes" row names
 *     (marked as a port match only: it may be another project's);
 *   - containers with the compose project or label that row names (found with `docker ps` and
 *     `podman ps`, whichever is installed).
 * Never listed: this script and its ancestors, and any Claude Code or Codex session, terminal host
 * (tmux, screen), editor or interactive shell. A process started by a running Claude Code or Codex
 * session is shown in its own section, not offered for a stop. Each process line gives its start
 * time (`ps -o lstart=`), folder and command. Command lines are scrubbed on a best-effort basis:
 * most option values, `NAME=value` pairs, URL user parts and queries, and words after an
 * authorization word become `***`. A secret given as a plain word with no option before it, a
 * number or path after an option, the later words of a value with spaces, or a URL password
 * holding "/" or "#" can still show, so check a command before copying it anywhere.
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
const { parsePs, parseComm, parseLstart, parseLsofFields, pickProcesses, parseProfileRow } = require("../lib/leftovers.cjs");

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
// Also match the real path, and on macOS the short form of a path under /private (/tmp, /var).
const extraRoots = [...new Set([real(main), real(wt)].flatMap((r) => (r.startsWith("/private/") ? [r, r.slice("/private".length)] : [r])))].filter((r) => r !== main && r !== wt);

let procs, comm, lstart;
try {
  procs = parsePs(run("ps", ["-wwAo", "pid=,ppid=,etime=,command="]));
  comm = parseComm(run("ps", ["-Ao", "pid=,comm="]));
  lstart = parseLstart(run("ps", ["-Ao", "pid=,lstart="]));
} catch {
  fail("`ps` did not run; nothing was checked.");
}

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
const cwdOut = user ? lsof(["-a", "-d", "cwd", "-u", user, "-Fpn"]) : { missing: true };
const cwds = cwdOut.missing ? new Map() : parseLsofFields(cwdOut.text);
if (listen.missing) notChecked.push("ports and working folders: `lsof` is not installed (only command lines were checked)");
else if (!user) notChecked.push("working folders: `id -un` did not run, so processes were not looked up by folder");
else if (!cwds.size && cwdOut.failed !== undefined) notChecked.push(`working folders: \`lsof\` returned nothing (exit ${cwdOut.failed})`);

const profilePath = path.join(main, ".harness/guides/project-profile.md");
const row = existsSync(profilePath) ? parseProfileRow(readFileSync(profilePath, "utf8")) : null;
if (!row) notChecked.push("ports and containers the project profile names: its \"Long-running processes\" row is missing or <unset>");

const all = pickProcesses({ procs, comm, listeners, cwds, lstart, main, wt, extraRoots, ports: row?.ports || [], selfPid: process.pid });
const processes = all.filter((p) => !p.underSession);
const underSession = all.filter((p) => p.underSession);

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
  console.log(JSON.stringify({ main, worktreeFolder: wt, processes, containers, underSession, notChecked }, null, 2));
} else {
  console.log(`This project: ${main} and ${wt}/`);
  console.log("Lists only; nothing was stopped. Stopping any of these needs the user (Rule 10).");
  if (!processes.length && !containers.length) console.log(underSession.length ? "Nothing to offer for a stop." : "None running.");
  for (const p of processes)
    console.log(`- process ${p.pid}, started ${p.started} (running ${p.etime}), folder ${p.folder}${p.ports.length ? `, ports ${p.ports.join(", ")}` : ""} (${p.why.join("; ")}): ${p.command}`);
  for (const c of containers) console.log(`- container ${c.name} (${c.id}, ${c.tool}), image ${c.image}, up ${c.runningFor}, ${c.status}`);
  if (underSession.length) {
    console.log("Started by a Claude Code or Codex session that is still running (not offered for a stop; Rule 10):");
    for (const p of underSession)
      console.log(`- process ${p.pid} under session process ${p.underSession}, started ${p.started}, folder ${p.folder}${p.ports.length ? `, ports ${p.ports.join(", ")}` : ""} (${p.why.join("; ")}): ${p.command}`);
  }
  if (notChecked.length) {
    console.log("Not checked:");
    for (const n of notChecked) console.log(`- ${n}`);
  }
}
