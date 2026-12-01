# Review Report — codify-process-teardown-ask, round 3, lens: correctness

Reviewer: `reviewer` agent (Claude Code subagent), dispatched by the orchestrator.
Reviewed commit: 258b5856af506bd61b47103fa149c4837b144352

Verdict: NOT_CLEAR

## Findings

1. agent-taskstop-unavailable — BUG, HIGH. A dispatched agent has no task-stop tool, so the
   one stop Rule 10 allows it cannot be used; it must leave its server running or stop it by
   PID, which the rule puts on the ask path. Observed in the reviewer's own dispatch.
2. worktree-folder-name-mismatch — INVEST-NOW, MEDIUM. The search names the worktree folder
   after the local folder; `/worktree` names it after the remote repository, so a clone with a
   different folder name searches the wrong place. Reproduced.
3. test-infra-teardown-conflict — INVEST-NOW, LOW. Rule 10 does not say how the project
   profile's test provisioning and orphan clean-up (task-delivery § test infrastructure) relate
   to the ask path.
4. wrapper-child-orphaned — INCREMENTAL, LOW. A child with neither folder nor path in the
   repository is not listed, so a yes on its wrapper leaves it running and invisible.
5. container-row-fields — INCREMENTAL, LOW. Container rows lack start time and connections.
6. recheck-against-truncated-row — INCREMENTAL, LOW. Rows cut the command at 160 characters;
   start-time format depends on the language setting (fails safe).
7. tested-paragraph-scope — INCREMENTAL, LOW. tmux claim holds only for a tmux server whose
   folder is in the repository; where the TaskStop test ran is not stated.
8. codex-qualifier-agent-delegation — INCREMENTAL, LOW. The shared dispatch rule has no Codex
   wording.
9. session-match-overbroad — INCREMENTAL, LOW. The command-line session match can hide a real
   leftover whose arguments contain `/claude `.

## Checked and clean

Acceptance items present; `autonomous-execution.md` unchanged; cross-references resolve;
check-adapters exit 0; self-tests 120 pass, 0 fail; the block's stated labels reproduced in
zsh and bash from the main checkout and the linked worktree; outside the repository and without
lsof the block stops. Every process and container the reviewer started was stopped and removed.
