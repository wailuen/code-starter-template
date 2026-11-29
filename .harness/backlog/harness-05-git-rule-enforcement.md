# harness-05: the push-to-main and stash rules have no mechanical check

What's wrong: two git rules are enforced only by the agent remembering them: never push
directly to the default branch (`.claude/rules/git.md` § Rules) and never use `git stash` in a
repository with linked worktrees, because the stash stack is shared
(`.claude/rules/worktree-isolation.md` Rule 9). The harness creates linked worktrees by default,
so the second one is live in every session.

Why it matters: a pushed `main` bypasses review where the repository has no branch protection,
and a popped stash moves work between checkouts silently.

What was tried: a Claude Code `PreToolUse` hook that read the Bash command text, in a draft of
the change that added `.claude/settings.json`. Its review showed that reading shell text both lets
some real pushes and stashes through and refuses harmless commands, such as a commit message
that only mentions `git stash`. It was removed before merge.

Fix to investigate: git's own hooks see the operation instead of the command text. A `pre-push`
hook receives the destination refs on stdin, so it can refuse a push to the default branch
however the command was written, though it can be skipped (for example `git push --no-verify`,
which `.claude/rules/git.md` § Discipline already requires to be recorded). Nothing comparable
exists for `git stash`; check whether a `reference-transaction` hook, which runs on reference
updates, can see writes to `refs/stash`. Either needs installing into each clone
(`core.hooksPath`), and the installed script must be reviewed, because it runs on every push or
reference update in the repository.
