# harness-04: the harness stops for questions whose answer is obvious

What's wrong: in the issue #11 session the agent stopped several times for confirmations the
user then answered in one line ("yes to all four", "yes.."). Each had a clear recommendation
and was already covered by the user's earlier "yes" to doing the work. The user then said, on
2026-11-29: "i also want the harness to be autonomous and do not ask obvious question", and
that "this apply to this code-starter-template too".

Why it matters: every needless stop costs the user a round-trip and stalls unattended work;
it also trains the user to answer "yes" without reading, which weakens the questions that do
matter (deleting things a session did not start, data loss, security exceptions).

Fix (to design in the harness-optimization work): tighten `.harness/rules/autonomous-execution.md`
§ What needs the user and `.claude/rules/recommendation-quality.md` MUST-7 so that a pick the
user's brief or an earlier approval already covers is made and reported, not asked; keep the
real gates, bundled into one message. Check every phase and command that says "ask" against
that test.
