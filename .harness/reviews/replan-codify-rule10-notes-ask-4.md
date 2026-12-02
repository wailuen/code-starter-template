# Decision record — codify-rule10-notes-ask, before round 4 (debug round)

Rounds 1 to 3 were NOT_CLEAR on both lenses; the recorder returned DEBUG_ROUND after round 3.
A fresh correctness reviewer and a fresh security reviewer assessed e70e27b, first without the
history, then with it (`.harness/phases/debug.md` § 2).

## Open findings

Round 3: `process-kind-classification` (correctness), `security-r3-finding-1` and
`security-r3-finding-2` (details private, `GHSA-x9ch-cr9q-hc7h`). Earlier keys: round 1
`scrub-secret-names`, `claude-skip-test-vacuous`, `tutorial-wrapup-stale`, security 1-4; round 2
`container-check-silent-skip`, `process-kind-classification`, security r2 1-2.

## Mechanism of non-convergence

The script decided what to offer for a stop from what a process says it is: its program name and
command words. One open-ended name list guarded two opposite errors (offering a live session,
hiding a real leftover), and an unknown name defaulted to "offer". Each round's narrowing against
one error opened the other; each round's tests pinned the reported examples, so a fix that broke a
neighbouring shape still passed. The secret scrub had the same shape: it guessed which argument
words are secret, and the kept shapes leaked.

## Alternatives

1. Keep refining the name lists. Same mechanism; rejected.
2. Decide from the process tree: offer a process only when the top of its tree has lost its
   starter (its parent is pid 1 or a `systemd --user` manager), the top is this project's, no
   process in that tree has a terminal or is a session, terminal host, editor or interactive
   shell, and the system does not manage the top. Everything else that matches is information
   with a reason; names only move a process to information, never hide it. Print no command
   arguments; the program comes from `ucomm`, which a process cannot rename. A `--check` mode
   re-reads the process list before a stop and prints only `same` or `changed`.
3. Offer nothing and list everything as information. Safe, but it does not meet issue #11's goal
   of letting the user clear real leftovers.

## Chosen approach

2. Owned paths: `.harness/lib/leftovers.cjs`, `.harness/bin/find-leftovers.mjs`,
`.harness/tests/leftovers.mjs`, the leftover bullets in `.claude/commands/ws.md` and
`.claude/commands/wrapup.md`, Rule 10 § Out of scope and § Asking to stop, and the README row.
Everything else on the branch stays as round 3 reviewed it.

Known residuals, accepted by design and stated in the output: a process started detached (`&`,
`nohup`, `setsid`) by a live session can be offered (Rule 10 already forbids those starts); the
Linux `.service` check is untested and says so; the user still decides each stop.

## Discriminating experiment and stopping condition

Round 4 (debug: `correctness-debug`, `security-debug`) checks on the new head:
1. No process with a living non-starter tree top, or with a terminal anywhere in its tree, is
   offered, whatever its name (fixtures, the random-tree test, and live: a direct child of the
   test is information).
2. A real orphan in the project with no terminal is offered, live (a double-detached process).
3. Nothing that matches is hidden: offered plus information equals every match except the script
   and its ancestors (random-tree test).
4. The round 3 shapes (node-launched codex, npm-installed sessions, `bash --init-file`) are
   information under a living shell, even with the name list empty.
5. No command-line argument reaches the text or JSON output (live, with marker words).
6. `--check` prints `same` only for an unchanged offered process, and `changed` for a different
   start time or program, or a process no longer offered.
7. Each protection has a test that fails when it is turned off (terminal check, tree walk,
   names-only-move, managed check, starter-outside-project check, no arguments, `--check`).
8. `/ws`, `/wrapup`, Rule 10 and the README describe this design and still need the user for
   every stop; `node .harness/bin/check-adapters.mjs` exits 0 and the self-tests report 0 fail.

The loop has ended when round 4 has no BUG or INVEST-NOW finding. If it has one, no further
round is recorded without the user (the recorder escalates).
