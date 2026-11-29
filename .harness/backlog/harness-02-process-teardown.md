# harness-02: nothing stops long-running processes a session leaves behind

What's wrong: sessions and their subagents leave dev servers, preview servers, background wait
loops and test containers running after the work that needed them is done. Nothing in the
harness says who stops them. Seen downstream: finished subagents still "waiting on shells", a
dev server still running days after its worktree was removed (serving code that no longer
exists, holding its port), and local service containers left idle at session end. Tracked as
GitHub issue #11.

Why it matters: an idle server keeps its port, so the next start command refuses to run; an
orphan serves stale code; memory and containers pile up. Without a record of who started what,
a later session cannot tell this project's leftovers from other projects' processes or other
Claude sessions, so it cannot safely clean up.

Fix: extend Rule 8's "creation owns teardown" to processes (new Rule 10 in
`.claude/rules/worktree-isolation.md`), wired into `/wrapup`, `/ws`, the dispatch guidance in
`.harness/rules/agent-delegation.md` and the project profile. Change on branch
`docs/codify-process-teardown-ask`.
