# Review Report — codify-process-teardown-ask, round 4 (debug), lens: correctness-debug

Reviewer: `reviewer` agent (Claude Code subagent), fresh, in its own pinned worktree.
Reviewed commit: f9c3c07f913f535548dc657379dc0971b9c7c4b2

Verdict: NOT_CLEAR

## Findings

1. non-offered-rows-not-shown — BUG, LOW. `/ws` and `/wrapup` name only `lead` and container
   rows, so a server left in a tmux window (`in terminal host`) is never shown.
2. sec-r3-attached-compose-stops-shared-service — BUG, MEDIUM. `/wrapup` and the dispatch rule
   prescribe `TaskStop` for every own task with no container exception, against Rule 10's
   "containers are never stopped without a question".
3. wrapper-child-orphaned — BUG, LOW. "A child it leaves behind shows up in the next search" is
   false for a child outside the repository folders (reproduced).
4. test-infra-teardown-conflict — INVEST-NOW, LOW. The exception covers only the test command's
   own run, not the profile's orphan clean-up step task-delivery requires.
5-16. INCREMENTAL, LOW: lsof-error-silent; sec-r3-auto-backgrounded-task (slow-command clause
   and Codex sentence not observed); sec-r3-cwd-inherited-apps (login shell offered as lead);
   terminal-host-client-mislabel; container-row-fields; ws-none-condition;
   profile-row-unused-fields; tested-reference-unlocatable; search-runtime (about 16 s);
   predictable-temp-file; rule-load-scope; codify-log-row-pending (handled on
   docs/codify-process-teardown).

## Checked and clean

Acceptance items present; autonomous-execution.md unchanged; check-adapters exit 0; self-tests
120 pass, 0 fail; the block runs in bash and zsh and its STOP paths work; Docker matching and the
NOT CHECKED message work; decision record items 1-4 match Rule 10. All planted processes stopped.
