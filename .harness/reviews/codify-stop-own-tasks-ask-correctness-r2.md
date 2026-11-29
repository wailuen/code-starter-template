# Review Report — codify-stop-own-tasks-ask, round 2, lens: correctness

Reviewer: `reviewer` agent (Claude Code subagent), in its own pinned worktree.
Reviewed commit: 46192a7cc25e1eba8ad64655e491a7360ebb251a

Verdict: NOT_CLEAR

## Findings

1. needs-user-list-completeness — BUG, MEDIUM. The new line in autonomous-execution § What needs
   the user lets `TaskStop` on any known id pass without a question, including a task that runs
   a container and an id any agent reported; Rule 10 requires a question for those.
2. test-provisioning-detached-start — INVEST-NOW, MEDIUM. The test-resources exception sits in
   Rule 10's container bullet only; the agent bullet and the dispatch text still ban background
   starts and all stops with no exception.
3-7. INCREMENTAL, LOW: port-check-method-unnamed; rule10-not-loaded-for-prototype-preview (other
   app-start places); codex-server-path-untested; detached-start-list-drift (setsid);
   do-not-block-not-shell.

Round 1 findings 1-4 and 7-12 closed; 5 and 6 not closed (above).

## Checked and clean

check-adapters exit 0; self-tests 120 pass, 0 fail; tutorial rebuilds byte-identical; every
cross-reference followed exists; no claim beyond what was observed.
