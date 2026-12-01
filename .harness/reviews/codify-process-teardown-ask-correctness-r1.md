# Review Report — codify-process-teardown-ask, round 1, lens: correctness

Reviewer: `reviewer` agent (Claude Code subagent), dispatched by the orchestrator.
Reviewed commit: c8a46e429000ea6d1e2dd26adb7deddbed4991ea

Verdict: NOT_CLEAR

## Findings

1. process-search-listeners-only — BUG, MEDIUM. The working-folder pass only looked at
   processes listening on a TCP port, so a leftover wait loop or watcher with no repository path
   in its command line and no port (the issue's first symptom) was not found, and `/ws` could say
   "None running". Reproduced with a planted loop whose working folder was the repository.
   Suggested fix: widen the working-folder pass to every process the user owns, and skip
   processes under a live Claude session; or reword `/ws` and `/wrapup` honestly.
2. idle-unmeasured — INCREMENTAL, LOW. "When it was last used" and "idle" had no measure; the
   block printed only elapsed time. Suggested fix: name a rough signal (open connections) or say
   "unknown".
3. leftover-fields-mismatch — INCREMENTAL, LOW. `/ws` listed fewer fields than `/wrapup`.
4. rule-load-scope — INCREMENTAL, LOW. `worktree-isolation.md` loads only for certain paths, so
   the mid-session "coordinator stops what it started" bullet may not load. Suggested fix: a
   one-line pointer in an always-loaded rule.
5. tutorial-wrapup-drift — INCREMENTAL, LOW. `docs/build_tutorial.py` did not say `/wrapup` now
   stops servers and asks about older ones.
6. codify-log-row-pending — INCREMENTAL, LOW. No lesson file or `awaiting user` log row exists,
   so `/ws` would not show the waiting change.

## Checked and clean

All issue acceptance items present; cross-references resolve; the comment's corrections are all
present; consistent with Rule 8 and `.harness/rules/autonomous-execution.md` § What needs the
user; `check-adapters.mjs` exit 0; self-tests 120 pass, 0 fail. The search block found a planted
command line and a planted no-path server, skipped a look-alike folder and the session's own
Claude process, in zsh and bash, from the main checkout and a subfolder. The reviewer stopped
every test process it started and left the tree unchanged.
