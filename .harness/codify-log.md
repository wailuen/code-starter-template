# Codify log

Append-only record of what happened to each lesson `/codify` considered
(`.harness/phases/codify.md` § Automatic runs). `/learn` and `/ws` read it to decide which
lessons are still open (`.harness/phases/learn.md` step 1). Name each lesson by its full
repository-relative path, never by number alone. Each cell holds only its field: Date
`YYYY-MM-DD`; Run the branch names and pull requests only (`docs/codify-x / PR #7`); Lesson the
one path alone (optionally in backticks); Outcome; and Detail, the only free text.
`.harness/bin/check-codify-allowlist.mjs` checks each cell as that field, so a lesson whose file
name holds a word like `DECISION` or `request` is fine, but a deciding word in the Detail is not
(in an automatic run's row). Add rows; never rewrite or delete one — a
later row for the same lesson supersedes an earlier one. Outcomes: `folded in`, `declined`,
`deferred` (with the revisit condition) and `awaiting user` (with the waiting
`docs/codify-<slug>-ask` branch or pull request). Only a row quoting the user's answer, written in the session they gave
it, may supersede an `awaiting user` row (`.harness/phases/codify.md` § Automatic runs).

| Date | Run (branch / pull request) | Lesson (path) | Outcome | Detail |
| --- | --- | --- | --- | --- |
| 2026-11-29 | docs/codify-process-teardown / docs/codify-stop-own-tasks-ask | `.harness/backlog/harness-02-process-teardown.md` | awaiting user | Rule 10 (stop what you started) waits on docs/codify-stop-own-tasks-ask, waiting for the user; the leftover search stays in issue 11 |
| 2026-11-29 | docs/codify-stop-own-tasks-ask / #12 | `.harness/backlog/harness-02-process-teardown.md` | folded in | Rule 10 in `.claude/rules/worktree-isolation.md` (stop what you started), merged as #12 on the user's "go ahead" (2026-11-29) to merging at no blocking findings; the leftover search, the profile row and the remaining review notes stay in issue 11 |
