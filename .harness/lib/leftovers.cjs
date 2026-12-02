"use strict";

// Pure helpers for `.harness/bin/find-leftovers.mjs`, which LISTS this project's long-running
// processes and containers and changes nothing (`.claude/rules/worktree-isolation.md` Rule 10).
// Kept free of I/O so the tests can feed them fixed `ps`, `lsof` and `launchctl` output.
//
// What may be OFFERED for a stop is decided from the process tree, never from names alone: a
// process is offered only when it is the top of its tree or below one, that top has lost the
// process that started it (its parent is the system's process starter), no process anywhere in
// that tree has a terminal, and the system does not manage that top. Everything else that
// matches is INFORMATION, with the reason. Names (sessions, terminal hosts, editors, interactive
// shells) only move a process from offered to information; they never hide one.

const path = require("node:path");

// `ps -wwAo pid=,ppid=,uid=,tty=,lstart=,ucomm=` (run with LC_TIME=C) → Map pid →
// { pid, ppid, uid, tty, started, program }.
// `lstart` is five words ("Wed Dec  2 10:29:22 2026"); `ucomm` is last and may hold spaces (a
// process cannot rename it on macOS; on Linux it can). The start time keeps `ps`'s own spacing.
function parseSnapshot(text) {
  const out = new Map();
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.*\S)\s*$/.exec(line);
    if (m) out.set(Number(m[1]), { pid: Number(m[1]), ppid: Number(m[2]), uid: Number(m[3]), tty: m[4], started: m[5], program: m[6] });
  }
  return out;
}

// `ps -wwAo pid=,command=` → Map pid → command. Used only to match paths; never printed.
function parseCommands(text) {
  const out = new Map();
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s+(.*)$/.exec(line);
    if (m) out.set(Number(m[1]), m[2]);
  }
  return out;
}

// `lsof` prints some characters in names as escapes: "\\" for a backslash, "\t", "\n", "\r",
// "\b", "\f", and "\xNN" for each byte it will not print (non-English letters under a C
// language setting). Decode them so a folder with such a name still matches; runs of "\xNN" are
// read as UTF-8. Anything that cannot be decoded is left in place (see `undecodedName`).
const LSOF_ESCAPES = { "\\": "\\", t: "\t", n: "\n", r: "\r", b: "\b", f: "\f" };
function decodeLsofName(name) {
  return String(name).replace(/((?:\\x[0-9a-fA-F]{2})+)|\\([\\tnrbf])/g, (m, hex, ch) =>
    hex ? Buffer.from(hex.replace(/\\x/g, ""), "hex").toString("utf8") : LSOF_ESCAPES[ch]);
}
// A decoded name that may still differ from the real one: bytes that were not UTF-8, or a
// control character `lsof` printed as "^" and a letter (a literal "^" in a name looks the same).
function undecodedName(name) {
  return /\uFFFD|\^[@A-Z[\\\]^_?]/.test(String(name));
}

// `lsof -F pn` output (lines "p<pid>" then "n<name>") → Map pid → [names], names decoded
function parseLsofFields(text) {
  const out = new Map();
  let pid = null;
  for (const line of String(text).split("\n")) {
    if (line.startsWith("p")) {
      pid = Number(line.slice(1));
      if (!out.has(pid)) out.set(pid, []);
    } else if (line.startsWith("n") && pid !== null) {
      out.get(pid).push(decodeLsofName(line.slice(1)));
    }
  }
  return out;
}

// `launchctl list` → Set of pids the system manages (macOS)
function parseLaunchctl(text) {
  const out = new Set();
  for (const line of String(text).split("\n")) {
    const m = /^\s*(\d+)\s/.exec(line);
    if (m) out.add(Number(m[1]));
  }
  return out;
}

function hasTerminal(tty) {
  return !!tty && !/^(\?\??|-)$/.test(tty);
}

// Which root does a folder lie in, or a command name? Returns the root or null.
function rootFor(p, roots) {
  return roots.find((r) => p === r || p.startsWith(r + "/")) || null;
}
// The root must start a word (line start, a space, "=", ":" or a quote before it) and end at a "/",
// a quote or the end of the line. A space after it does not count: "<root> copy/x" is another folder.
function commandRoot(command, roots) {
  for (const r of roots) {
    let at = command.indexOf(r);
    while (at >= 0) {
      const before = at === 0 ? " " : command[at - 1];
      const next = command[at + r.length];
      if (/[\s=:"']/.test(before) && (next === undefined || next === "/" || /["']/.test(next))) return r;
      at = command.indexOf(r, at + 1);
    }
  }
  return null;
}

// Kinds that are never offered (Rule 10, "Asking to stop"). Used only to move a process to
// information; a kind this misses is still protected by the tree and terminal checks.
const SESSION_PROGRAM = /^(claude|codex)$/i;
const SESSION_PATH = /\/claude\/versions\/|@anthropic-ai\/claude-code|\/Claude\.app\/Contents\/|@openai\/codex/i;
const NEVER_OFFER = new Set(["tmux", "screen", "code", "cursor", "windsurf", "vim", "nvim", "vi", "emacs", "nano", "subl", "zed", "idea", "webstorm", "pycharm", "login", "sshd", "ssh", "zellij", "wezterm", "wezterm-gui", "kitty", "alacritty", "ghostty", "mosh-server", "abduco", "dtach"]);
const SHELLS = new Set(["sh", "bash", "zsh", "fish", "dash", "ksh", "tcsh", "csh", "pwsh", "nu"]);
function protectedKind(program, command) {
  const prog = path.basename(String(program)).toLowerCase().replace(/^-/, "");
  const words = String(command).trim().split(/\s+/);
  if (SESSION_PROGRAM.test(prog) || SESSION_PROGRAM.test(path.basename(words[0] || "")) || SESSION_PROGRAM.test(path.basename(words[1] || "")) || words.some((w) => SESSION_PATH.test(w)))
    return "a Claude Code or Codex session";
  if (NEVER_OFFER.has(prog)) return "a terminal host or editor";
  if (/crashpad|crash_?handler|crashreporter/.test(prog)) return "a crash reporter a running program left in the background";
  if (SHELLS.has(prog) && words.slice(1).every((w) => /^-/.test(w) && !/^-[A-Za-z]*c[A-Za-z]*$/.test(w))) return "an interactive shell";
  return null;
}

// Is this pid the system's process starter? pid 1 everywhere; on Linux also a per-user
// `systemd --user` manager, which adopts orphans of a desktop session.
// `starters` holds the pids of per-user service managers, found by the caller from a source a
// process cannot rename (on Linux, `/proc/<pid>/exe`).
function isStarter(pid, starters) {
  return pid === 1 || (!!starters && starters.has(pid));
}

// Classify every process that matches this project. Returns { offered, information }.
// mainRoots / wtRoots: the main checkout and the sibling worktree folder, each with its aliases.
// managed: Set of pids the system manages, or null when that could not be checked.
function classify({ snap, commands, cwds, listeners, mainRoots, wtRoots, ports = [], selfPid, managed, uid, starters }) {
  const roots = [...mainRoots, ...wtRoots];
  const label = (r) => (mainRoots.includes(r) ? "main checkout" : "worktree folder");
  const children = new Map();
  for (const p of snap.values()) {
    if (!children.has(p.ppid)) children.set(p.ppid, []);
    children.get(p.ppid).push(p.pid);
  }
  const ancestorsOfSelf = new Set([selfPid]);
  for (let p = selfPid; snap.has(p); ) {
    const parent = snap.get(p).ppid;
    if (!parent || ancestorsOfSelf.has(parent)) break;
    ancestorsOfSelf.add(parent);
    p = parent;
  }
  const subtree = (top) => {
    const out = [];
    const stack = [top];
    const seen = new Set();
    while (stack.length) {
      const x = stack.pop();
      if (seen.has(x)) continue;
      seen.add(x);
      out.push(x);
      for (const c of children.get(x) || []) stack.push(c);
    }
    return out;
  };
  const offered = [];
  const information = [];
  for (const p of snap.values()) {
    if (ancestorsOfSelf.has(p.pid)) continue;
    const command = commands.get(p.pid) || "";
    const cwd = (cwds.get(p.pid) || [])[0] || "";
    const listenPorts = [...new Set((listeners.get(p.pid) || []).map((n) => n.slice(n.lastIndexOf(":") + 1)))];
    const byFolder = cwd ? rootFor(cwd, roots) : null;
    const byCommand = commandRoot(command, roots);
    const portHits = listenPorts.filter((x) => ports.includes(x));
    if (!byFolder && !byCommand && !portHits.length) continue;
    const where = byFolder ? `runs in the ${label(byFolder)}` : byCommand ? `its command names the ${label(byCommand)}` : `listens on a port the project profile names (${portHits.join(", ")})`;
    const item = { pid: p.pid, started: p.started, program: p.program, where, ports: listenPorts, parent: { pid: p.ppid, program: snap.get(p.ppid)?.program || "unknown" } };
    let reason = null;
    if (!byFolder && !byCommand) reason = "port match only; may be another project's";
    else if (!byFolder) reason = "only its command names this project's folders; it runs elsewhere and may be another project's";
    else if (uid !== undefined && p.uid !== uid) reason = "it belongs to another user";
    // Walk up to the tree top: the ancestor whose parent is the starter.
    let top = p.pid;
    const walked = new Set();
    while (!reason) {
      const cur = snap.get(top);
      if (isStarter(cur.ppid, starters)) break;
      if (!snap.has(cur.ppid) || walked.has(cur.ppid)) { reason = `its parent ${cur.ppid} could not be read`; break; }
      walked.add(top);
      top = cur.ppid;
    }
    if (!reason && top !== p.pid) {
      const t = snap.get(top);
      if (!rootFor((cwds.get(top) || [])[0] || "", roots))
        reason = `started under process ${top} (${t.program}), which is not this project's`;
    }
    if (!reason) {
      const tree = subtree(top);
      item.top = top;
      item.below = subtree(p.pid).length - 1;
      const withTerminal = tree.find((x) => hasTerminal(snap.get(x).tty));
      const kind = tree.map((x) => ({ x, k: protectedKind(snap.get(x).program, commands.get(x) || "") })).find((e) => e.k);
      if (withTerminal !== undefined) reason = `a process in its tree (${withTerminal}) has a terminal, so it may be in use`;
      else if (kind) reason = `a process in its tree (${kind.x}) is ${kind.k}`;
      else if (managed === null) reason = "whether the system manages it could not be checked";
      else if (managed.has(top)) reason = "the system manages it";
    }
    if (reason) information.push({ ...item, offer: false, reason });
    else offered.push({ ...item, offer: true });
  }
  return { offered, information };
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

module.exports = { parseSnapshot, parseCommands, parseLsofFields, decodeLsofName, undecodedName, parseLaunchctl, hasTerminal, protectedKind, isStarter, classify, parseProfileRow };
