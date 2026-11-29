# harness-03: generic security root-cause keys collide across review rounds

What's wrong: `.claude/rules/security.md` § Public Repositories says root-cause keys in a
public repository's round record "stay generic (`security-finding-1`)". Reviewers number them
per report, so round 2's `security-finding-3` can be a different problem from round 1's
`security-finding-3`. The review-round recorder treats a key seen in an earlier non-clear round
as a recurring root cause and returns REPLAN.

Seen on `docs/codify-process-teardown-ask` (round records in `.harness/reviews/`, rounds 1 and
2): keys security-finding-1 to -8 appeared in both rounds. Two were the same mechanism; the
others only shared a number, so the recurrence count was partly false.

Why it matters: a false REPLAN costs a /debug reassessment (two extra reviewer dispatches)
and makes the real recurrence signal harder to read; a reviewer who instead renumbers to avoid
it could hide a real recurrence.

Fix (proposed): keep keys generic but stable across rounds — for example the private
advisory's own finding ids, or tell the orchestrator to map each new security finding to an
earlier round's key only when it is the same mechanism and to number new ones after the
highest key used on the branch.
