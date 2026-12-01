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

// `ps -Ao pid=,comm=` → Map pid → executable path as `ps` prints it
function parseComm(text) {
  const out = new Map();
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s+(.*\S)\s*$/.exec(line);
    if (m) out.set(Number(m[1]), m[2]);
  }
  return out;
}

// `ps -Ao pid=,lstart=` → Map pid → start time ("Mon Dec  1 10:00:00 2026")
function parseLstart(text) {
  const out = new Map();
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s+(.*\S)\s*$/.exec(line);
    if (m) out.set(Number(m[1]), m[2]);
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

// Best-effort removal of secrets from a command line before it is printed. It keeps the program,
// option names, numbers, paths and plain words that follow no option, and replaces everything
// else: any option's value (`--key v`, `--key=v`, `-pv`), any `NAME=value`, a URL's user part
// and query, a word after an authorization word (`Bearer v`), and anything holding quotes or
// braces. A secret given as a plain word with no option before it still shows: an agent checks
// a command before copying it anywhere (`.claude/rules/security.md` § MUST NOT). Known gaps: numbers
// and paths after an option (a PIN, a secret in a file path), the later words of a value that has
// spaces, and a URL password holding "/" or "#".
const AUTH_WORD = /^(bearer|basic|token|authorization:?|auth:?|pass(word)?:?)$/i;
const SAFE_VALUE = /^(\d+(\.\d+)*|\.{0,2}\/\S*|~\/\S*)$/; // numbers, dotted numbers, paths
function scrubUrl(word) {
  return word.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/?#]*@/i, "$1***@").replace(/\?.*$/, "?***");
}
function scrubCommand(command) {
  const words = String(command).trim().split(/\s+/);
  const out = [];
  let afterOption = false;
  let afterAuth = false;
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    const wasAfterOption = afterOption;
    const wasAfterAuth = afterAuth;
    afterOption = false;
    afterAuth = AUTH_WORD.test(w);
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(w)) { out.push(wasAfterOption ? "***" : scrubUrl(w)); continue; }
    if (/^--[^=]+=/.test(w)) { out.push(w.replace(/=.*$/, "=***")); continue; }
    if (/^--[^=]+$/.test(w)) { out.push(w); afterOption = true; continue; }
    if (/^-[^-]/.test(w)) {
      out.push(w.length > 2 ? w.slice(0, 2) + "***" : w);
      afterOption = true;
      continue;
    }
    if (/^[A-Za-z_][A-Za-z0-9_.]*=/.test(w)) { out.push(w.replace(/=.*$/, "=***")); continue; }
    if (wasAfterAuth) { out.push("***"); continue; }
    if (wasAfterOption) { out.push(SAFE_VALUE.test(w) ? w : "***"); continue; }
    if (/["'{}\[\]]/.test(w)) { out.push("***"); continue; }
    out.push(w);
  }
  return out.join(" ");
}

// Is a folder one of the roots or inside one?
function insideRoots(p, roots) {
  return roots.some((r) => p === r || p.startsWith(r + "/"));
}

// Does the command line name a path inside the main checkout or the sibling worktree folder?
function commandNamesTree(command, roots) {
  for (const r of roots) {
    let at = command.indexOf(r);
    while (at >= 0) {
      const next = command[at + r.length];
      if (next === undefined || next === "/" || /\s|["']/.test(next)) return true;
      at = command.indexOf(r, at + 1);
    }
  }
  return false;
}

// What kind of program is it? Sessions, terminal hosts, editors and interactive shells are never
// offered for a stop (Rule 10, "Asking to stop"), so they are not listed. Sessions are recognised
// by their program or a known install path, never by a folder name alone.
const SESSION_PROGRAM = /^(claude|codex)$/i;
const SESSION_PATH = /\/claude\/versions\/|@anthropic-ai\/claude-code(\/|$)|\/Claude\.app\/Contents\/|@openai\/codex(\/|$)/i;
const NEVER_OFFER = new Set(["tmux", "screen", "code", "cursor", "windsurf", "vim", "nvim", "vi", "emacs", "nano", "subl", "zed", "idea", "webstorm", "pycharm", "login", "sshd", "ssh", "zellij", "wezterm", "wezterm-gui", "kitty", "alacritty", "ghostty", "mosh-server", "abduco", "dtach"]);
const EDITOR_APP = /\/(Visual Studio Code|Cursor|Windsurf|Zed|Sublime Text|IntelliJ IDEA[^/]*|WebStorm|PyCharm[^/]*|Emacs|MacVim)\.app\//i;
const SHELLS = new Set(["sh", "bash", "zsh", "fish", "dash", "ksh", "tcsh", "csh", "pwsh", "nu"]);
function isSession(exe, command) {
  const words = String(command).trim().split(/\s+/);
  if (SESSION_PROGRAM.test(path.basename(exe)) || SESSION_PROGRAM.test(path.basename(words[0] || ""))) return true;
  return SESSION_PATH.test(exe) || words.some((w) => SESSION_PATH.test(w));
}
// A shell is interactive when it runs no command (`-c`, also inside a flag group such as `-lc`)
// and no script (any argument that is not an option).
function isInteractiveShell(exe, command) {
  if (!SHELLS.has(path.basename(exe).replace(/^-/, "").toLowerCase())) return false;
  const args = String(command).trim().split(/\s+/).slice(1);
  return args.every((a) => /^-/.test(a) && !/^-[A-Za-z]*c[A-Za-z]*$/.test(a));
}
function neverOffered(exe, command) {
  if (isSession(exe, command)) return true;
  if (NEVER_OFFER.has(path.basename(exe).toLowerCase().replace(/:.*$/, ""))) return true;
  if (NEVER_OFFER.has(path.basename(String(command).split(/\s+/)[0] || "").toLowerCase().replace(/:.*$/, ""))) return true;
  if (EDITOR_APP.test(exe) || EDITOR_APP.test(String(command).split(/\s+/)[0] || "")) return true;
  return isInteractiveShell(exe, command);
}

// The processes to list. A process is listed when its command line names a path inside the main
// checkout or the sibling worktree folder, or its working folder is inside them, or it listens on
// a port the project profile names (marked as a port match only: it may be another project's).
// Never listed: this script and its ancestors, and any session, terminal host, editor or
// interactive shell. A process started by a running Claude Code or Codex session is listed
// separately as `underSession` (it may be that session's task; Rule 10 never offers it).
function pickProcesses({ procs, comm, listeners, cwds, lstart = new Map(), main, wt, extraRoots = [], ports = [], selfPid }) {
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const ancestors = new Set([selfPid]);
  for (let p = selfPid; byPid.has(p); ) {
    const parent = byPid.get(p).ppid;
    if (!parent || ancestors.has(parent)) break;
    ancestors.add(parent);
    p = parent;
  }
  const roots = [main, wt, ...extraRoots].filter(Boolean);
  const sessionAncestor = (pid) => {
    const seen = new Set();
    for (let p = byPid.get(pid)?.ppid; p && byPid.has(p) && !seen.has(p); p = byPid.get(p).ppid) {
      seen.add(p);
      if (isSession(comm.get(p) || "", byPid.get(p).command)) return p;
    }
    return null;
  };
  const out = [];
  for (const p of procs) {
    if (ancestors.has(p.pid)) continue;
    const exe = comm.get(p.pid) || p.command.split(/\s+/)[0];
    if (neverOffered(exe, p.command)) continue;
    const listening = listeners.get(p.pid) || [];
    const listenPorts = [...new Set(listening.map((n) => n.slice(n.lastIndexOf(":") + 1)))];
    const cwd = (cwds.get(p.pid) || [])[0] || "";
    const why = [];
    if (commandNamesTree(p.command, roots)) why.push("command line names this project's folders");
    if (cwd && insideRoots(cwd, roots)) why.push("runs in this project's folders");
    const portHits = listenPorts.filter((x) => ports.includes(x));
    if (!why.length && portHits.length) why.push(`listens on a port the project profile names (${portHits.join(", ")}); may be another project's`);
    if (!why.length) continue;
    if (/^(docker|podman|kubectl|nerdctl|docker-compose|podman-compose)$/.test(path.basename(exe)))
      why.push("runs a container tool: stopping it can stop containers (Rule 10's container warnings apply)");
    const session = sessionAncestor(p.pid);
    out.push({
      pid: p.pid,
      started: lstart.get(p.pid) || "unknown",
      etime: p.etime,
      folder: cwd || "unknown",
      ports: listenPorts,
      command: scrubCommand(p.command),
      why,
      underSession: session,
    });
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

module.exports = { parsePs, parseComm, parseLstart, parseLsofFields, scrubCommand, commandNamesTree, neverOffered, pickProcesses, parseProfileRow };
