# Review Report — codify-process-teardown-ask, round 2, lens: correctness

Reviewer: `reviewer` agent (Claude Code subagent), dispatched by the orchestrator.
Reviewed commit: e9c326154c79633ce159d86d1c0ec12c24bed54b

Verdict: NOT_CLEAR

## Findings

1. orphan-label-not-safe-to-stop — BUG, MEDIUM. A detached terminal multiplexer (a private
   `tmux -L` server started from the repository) and a live session's `nohup` job were labelled
   `orphan` with 0 connections, the one label Rule 10, `/wrapup` and `/ws` recommended stopping.
   A plain `kill` of the tmux server ended both of its windows.
2. session-detection-name-only — BUG, MEDIUM. The session test applied the npm command-line
   match only to parents and matched no Codex process; an npm-style session process itself was
   listed as `other`.
3. session-row-offer-mismatch — BUG, LOW. Rule 10 said never offer a `session` row; `/ws` asked
   the stop question for every row.
4. container-search-needs-profile — INCREMENTAL, MEDIUM. Containers were never searched while
   the profile row was `<unset>`, although the compose `working_dir` label needs no profile
   value; `-a` listed stopped containers.
5. search-exit-race-blank-row — INCREMENTAL, LOW. One zsh run printed a blank `other` row for a
   process that ended mid-search.
6. teardown-record-wording — INCREMENTAL, LOW. Container id missing from the dispatch record
   list; PID not named in `/wrapup` and `/ws`; `docker compose stop` without a service; an
   agent's report not counted as the coordinator's record; linked-worktree "not tested" note
   out of date.

## Checked and clean

Round 1 items 1-5 closed (item 6 handled on `docs/codify-process-teardown`). The search found a
no-path loop, a no-path server with a live connection (count 1, then 0), a command-line path,
a removed worktree folder; ignored look-alike command lines and folders; worked in zsh and bash
and from the linked worktree. Issue acceptance met; cross-references resolve;
`check-adapters.mjs` exit 0; self-tests 120 pass, 0 fail. The reviewer stopped every process it
started.
