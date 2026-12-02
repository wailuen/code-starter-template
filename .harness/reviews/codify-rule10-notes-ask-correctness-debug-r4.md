# Correctness review (debug) — docs/codify-rule10-notes-ask round 4 — reviewed 0bad15ebb6d0f61203d56f00980e4d8a54f7811b

Verdict: NOT_CLEAR

The review checkout was at 0bad15ebb6d0f61203d56f00980e4d8a54f7811b with an empty `git status --porcelain`, both at the start and at the end. I made all copies and mutation runs in `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r10n-r4-correctness/`.

## Findings

1. A live browser's helper process is offered for a stop, and `--check` passes it
   - Category: INVEST-NOW. Severity: MEDIUM. Root-cause key: `self-detaching-helper-offered`. Acceptance: NEW.
   - Evidence (live, read-only, on this Mac). Two other projects each have a live Claude session. Each session runs a tool server that started Chrome.
     - The two Chrome browsers are pids 41076 and 86020. Their parent chains are `node → node → 2.1.333 (ttys011) → zsh → tmux` and `node → node → 2.1.332 (ttys008) → … → tmux`.
     - Each browser's crash handler, pids 41078 and 86022, has parent 1, no terminal, and a working folder in that project.
     - With `--root <that project>`, the script lists `Offered (the process that started it has ended): - process 41078 … program chrome_crashpad_ … parent 1 (launchd)`. It lists 86022 the same way for the other project.
     - `--check 41078 --started "Tue  1 Dec 16:57:33 2026" --program chrome_crashpad_ --root <project>` prints `same`, exit 0. So the last guard before a stop lets it through too.
   - The three questions:
     - Is it in Rule 10's never-offer list? No. It is not a session, a terminal host, an editor, an interactive shell or another project's process.
     - Is it inside the named residual? No. That residual covers starts with `&`, `nohup` or `setsid`, which Rule 10 forbids. Here the session started the browser the allowed way, and the browser detached its own helper.
     - Would a session that follows the rules in this project produce it? Inference, not reproduced here: yes, whenever a browser walk starts Chrome from a folder in this project. Headed browser walks are required. Self-detaching build daemons started from this project would be offered the same way (inference).
   - Two points are inference: that 41078 belongs to Chrome 41076 (same second, neighbouring pid, same folder), and that stopping the handler is mostly harmless (Chrome keeps running and loses crash reports). Stopping a build daemon could kill a live session's build.
   - Location: `.harness/lib/leftovers.cjs` `classify` (pid 1 parent is taken to mean the starter ended). The "Offered" heading is in `.harness/bin/find-leftovers.mjs`.
   - Suggested fix: either name this class (helpers and daemons that detach themselves) as a residual the owner accepts, with output text that does not imply abandonment, or move known self-detaching helpers to information. The second option is name-based, so it needs care.

2. Claim 7 is not met for `--check`: the "gone" and "no longer offered" checks have no test that fails
   - Category: INVEST-NOW. Severity: MEDIUM. Root-cause key: `check-mode-untested-legs`. Acceptance: NEW (record claim 7).
   - Evidence, from reading `.harness/tests/leftovers.mjs` lines 182 to 187: `--check` is only ever called on the offered orphan, testing "same", a different start time and a different program. If the `!item` check or the `!snap.has(pid)` check in `find-leftovers.mjs` were removed, every test would stay green. I did not run this mutation, because the live test would have taken me past the six-process limit.
   - The behaviour itself is correct today, checked live. On an information-only process (my background sleep), `--check` prints `changed: it is no longer offered (…)`, exit 1.
   - Location: `.harness/tests/leftovers.mjs`, live test.
   - Suggested fix: in the same live test, assert that `--check <child.pid>` prints `changed: it is no longer offered`. After killing the orphan, assert `changed: the process is gone`. Neither needs an extra process.

## The eight claims

1. **Living tree top or a terminal is never offered: holds.**
   - Real-world pair: an orphaned storage-emulator tree (15192) in another project is offered under that project's root, and `--check` gives `same`.
   - My own background `sleep` (84280, under this live session) is information: "started under process 64895 (tmux), which is not this project's".
   - Mutations that turned off the terminal check, the tree walk or the project-owner check each made tests fail.
2. **A real orphan is offered: holds.** The live test passes, and the real orphan 15192 is offered.
3. **Nothing that matches is hidden: holds.** Mutations that hide a process ("randhide"), hide by name ("nameshide2"), skip port-only matches or skip the script's ancestors each fail tests, including the random-tree test.
4. **Round 3 shapes are information with the name list empty: holds.** With the name check returning nothing, the round 3 shapes test still passes. Only the tmux-orphan test fails.
5. **No command-line argument is printed: holds.** Control: `ps` shows the argument word `--inMemoryPersistence` for pid 15312. Pid 15312 is in the saved wide-root JSON, and that word, and the word `azurite`, appear 0 times there and 0 times in the text output. Not mutation-run, for the process limit; by reading, the live test's marker check would fail if a command were printed, because the orphan is confirmed to be in the output.
6. **`--check` gives `same` and `changed` correctly: holds**, checked live for start time, program and "no longer offered".
7. **Each protection has a test that fails when it is turned off: partly not met** (Finding 2). The terminal, tree-walk, name, managed-check (and its "could not check" case), starter-outside-project and unreadable-parent mutations each failed tests.
8. **Docs, adapters and self-tests: hold.** `/ws`, `/wrapup`, Rule 10 and the README row match the design, and every stop still needs the user. `check-adapters.mjs` exits 0. Self-tests: 13/13 for leftovers, and 125 pass, 0 fail, 1 skipped in the other files. The skipped test is the settings check, which needs an origin remote that the archive copy does not have.

## INCREMENTAL notes

- The named residual happens in practice. In another project, a live session's `&`-started test run is offered as a tree of 8 processes. This is no finding, since it is the accepted residual.
- If `--started` is copied with the double space collapsed, `--check` fails safe to `changed`. But its message wrongly says the pid now belongs to another process.
- `launchctl list` (the macOS list of processes the system manages) missed many system-started processes, but only when I ran with very wide roots such as the home folder. Nothing like that appeared under this project's real root, which offered nothing.
- The claim that `ucomm` (the program name) "cannot be renamed" is true on macOS. On Linux a process can set its own name; this is inference and untested.

## Processes I started

- One `node --test .harness/tests/leftovers.mjs` run. Its live tests started a detached starter `node -e <starter>`, its detached `node -e setTimeout ORPHANMARKER`, a `node -e setTimeout CHILDMARKER`, and the short-path test's `node -e console.log('ready')…`. The tests stopped them. I did not record their pids.
- Background task bt1voayks: `cd …/bgproj && sleep 150` (zsh 84276, sleep 84280). It exited on its own.
- Check for leftovers: `pgrep -f 'ORPHANMARKER|CHILDMARKER'` briefly matched pids 2753 and 2767. Their command ran in the implementer's `r10n` worktree, not here, and they were gone on recheck. The final pgrep found nothing.
