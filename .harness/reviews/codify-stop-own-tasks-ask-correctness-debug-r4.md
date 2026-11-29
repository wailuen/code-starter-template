# Review Report — codify-stop-own-tasks-ask, round 4 (debug), lens: correctness-debug

Reviewer: `reviewer` agent (Claude Code subagent), fresh, in its own pinned worktree.
Reviewed commit: f5144469245639a75717801336caf7413fffac6b

Verdict: NOT_CLEAR

## Findings

1. test-provisioning-detached-start — BUG, MEDIUM. "The project's test commands are not affected"
   sits outside the quoted dispatch text, so agents receive "never -d" with no test exception.
2. test-provisioning-detached-start — INVEST-NOW, LOW. Rule 10's opening ("a test run"), its
   container sentence, the MUST NOT line and the new needs-user line still reach test steps that
   "Out of scope" excludes.
3. sec-own-indirect-container — INVEST-NOW, LOW. For the session's own task the container check
   sees only new containers; an attached compose up on an already-running stack passes it.
4-8. INCREMENTAL, LOW: needs-user-list-completeness (agent-reported stop vs line 166);
   drift-check-word-list (tutorial paraphrase); task-id-memory-only (no observation);
   rule10-xref-precision; dispatch-text-not-verbatim.

## Checked and clean

check-adapters exit 0; self-tests 120 pass, 0 fail; drift check prints the two expected hits and
fires on a49ce3e; tutorial rebuilds byte-identical; delivered pieces present; nothing loosened in
autonomous-execution; cross-references resolve; commit messages match the diff.
