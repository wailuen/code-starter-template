# Correctness review — docs/codify-cc-hooks-ask round 1 — reviewed de71f1a84462322dbd13bdcc8c971e2be206ec17

Verdict: NOT_CLEAR

## Review Report — codify-cc-hooks-ask, round 1, commit de71f1a84462322dbd13bdcc8c971e2be206ec17, lens: correctness

Scope: `git diff origin/main...HEAD` (one commit, de71f1a). All probes below ran `problem(<command>, <cwd>)` from the hook module at the pinned commit (scratch script `cca/probe.cjs`), or real `git` in throwaway repositories under the scratchpad. The push and stash guard is described by its own header as a guardrail, not a security boundary, so its misses are reported here as correctness findings by mechanism class, with one example each. Nothing below concerns the `.env` read deny beyond its documentation.

### Findings
1. Shell keywords and common command wrappers hide a literal push or stash from the guard
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: guard-command-word-detection
   - Acceptance: NEW
   - Trigger: a literal, not run-time-built, push to the default branch written inside a brace group, an `if`/`for`/`while` body, after `!`, or behind a wrapper such as `env`, `timeout`, `nohup`, `time -p` or `sudo -u <user>`, or inside backticks.
   - Evidence: probe output from the feature branch of a throwaway repo whose origin HEAD is `main`:
     `allow      | "{ git push origin main; }"`, `allow      | "if true; then git push origin main; fi"`, `allow      | "for r in origin; do git push $r main; done"`, `allow      | "! git push origin main"`, `allow      | "timeout 30 git push origin main"`, `allow      | "env git push origin main"`, `allow      | "echo \`git push origin main\`"`. Control: `DENY-PUSH  | "command git push origin main"` and `DENY-PUSH  | "echo $(git push origin main)"`. The same word test (`gitInvocation`, `.claude/hooks/guard-git.cjs:62-77`) gates the stash check too. The texts name only run-time-built commands as the limit: `.claude/rules/git.md:111` "so a push built at run time (a variable, `eval`, a script) is not seen"; the hook header (`guard-git.cjs:9-11`) says the same.
   - Location: `.claude/hooks/guard-git.cjs` `gitInvocation` (prefix skip list at line 66) and `simpleCommands` (no reserved-word handling).
   - Suggested fix: skip shell reserved words that can start a command (`{`, `!`, `if`, `then`, `elif`, `else`, `do`, `while`, `until`) and treat backticks as a command split, the same way `(` already is; skip `env` (with its `VAR=value` words and options), `timeout <n>`, `nohup`, `time -p`, `xargs`, and `sudo` options. Add each to the "refuses every push" test. If some stay unhandled, name them in the three Enforcement texts as known limits.

2. Here-document text is read as commands, so ordinary commits and pull requests are refused
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: guard-heredoc-parsing
   - Acceptance: NEW
   - Trigger: a here-document whose body has a line starting with `git stash` (in a repository with a linked worktree, which is this harness's default mode) or `git push origin main`.
   - Evidence: in a throwaway repo with one linked worktree:
     `DENY-STASH | "git commit -F - <<'X'\ndocs(git): explain the stash guard\n\ngit stash pop in a sibling worktree takes your entry.\nX"`
     `DENY-PUSH  | "gh pr create --title t --body-file - <<'X'\n## Summary\nNever run:\ngit push origin main\nX"`
     `DENY-PUSH  | "cat > notes.md <<'X'\nTo ship, never run:\ngit push origin main\nX"`
     None of these pushes or stashes. The test at `.harness/tests/claude-hooks.mjs:37` is named "splits a command line into simple commands without breaking quotes", and the rule texts say the hook refuses a `git push` or `git stash`, not a commit message that mentions one. A `/codify` or `/fix` commit body that describes this very guard trips it. The `git commit -m "$(cat <<'EOF' ... )"` form, the one agents use most, is also refused as soon as the body has an odd number of `"` before such a line: `DENY-STASH | "git commit -m \"$(cat <<'X'\ndocs: note the 27\" screen case\n\ngit stash pop in a sibling worktree takes your entry.\nX\n)\"\n"`. With an even number of `"` the body stayed inside the outer quotes and passed.
   - Location: `.claude/hooks/guard-git.cjs` `simpleCommands` (line 38 splits on every newline).
   - Suggested fix: when a word is `<<WORD`, `<<-WORD`, `<<'WORD'` or `<<"WORD"`, skip the lines after the current line up to the line equal to the delimiter. Add the three cases above to the tests as allowed.

3. Destination parsing misses refspec patterns and short ref names that reach the default branch
   - Category: BUG
   - Severity: LOW
   - Root-cause key: guard-push-destination-parsing
   - Acceptance: NEW
   - Trigger: a push whose destination names the default branch other than as `main` or `refs/heads/main`: a pattern refspec, the matching refspec `:`, or a short form such as `heads/main`.
   - Evidence: probes `allow      | "git push origin refs/heads/*:refs/heads/*"`, `allow      | "git push origin 'refs/heads/*'"`, `allow      | "git push origin feature:heads/main"`. Real git in a throwaway repo, `git push origin feature:heads/main` printed `9c855c7..16e1a0e  feature -> main` and the bare remote then showed `refs/heads/main 16e1a0e`; `git push origin 'refs/heads/*:refs/heads/*'` attempted `main -> main` (rejected only as non-fast-forward). The matching refspec: `allow      | "git push origin :\n"` while `git push --dry-run origin :` printed `16e1a0e..6527c46  main -> main` (from branch `feat/z`, local `main` one commit ahead). Config-driven destinations are not seen either, from the same branch: with `push.default=matching`, `allow      | "git push\n"` while `git push --dry-run` printed `16e1a0e..6527c46  main -> main`; with `remote.origin.push=refs/heads/main:refs/heads/main`, `allow      | "git push origin\n"` while `git push --dry-run origin` printed `16e1a0e..6527c46  main -> main`. The rule text (`.claude/rules/git.md:111`) says it refuses a push "whose destination is the default branch".
   - Location: `.claude/hooks/guard-git.cjs` `pushProblem`, lines 109-116.
   - Suggested fix: match a pattern destination (`refs/heads/*`) against the protected names rather than refusing every `*` (so `refs/tags/*` stays allowed); refuse the matching refspec `:` when a protected branch exists locally; treat `heads/<name>` as `<name>`; either handle `push.default=matching` and `remote.<name>.push`, or name config-driven destinations as a known limit in the Enforcement texts.

4. `git stash -m list` (or `-m show`) is let through but creates a stash entry
   - Category: BUG
   - Severity: LOW
   - Root-cause key: guard-stash-action-detection
   - Acceptance: NEW
   - Trigger: a stash push with an option value that equals `list` or `show`.
   - Evidence: probe with a linked worktree present: `allow      | "git stash -m list"`, `allow      | "git stash -m \"show\""`. Real git: `git stash -m list` printed `Saved working directory and index state On main: list` and `git stash list` then showed `stash@{0}: On main: list`. `.claude/rules/worktree-isolation.md:399` says the hook refuses a `git stash` "other than `list` or `show`".
   - Location: `.claude/hooks/guard-git.cjs` `stashProblem`, line 131 (`inv.args.find((a) => !a.startsWith("-"))` takes the option's value as the action).
   - Suggested fix: take the action only from `inv.args[0]` when it does not start with `-`; otherwise the action is `push`. Add `git stash -m list` to the refused list in the test.

5. Hook header names `$(...)` as unseen; it is seen, while backticks are not
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: guard-limits-text
   - Acceptance: NEW
   - Trigger: reading the header to learn the guard's limits.
   - Evidence: `.claude/hooks/guard-git.cjs:10` "a command built at run time (a variable, `eval`, a script file, `$(...)`) is not seen". Probe: `DENY-PUSH  | "echo $(git push origin main)"` and `allow      | "echo \`git push origin main\`"`.
   - Location: `.claude/hooks/guard-git.cjs` header comment.
   - Suggested fix: correct the list (or make backticks split like `(` under finding 1 and drop `$(...)` from the list).

6. `.claude/rules/git.md` still says no hook enforces the stash advice
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: enforcement-text-stale
   - Acceptance: NEW
   - Trigger: reading git.md line 64.
   - Evidence: `.claude/rules/git.md:64` "... rather than `git stash -u`: the stash is a `.git`-scoped stack that any linked worktree can pop (`.claude/rules/worktree-isolation.md` Rule 9). No hook enforces this; a project that adds one should name it here." The new hook refuses `git stash -u` while linked worktrees exist. The new Enforcement text repeats the gap: `.claude/rules/git.md:111` "No hook checks the other rules above."
   - Location: `.claude/rules/git.md` § Destructive Working-Tree Ops Verify A Clean Working Tree First.
   - Suggested fix: at line 64, say the Claude Code hook refuses the stash part while linked worktrees exist and that nothing checks the clean-tree requirement; at line 111, name the stash refusal too.

7. The tests never exercise the remote-HEAD lookup or the `@{push}` lookup
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: guard-test-coverage
   - Acceptance: NEW
   - Trigger: a regression in either lookup.
   - Evidence: in a scratch clone at the pinned commit, replacing `for (const remote of ["origin", "upstream"])` with `for (const remote of [])` left `ℹ pass 7 / ℹ fail 0`; replacing `if (pushRef && pushRef.includes("/"))` with `if (false)` left `ℹ pass 7 / ℹ fail 0`. Reading the code, the mutated lines run on every probe that reaches them; they survive because the fixture `repo()` (`.harness/tests/claude-hooks.mjs:27-34`) has no remote, so both lookups always return null. The code itself works: in a repo whose origin HEAD is `trunk`, `DENY-PUSH  | "git push origin trunk"`; on a branch tracking `origin/main` with `push.default=upstream`, `DENY-PUSH  | "git push\n"`. The commit body's "3 and 1 failures" claim reproduces exactly for the two refusals it names.
   - Location: `.harness/tests/claude-hooks.mjs`.
   - Suggested fix: add a fixture with a local bare remote whose HEAD is a non-`main` name, and a branch tracking `origin/main` under `push.default=upstream`; assert both are refused.

8. The settings test named "keep .env.example readable" checks only the order of the deny list
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: guard-test-coverage
   - Acceptance: NEW
   - Trigger: reading the test as evidence that `.env.example` stays readable.
   - Evidence: `.harness/tests/claude-hooks.mjs:104-111` asserts the hook command string and that `Read(!**/.env.example)` sits after `Read(**/.env.*)`. It cannot show readability; only a Claude Code walk can (the commit body quotes one).
   - Location: `.harness/tests/claude-hooks.mjs`, last test.
   - Suggested fix: rename it to what it checks (for example "the deny list keeps the `.env.example` exception after the broad rule") and point to the walk as the readability evidence.

9. Refusals wider than the rules ask for
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: guard-refusal-scope
   - Acceptance: NEW
   - Trigger: commands that do not push to, or stash in, the project repository.
   - Evidence: `DENY-PUSH  | "git push origin main --dry-run"` and `DENY-PUSH  | "git push -n origin main"` (nothing is pushed); `DENY-PUSH  | "git push origin master"` in a repo whose default branch is `main` (`defaultBranches` always adds `main` and `master`, line 81); `DENY-STASH | "git stash create"` and `DENY-STASH | "git stash --help"` (neither writes to the shared stack). The push guard also fires in any throwaway repository: setting up my own fixtures needed `git push -q origin main` to a local bare remote, which the hook refuses. Reviewers and testers are told to build such repositories. The rule (`.claude/rules/git.md` § Rules) is about the project's main branch.
   - Location: `.claude/hooks/guard-git.cjs` `pushProblem`, `defaultBranches`, `stashProblem`.
   - Suggested fix: let `--dry-run`/`-n`, `stash create` (which writes no entry to the shared stack) and `--help` through, but keep refusing `stash store`, which does write to it; add `master` only when no remote HEAD is known; consider limiting the push guard to repositories whose common git folder is the project's (`CLAUDE_PROJECT_DIR`) or to non-local remotes, or name the throwaway-repo case in the refusal message with the workaround.

10. The commit-body walk shows the refusal message but not the after-state or a disposition
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: walk-receipt-after-state
   - Acceptance: NEW
   - Trigger: reading the walk as proof that Claude Code blocked the calls.
   - Evidence: the commit body quotes `git stash (linked worktree present) -> "PreToolUse:Bash hook error: This repository has linked worktrees, ..."` and, for `git push origin main`, "PreToolUse:Bash hook error: This pushes to the default branch \`main\`. ...". The wording "hook error" could also describe a non-blocking hook error, under which the call goes ahead. The receipt does not show `git stash list` staying empty or the remote `main` staying unchanged, and gives no disposition (`.claude/rules/user-flow-validation.md` MUST-2 asks for command, output and disposition). The control run without the settings shows the stash did run there, which makes the guarded run likely blocked, but that is inference.
   - Location: commit de71f1a message body.
   - Suggested fix: on the next walk, add the after-state for each refused call (`git stash list` empty; `git ls-remote <remote> main` unchanged) and a disposition line, in the follow-up commit or PR description.

### Checked and clean
- Worktree preflight from the brief passed; HEAD `de71f1a84462322dbd13bdcc8c971e2be206ec17`; `git status --porcelain` empty before and after.
- `node .harness/bin/check-adapters.mjs`: "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." exit 0.
- `node --test .harness/tests/claude-hooks.mjs` from this linked worktree: 7 pass, 0 fail. Full `node --test ".harness/tests/*.mjs"`: 127 pass, 0 fail (matches the commit body).
- Test clean-up: `find <os tmpdir> -maxdepth 1 -name 'harness-hook-*'` fired on a control folder I created, then returned nothing after a test run; `git worktree list` count unchanged (7); the test's linked worktree lives in the temp repo's own `.git`.
- Mutation claims: removing the push refusal fails 3 tests, removing the stash refusal fails 1, removing `cd` tracking fails 1.
- Harness phases are not blocked: `/deploy` (`git push origin <target>:refs/heads/production`, rollback `git push --force-with-lease origin <target>:production`), `/fix` (`<parent-sha>:refs/heads/fix/...`), release tags (`git push origin v1.0.0`, `git push origin refs/tags/v1.0.0`, `git push origin --tags`, `git push origin tag v1.0.0`), `HEAD:refs/heads/x`, `--delete feature`, `-o ci.skip origin feature`, `git -c x=y push origin feature`: all allowed. No phase, command or skill uses `git stash` or pushes `main` directly (grep of `.claude/commands`, `.harness/phases`, `.harness/guides`, `.claude/skills`, `.harness/rules`).
- Pushes that do reach the default branch are refused: `main:main`, `+HEAD:main`, `:main`, `--delete main`, `-o ci.skip origin main`, `--push-option=...`, `git -c x=y push origin main`, `git -cx=y ...`, `--git-dir=...`, `--tags origin main`, `--follow-tags` while on `main`, `--all`, `--branches`, `--mirror`, `--set-upstream origin main`, URL remotes, `HEAD~0:main`, compound `;`, `|`, `||`, `&&`, `( ... )`, trailing `&`, quoted and backslash-escaped names; quoted text (`echo "git push origin main"`, `git log --grep "..."`) is allowed.
- Feature branch tracking `origin/main` (the shape `/worktree` step 79 creates): `push.default=simple` hook allows and git itself refuses ("The upstream branch of your current branch does not match the name of your current branch"); `push.default=upstream` hook refuses; `push.default=current` allowed; `git push -u origin HEAD` allowed in all modes.
- Stash: refused from the main checkout, from the linked worktree, via `git -C` and via `cd`; `list` and `show` allowed; allowed from a folder that is not a repository.
- Wiring: the exact `command` from `.claude/settings.json` run through `sh -c` with `CLAUDE_PROJECT_DIR` set (also with a space in the path) printed the documented deny JSON and exited 0; an allowed command printed nothing and exited 0; a wrong project folder makes `node` fail to load the file with exit 1 (a non-blocking error under the documented rules, so the call goes ahead).
- Known limits the texts already state (a variable, `eval`, a script file; Codex runs no hook; scripts that open a `.env` file are not stopped) are left as stated.
- Docs consistency: `.harness/README.md` § Not included, `.harness/guides/project-profile.md` § Mechanical checks, `.claude/rules/worktree-isolation.md` and `.claude/rules/security.md` Enforcement match the hook and settings (apart from findings 1-6). `.harness/adapters/claude.md:54` ("No Claude hook records reviewer launches by default") and `.harness/adapters/codex.md:206` ("No hook is configured by default", Codex) stay true; `docs/tutorial.md:63` ("does not pre-approve any commands") stays true since the settings add only deny rules; root `README.md` has no hook claim. No phase or command asks the agent to read a `.env` file (grep across rules, commands, phases, guides, agents, roles, skills, tutorial; control hit on `.claude/rules/security.md:90`).
- The Claude Code `claude -p` walk quoted in the commit body is the author's; I did not re-run it.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The change adds no documentation code blocks; the commands in the rule and profile texts were exercised as probes above.

Background tasks still running: none.
