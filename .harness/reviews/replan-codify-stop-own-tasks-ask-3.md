# Decision record — codify-stop-own-tasks-ask, replan before round 3

Branch: `docs/codify-stop-own-tasks-ask`, round 3 head a49ce3e33476ff522c95745f148dd2b01cecda13. Rounds 1 (158621c) and 2 (46192a7) were NOT_CLEAR on
both lenses; the recorder returned REPLAN after round 2 because the same root causes came back
(`needs-user-list-completeness`, `test-provisioning-detached-start`,
`sec-own-canonical-list-drift`). A fresh correctness reviewer and a fresh security reviewer
assessed 46192a7 and a drafted alternative (`.harness/phases/debug.md` § 2).

## Open findings going in

- The "needs the user" list let `TaskStop` on any known id pass, container tasks and any agent's
  report included, with a loosely worded test-resources exemption.
- The test-resources exception reached Rule 10's container bullet only, not the agent bullet or
  the dispatch text; agents were told to stop nothing although they run the test teardown.
- "Runs a container" was judged from the command text, so `npm run dev` starting compose slipped
  through.

## Mechanism of non-convergence

The boundary "what may be stopped without asking" was restated in five files (Rule 10's
bullets, autonomous-execution, agent-delegation, `/wrapup`, `/ws`) and each restatement drifted.
Rule 10's file loads only for some paths, so each other file restated the boundary to stand on
its own.

## Alternatives

1. Keep restating and patch each copy (rounds 1-2) — rejected; it is the mechanism.
2. State the two cases in autonomous-execution itself (always read) — considered; it would put
   tool-specific detail (TaskStop, nc, docker ps) into the shared list for both runtimes.
3. State the two cases once in Rule 10; autonomous-execution carries one fail-safe pointer line
   ("stopping or removing any process or container … except the two cases in Rule 10 … read it
   before stopping anything"); every other file only says to handle tasks under Rule 10; the
   dispatch text is a fixed block quoted word for word that tells agents to stop nothing else.

## Chosen approach

Alternative 3, with the assessors' refinements: case 1 names who acts (the session holding the
id; agents never; nested agents pass ids up); a reported id counts only when its command is one
the coordinator gave; containers are detected by effect (`docker ps -q` before and after start)
as well as by reading scripts; the command `TaskStop` prints is compared afterwards; case 2
applies only once the user confirmed the recorded test command; the port check must show exit 0
before and 1 after, anything else is "unknown". If Rule 10 is not loaded, the fail-safe pointer
means asking the user.

## Owned paths

`.claude/rules/worktree-isolation.md`, `.harness/rules/autonomous-execution.md`,
`.harness/rules/agent-delegation.md`, `.claude/commands/wrapup.md`, `.claude/commands/ws.md`,
`.claude/commands/worktree.md`, `.claude/commands/sweep.md`, `.harness/phases/prototype.md`,
`docs/build_tutorial.py` and its generated files.

## Discriminating experiments (run 2026-11-29)

1. Drift check — no paragraph outside Rule 10 that talks about stopping may also carry a
   condition word:
   `git ls-files .claude .harness AGENTS.md | grep -v -e 'worktree-isolation.md$' -e '/skills/' -e '/tests/' -e '/bin/' | xargs perl -00 -ne 'print "$ARGV\n" if /TaskStop|background task|stop\w* (?:a |the |your |this )?(?:process|server|container)/i && /\b(container|teardown|test resources|reported|unless|except|outside|own)\b/i'`
   On 46192a7 it printed 7 files (sweep, worktree, wrapup, ws, prototype, agent-delegation,
   autonomous-execution). On this version it prints one: `.claude/commands/ws.md`, a false hit —
   its § 1 bullet list is one paragraph and the word "own" comes from the unrelated bullet "the
   harness's own review".
2. Port check — a background-task `python3 -m http.server 47955`: `nc -z localhost 47955` exited
   0 while it ran; after `TaskStop`, exit 1.
3. Earlier, same day: `TaskStop` on a coordinator task running a `sh -c` wrapper and a server
   stopped both and freed the port; a dispatched agent's background server outlived the agent and
   the coordinator's `TaskStop` on the reported id stopped it; a dispatched `todo-manager` agent
   had no `TaskStop` even after it was added to its `tools:` line in-session.
