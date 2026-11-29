# Review Report — codify-stop-own-tasks-ask, round 1, lens: correctness

Reviewer: `reviewer` agent (Claude Code subagent), in its own pinned worktree.
Reviewed commit: 158621c35b43a6057547cc03d1da3b30ecf2f241

Verdict: NOT_CLEAR

## Findings

1. taskstop-scope-overclaim — BUG, MEDIUM. "TaskStop … stops the whole command" generalises two
   observed cases (a `sh -c` wrapper with a server; an agent's server) to containers and
   self-detaching processes, and the TaskStop path has no check afterwards.
2. wrapup-rule10-paragraph-ref — BUG, LOW. `/wrapup` cites "Rule 10, last paragraph", which is the
   Why paragraph.
3. issue-ref-not-portable — BUG, LOW. "GitHub issue #11" means a different issue in a project
   that copied the harness.
4. rule10-not-loaded-for-prototype-preview — INVEST-NOW, MEDIUM. `/prototype` step 6 starts a
   preview server, but the rule file does not load there and the step does not point to it.
5. needs-user-list-completeness — BUG, LOW. Rule 10 cites autonomous-execution § What needs the
   user for stops that list does not name, though the list calls itself complete.
6. test-provisioning-detached-start — INVEST-NOW, LOW. The ban on detached starts has no
   exception for the profile's own test provisioning.
7-12. INCREMENTAL, LOW: ask-path-needs-pid-without-search; task-id-memory-only;
   tutorial-wrapup-overclaim; title-vs-agent-handoff; dispatch-guidance-drift (setsid, Codex);
   worktree-removal-sites-no-pointer.

## Checked and clean

Acceptance items present; autonomous-execution.md and codify-log.md untouched; check-adapters
exit 0; self-tests 120 pass, 0 fail; tutorial PDF rebuilt byte-identical from source with the
same metadata as main; the `ps -o lstart=,command=` re-check works; the deferral is stated in
Rule 10, /wrapup and /ws; the commit message describes the split honestly.
