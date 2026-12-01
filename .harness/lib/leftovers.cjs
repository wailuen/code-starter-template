"use strict";

// Pure helpers for `.harness/bin/find-leftovers.mjs`, which LISTS this project's long-running
// processes and containers left from earlier sessions and changes nothing
// (`.claude/rules/worktree-isolation.md` Rule 10). Kept free of I/O so the tests can feed them
// fixed `ps`, `lsof` and `docker` output.

const path = require("node:path");

// `ps -wwAo pid=,ppid=,etime=,command=` → [{ pid, ppid, etime, command }]
function parsePs(text) {
  const out = [];
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    if (m) out.push({ pid: Number(m[1]), ppid: Number(m[2]), etime: m[3], command: m[4] });
  }
  return out;
}

// `ps -Ao pid=,comm=` → Map pid → executable name (the part after the last "/")
function parseComm(text) {
  const out = new Map();
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s+(.*\S)\s*$/.exec(line);
    if (m) out.set(Number(m[1]), path.basename(m[2]));
  }
  return out;
}

// `lsof -F pn` output (lines "p<pid>" then "n<name>") → Map pid → [names]
function parseLsofFields(text) {
  const out = new Map();
  let pid = null;
  for (const line of String(text).split("\n")) {
    if (line.startsWith("p")) {
      pid = Number(line.slice(1));
      if (!out.has(pid)) out.set(pid, []);
    } else if (line.startsWith("n") && pid !== null) {
      out.get(pid).push(line.slice(1));
    }
  }
  return out;
}

// Replace values that look like secrets in a command line before it is printed: the user name
// and password (or token) in a URL, and the value of any option or variable whose name says it
// holds a secret (`--token x`, `--password=x`, `API_KEY=x`).
const SECRET_NAME = "(?:[A-Za-z0-9_.-]*?(?:token|secret|passw(?:or)?d|pwd|api[_-]?key|access[_-]?key|private[_-]?key|auth|credential|session)[A-Za-z0-9_.-]*)";
function scrubCommand(command) {
  return String(command)
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, "$1***@")
    .replace(new RegExp(`(--?${SECRET_NAME})(=|\\s+)(?!-)\\S+`, "gi"), "$1$2***")
    .replace(new RegExp(`(^|\\s)(${SECRET_NAME})=\\S+`, "gi"), "$1$2=***");
}

// Is a folder one of the roots or inside one?
function insideRoots(p, roots) {
  return roots.some((r) => p === r || p.startsWith(r + "/"));
}

// Does the command line name a path inside the main checkout or the sibling worktree folder?
function commandNamesTree(command, roots) {
  for (const r of roots) {
    const at = command.indexOf(r);
    if (at < 0) continue;
    const next = command[at + r.length];
    if (next === undefined || next === "/" || /\s|["']/.test(next)) return true;
  }
  return false;
}

// The processes to list. A process is listed when its command line names a path inside the main
// checkout or the sibling worktree folder, or when it listens on a TCP port and its working folder
// is inside them, or when it listens on a port the project profile names (marked as a port match
// only: it may be another project's). Never listed: this script, its ancestors (the shell and the
// Claude Code session that ran it) and any process whose executable is named `claude`.
function pickProcesses({ procs, comm, listeners, cwds, main, wt, extraRoots = [], ports = [], selfPid }) {
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const ancestors = new Set();
  for (let p = selfPid; p && byPid.has(p) && !ancestors.has(p); p = byPid.get(p).ppid) ancestors.add(p);
  ancestors.add(selfPid);
  const roots = [main, wt, ...extraRoots].filter(Boolean);
  const out = [];
  for (const p of procs) {
    if (ancestors.has(p.pid)) continue;
    if (comm.get(p.pid) === "claude") continue;
    const listening = listeners.get(p.pid) || [];
    const listenPorts = listening.map((n) => n.slice(n.lastIndexOf(":") + 1));
    const cwd = (cwds.get(p.pid) || [])[0] || "";
    const why = [];
    if (commandNamesTree(p.command, roots)) why.push("command line names this project's folders");
    if (listening.length && cwd && insideRoots(cwd, roots))
      why.push("listens on a port and runs in this project's folders");
    const portHits = listenPorts.filter((x) => ports.includes(x));
    if (!why.length && portHits.length) why.push(`listens on a port the project profile names (${portHits.join(", ")}); may be another project's`);
    if (!why.length) continue;
    out.push({ pid: p.pid, etime: p.etime, folder: cwd || "unknown", ports: listenPorts, command: scrubCommand(p.command), why });
  }
  return out;
}

// The project profile's "Long-running processes" row → { ports, composeProject, label } or null
// when the row is missing or still `<unset>`.
function parseProfileRow(profileText) {
  const line = String(profileText).split("\n").find((l) => /^\|\s*Long-running processes\b/.test(l));
  if (!line) return null;
  const value = line.split("|").slice(2).join("|");
  if (/<unset>/.test(value)) return null;
  const ports = [...(/ports?:\s*([\d,\s]+)/i.exec(value)?.[1] || "").matchAll(/\d+/g)].map((m) => m[0]);
  const composeProject = /compose project:\s*`?([A-Za-z0-9_.-]+)`?/i.exec(value)?.[1] || null;
  const label = /label:\s*`?([A-Za-z0-9_.=/-]+)`?/i.exec(value)?.[1] || null;
  return { ports, composeProject, label };
}

module.exports = { parsePs, parseComm, parseLsofFields, scrubCommand, commandNamesTree, pickProcesses, parseProfileRow };
