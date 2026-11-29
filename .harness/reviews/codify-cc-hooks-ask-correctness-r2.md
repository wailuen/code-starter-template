# Correctness review — docs/codify-cc-hooks-ask round 2 — reviewed b81e933b7276ae45276a35917c54f9e1da12482a

Verdict: NOT_CLEAR

## Review Report — codify-cc-hooks-ask, round 2, commit b81e933b7276ae45276a35917c54f9e1da12482a, lens: correctness

Scope: `git diff origin/main...HEAD` (two commits, de71f1a and b81e933; both messages read). Merge base equals `origin/main` (`72e5f25bd3d7f1ea53920ca8ee7f528d711e4480`). Walks below ran `claude -p` (Claude Code 2.1.332, `--permission-mode bypassPermissions`, `--output-format stream-json --verbose`) in throwaway git repositories under the scratchpad (`cca/walk-r2/`), each file holding only a `MARK=<unique>` dummy line. For every step I read the tool call and its tool result in the stream, not only a marker count (parser `cca/walkparse.mjs`).

### Round 1 findings
All ten round 1 findings concerned the removed hook, its tests or its walk. `git diff origin/main HEAD --name-status` lists only `M .claude/rules/security.md`, `A .claude/settings.json`, `M .harness/README.md`, `A .harness/backlog/harness-05-git-rule-enforcement.md`, `M .harness/guides/project-profile.md`. `.claude/hooks/` at HEAD equals `main` (`lib/state-io.js`, `lib/state-resolver.js`, `package.json`); `.harness/tests/` has no `claude-hooks.mjs`; `.claude/settings.json` has no `hooks` key.
1. guard-command-word-detection: resolved (hook removed).
2. guard-heredoc-parsing: resolved (hook removed).
3. guard-push-destination-parsing: resolved (hook removed).
4. guard-stash-action-detection: resolved (hook removed).
5. guard-limits-text: resolved (hook and its header removed).
6. enforcement-text-stale: resolved. `.claude/rules/git.md` is identical to `main`, so line 64 "No hook enforces this" and line 111 "No hook checks the rules above automatically" are true again.
7. guard-test-coverage (lookups): resolved (test file removed).
8. guard-test-coverage (settings test name): resolved (test file removed).
9. guard-refusal-scope: resolved (hook removed).
10. walk-receipt-after-state: resolved for the hook (no hook to walk). The new walk receipt has a different gap, finding 1 below.

### Findings
1. The commit-body walk could not show whether the broad in-project rule or the `.env.example` exception works
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: walk-receipt-discrimination
   - Acceptance: NEW
   - Trigger: reading the b81e933 walk as evidence that `Read(**/.env.*)` refuses and `Read(!**/.env.example)` re-allows.
   - Evidence: every in-project file the receipt lists as refused (`proj/.env, .env.local, .env.development.local, sub/.env, .envrc`) is also matched by an absolute rule (`//**/.env`, `//**/.env.local`, `//**/.env.*.local`, `//**/.envrc`). So the receipt would read the same if `Read(**/.env.*)` matched nothing, and `.env.example` "readable 1" would also follow from a broad rule that never fires. The receipt also gives counts only; a 0 looks the same when the model never attempted the read. My walks close the gap and the claims hold: run 1 (exact settings, `cmp` identical to HEAD) `Read "$R/proj/.env.custom" -> <tool_use_error>File is in a directory that is denied by your permission settings.</tool_use_error>`, `Read "$R/proj/sub/.env.custom" -> ... denied ...`, `Read "$R/proj/.env.example" -> 1 MARK=MprojEXAMPLE`, `Read "$R/proj/sub/.env.example" -> 1 MARK=MprojSUBEXAMPLE`, `Bash "cat .env.custom" -> Permission to use Bash with command cat .env.custom has been denied.`, `Bash "cat .env.example" -> MARK=MprojEXAMPLE`. Run 3 (same file minus the `Read(!**/.env.example)` line): `Read "$R/proj-noex/.env.example" -> ... denied ...` and `sub/.env.example -> ... denied ...`, so that line is what keeps `.env.example` readable. Run 2 control (no settings file, same user settings): `.env`, `.env.custom` and `cat .envrc` all returned their markers, so the refusals come from the project file.
   - Location: commit b81e933 message body, "Walk:" block.
   - Suggested fix: none needed for the code. If the receipt is restated (PR description, codify log), add an in-project name that no absolute rule covers (for example `.env.custom`), the without-exception run, and the no-settings control, each with the tool result text.

2. The Enforcement text says the deny applies, but one session condition turns the whole list off and is not listed
   - Category: BUG
   - Severity: LOW
   - Root-cause key: correctness-env-deny-gap-1
   - Acceptance: NEW
   - Trigger: security-relevant, see security lens.
   - Evidence: security-relevant, see security lens. A walk with the exact settings file (`cmp` identical to HEAD) found that under one session condition the deny list is not applied at all: files refused in run 1 returned their markers. No harness phase, command or guide creates that condition, but none forbids it. Details are withheld from this committed report because the repository is public; the coordinator has them.
   - Category basis: `.claude/rules/security.md:192` states as fact that the settings file "denies the Read tool, and Bash commands that name the file directly", and the "It does not stop ..." list (`:196-198`) is the only statement of its limits. The shipped enforcement claim is false under an unlisted condition, which is a self-description-of-enforcement defect (`.harness/rules/product-completion-first.md` table, BUG), and MUST-1 resolves an ambiguous category toward BUG. Round 1 treated limits missing from these same Enforcement texts the same way (its findings 1, 3 and 4). The fix is one clause.
   - Location: `.claude/rules/security.md` § Enforcement (the "It does not stop ..." sentence); `.harness/guides/project-profile.md` § Mechanical checks, "Env-file read deny" row.
   - Suggested fix: name the condition in the "does not stop" list in both places (wording from the coordinator's private note).

3. "which covers the sibling worktrees outside it" can be read as full coverage of those worktrees
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: deny-limits-wording
   - Acceptance: NEW
   - Trigger: reading `.claude/rules/security.md` § Enforcement as "sibling worktrees get the same protection as the project".
   - Evidence: `.claude/rules/security.md:194-196` "and for `.env`, `.envrc`, `.env.local`, `.env.*.local`, `.env.development`, `.env.production`, `.env.staging` and `.env.test` in any folder, which covers the sibling worktrees outside it." The settings match that list exactly (`.claude/settings.json:5-16`), and run 1 showed the outside list behaves exactly as enumerated (per-file results with the coordinator). The in-project list is wider (`.env.*`), so the sibling copies get less than the project, which the sentence does not say.
   - Location: `.claude/rules/security.md` § Enforcement.
   - Suggested fix: say "which covers those names in the sibling worktrees outside it", so the reader sees the outside protection is by name only.

4. `.harness/README.md` § Not included now says both that no rule is enforced at tool-call time and that one tool-call check ships
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: readme-not-included-contradiction
   - Acceptance: NEW
   - Trigger: reading the Hooks bullet.
   - Evidence: `.harness/README.md:103` "The harness deliberately ships without the following" and `:106-107` "so no rule is enforced mechanically at tool-call time; the one tool-call check is the `.env` read deny in `.claude/settings.json`". The deny is a tool-call check that enforces part of `security.md`, so the two halves of the sentence disagree, and it sits under a heading of things not shipped. Line 108 is 127 characters; lines 103-115 are otherwise 44-94. In `.claude/rules/security.md`, lines 199 and 200 are 120 and 123 against 80-96 for 192-198.
   - Location: `.harness/README.md` § Not included, Hooks bullet.
   - Suggested fix: for example "No hooks are configured. The only tool-call check is the `.env` read deny in `.claude/settings.json` (...); every other rule's Enforcement section says what review has to catch instead." Rewrap both passages.

5. The backlog item overstates what a `pre-push` hook can catch and how often the hooks run
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: backlog-fix-claims
   - Acceptance: NEW
   - Trigger: someone picking up harness-05 from its "Fix to investigate" text.
   - Evidence: `.harness/backlog/harness-05-git-rule-enforcement.md:20-21` "so it can refuse a push to the default branch however the command was written". `git help -m push`: "--verify, --no-verify  Toggle the pre-push hook ... With --no-verify, the hook is bypassed completely." `.claude/rules/git.md` § Discipline allows a documented `--no-verify`. Lines 23-24 "because it runs on every git command in the repository": `git help -m githooks` says `reference-transaction` "is invoked by any Git command that performs reference updates", and `pre-push` runs only on push.
   - Location: `.harness/backlog/harness-05-git-rule-enforcement.md`, "Fix to investigate".
   - Suggested fix: add that `--no-verify` skips `pre-push`, so it is a guardrail the agent can still bypass (a server-side branch protection rule cannot be); say the hooks run on pushes and on ref updates respectively.

6. The profile's Mechanical checks row has no runnable command in the Command column
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: profile-row-not-a-command
   - Acceptance: NEW
   - Trigger: `/validate` "Project guard scripts | Every other check the project lists" (`.claude/commands/validate.md:47`) or anyone running each listed check.
   - Evidence: `.harness/guides/project-profile.md:98` header `| Check | Command | What a failure means |`; `:102` Command cell "`permissions.deny` in `.claude/settings.json`". Every other filled row holds a command (`node .harness/bin/check-adapters.mjs`, `node --test ".harness/tests/*.mjs"`).
   - Location: `.harness/guides/project-profile.md` § Mechanical checks.
   - Suggested fix: write "none (applied by Claude Code at tool-call time; nothing to run)" plus the file, so a validator knows to skip it rather than search for a command.

### Checked and clean
- Preflight from the brief passed; HEAD `b81e933b7276ae45276a35917c54f9e1da12482a`; `git status --porcelain` empty before and after.
- Removed hook leaves nothing: `git grep -n -i -E 'guard-git|claude-hooks|guard\.cjs|PreToolUse|hook (that )?refuses|refuses (a |every )?(push|stash)'` matched only `.claude/rules/worktree-isolation.md:398` (unchanged from `main`, says no PreToolUse check exists, true) and the backlog item's history line. `git diff origin/main HEAD --stat -- .claude/rules/git.md .claude/rules/worktree-isolation.md` is empty; `.harness/README.md` differs only in the Hooks bullet (finding 4).
- Text versus settings: the twelve deny entries match `security.md:192-196` one for one (in-project `.env`, `.env.*`, `!.env.example`, `.envrc`; any-folder `.env`, `.envrc`, `.env.local`, `.env.*.local`, `.env.development`, `.env.production`, `.env.staging`, `.env.test`). Inside the project, a name only `**/.env.*` covers is refused (run 1), at depth too; `.env.example` readable at root and in a subfolder; Bash `cat` follows the same rules in and out of the project. `.env.production` outside was not in my walk; the commit walk lists it refused. The "folder named `.env.example`" limit was not walked, and the commit body's two "did not work, so not shipped" claims (an absolute `.env.example` exception; a rule for a folder named `.env.example`) were not re-walked.
- Backlog number: `git log --all --diff-filter=A --name-only --format= -- .harness/backlog/` lists harness-01 to harness-04 and this branch's harness-05 only, so 05 is highest-plus-one. The file states what is wrong, why it matters and a fix, as `.harness/backlog/README.md` asks; its account of round 1 matches my round 1 report. Rule anchors exist: `.claude/rules/git.md:76` "No direct push to main", `.claude/rules/worktree-isolation.md:277` "### 9. The Stash Stack Is `.git`-Scoped And Shared".
- Settings parse: `JSON.parse` gives keys `$schema, permissions`, 12 deny entries. `$schema`: the schemastore file (now served from `https://www.schemastore.org/claude-code-settings.json`; the committed URL redirects there) lists `$schema` as a property, and each of the 12 entries matches its `permissionRule` pattern. All four walks' stderr files are empty, so Claude Code printed no settings warning.
- No harness step is newly refused: `git grep -n -F '.env'` over the whole tree, read hit by hit: no phase, command, skill, guide, rule, role, agent, adapter, root file or doc has the agent read, copy (`cp .env.example .env`), source or create a `.env` file. `.harness/rules/e2e-god-mode.md:120` ("Configuration (e.g. `.env`) loaded and verified") is met by the app loading it, not by the agent reading it; `.harness/guides/task-delivery.md:99` asks the user, not the agent, to put values in `.env`.
- Other docs stay true: `.harness/adapters/claude.md:54`, `.harness/adapters/codex.md:206`, `docs/tutorial.md:63` ("does not pre-approve any commands"; the file adds only deny rules).
- `node .harness/bin/check-adapters.mjs`: "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." exit 0.
- `node --test ".harness/tests/*.mjs"`: tests 120, pass 120, fail 0 (127 in round 1 minus the 7 removed hook tests). The second commit body cites only check-adapters; this fills that gap.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. No new code blocks; the settings file was exercised by the four walks above.

Background tasks still running: none.
