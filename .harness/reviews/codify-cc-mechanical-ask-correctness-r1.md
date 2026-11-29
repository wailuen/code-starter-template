# Correctness review — docs/codify-cc-mechanical-ask round 1 — reviewed 1215898b2a303d336dcb4e19d6e0b411280544a2
Verdict: CLEAR

## Review Report — codify-cc-mechanical-ask, round 1, commit 1215898b2a303d336dcb4e19d6e0b411280544a2, lens: correctness

No BUG and no INVEST-NOW finding. Five INCREMENTAL findings follow, all wording or same-class leftovers. None changes how any rule loads.

### Findings
1. Leftover "flag" and "unused option" wording around the isolation option
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: isolation-option-wording
   - Acceptance: NEW
   - Trigger: a reader of Rule 1 and the MUST NOT list
   - Evidence:
     - `.claude/rules/worktree-isolation.md:22`: "then dispatches without any harness isolation flag". This still credits the option to "the harness", while line 14 now says it is "Claude Code's `isolation: \"worktree\"` option" and "this harness does not use" it.
     - `.claude/rules/worktree-isolation.md:414` (MUST NOT list): "Both flags place the worktree under the repo's own `.claude/`". `EnterWorktree({name})` is a tool call, not a flag, and the rest of the commit now says "option".
     - `.claude/rules/worktree-isolation.md:45`: "# DO NOT — the unused option (lands at ...)", and `:199`: "omit -b (or use the unused option)". "Use the unused option" reads as a contradiction.
     - `.claude/commands/worktree.md:24-25`: "this harness does not use Claude Code's `isolation: \"worktree\"` / `EnterWorktree({name})` ... which place agent waves under `.claude/worktrees/`". `EnterWorktree({name})` creates a session worktree, not an agent wave (the same file, line 74, says so). This text was in the old sentence too, but the commit rewrote it.
   - Location: `.claude/rules/worktree-isolation.md` Rule 1 (a), Rule 1 DO NOT block, Rule 6 DO NOT block, MUST NOT list; `.claude/commands/worktree.md` intro.
   - Suggested fix: use one term. For example, line 22 "without Claude Code's isolation option"; line 414 "Both place the worktree ..."; lines 45 and 199 "the isolation option"; worktree.md "which place the worktree under `.claude/worktrees/`".

2. `paths` lists in `.harness/rules/*.md` are read by no loader, and one has already drifted from its pointer
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: unread-rule-front-matter
   - Acceptance: NEW
   - Trigger: someone edits the scope of a shared rule in `.harness/rules/` and expects it to take effect
   - Evidence:
     - The commit's reason for removing keys is that nothing reads them. Claude Code loads `.claude/rules/` only (`.harness/adapters/claude.md:9`: "Claude Code loads `.claude/rules/*.md` itself; the six that are pointers to `.harness/rules/` must be followed through"). Codex reads every rule at session start, whatever its scope (`AGENTS.md:17-18`: "Read and follow every `.harness/rules/*.md` ... they apply to every task"). No script in `.harness/bin`, `.harness/lib` or `.harness/tests` parses rule front matter (`git grep` for `front matter|frontmatter|paths` there found only the journal-entry parser in `check-codify-allowlist.mjs` and the "Ignore Claude frontmatter" text in `check-adapters.mjs:39`). So the `paths` block kept in the four `.harness/rules/` files is read by nothing, the same as the removed keys.
     - Drift: comparing the pointer's list with the shared file's list for `e2e-god-mode` gives `<   - "tests/**/*.spec.*"`. The pointer `.claude/rules/e2e-god-mode.md:10` has it; `.harness/rules/e2e-god-mode.md` does not. The other three pairs match. This drift is already on `origin/main` (72e5f25; last change to the shared file 18f7f8f, 2026-10-08), so this commit did not cause it.
     - `.harness/phases/codify.md:179-181` says the pointer carries "`paths:` frontmatter on some" and tells authors to "edit the `.harness/rules/` file, never the pointer". An author who follows that and edits the shared file's `paths` changes nothing.
   - Location: `.harness/rules/{completion-criterion,e2e-god-mode,product-completion-first,redteam-stall-debug}.md` front matter; `.harness/phases/codify.md` § 2.
   - Suggested fix (follow-up, ask-first): either drop `paths` from the four shared files, and say in `codify.md` § 2 that the pointer's `paths` is the scope Claude Code uses, or keep both and add a check that the two lists match. Either way, align the `e2e-god-mode` lists.

3. A changed line still says `CLAUDE.md` does not load from parent folders, and the official docs say it does
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: claude-md-ancestor-load-claim
   - Acceptance: NEW
   - Trigger: a reader relies on the Rule 7 explanation of nested-worktree costs
   - Evidence:
     - `.claude/commands/worktree.md:17-18` (edited in this commit): "`CLAUDE.md` and rules with no `paths` (always loaded) do NOT ancestor-load." `.claude/rules/worktree-isolation.md:209` says the same.
     - code.claude.com/docs/en/memory, quoted through a fetch agent (I did not read the page myself): "Claude Code loads `CLAUDE.md` and `CLAUDE.local.md` from your current working directory and every directory above it." The same fetch found nothing on whether `.claude/rules/` in parent folders loads.
     - The harness text describes a measurement ("measured (Claude Code 2.1.x, untracked-sentinel probe)"). I did not repeat it, so this is a conflict I have not resolved, not proof that the line is wrong. The edit kept the old claim and only reworded which rules it covers. The sibling-placement conclusion does not depend on this clause.
   - Location: `.claude/commands/worktree.md` intro (b); `.claude/rules/worktree-isolation.md` Rule 7.
   - Suggested fix: re-run the probe on the current Claude Code version, or limit the clause to what was measured (for example "in our 2.1.x probe, unconditional rules did not load twice") and cite the docs line for `CLAUDE.md`.

4. The commit body calls `/doctor` a bundled skill
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: commit-body-doctor-kind
   - Acceptance: NEW
   - Trigger: a reader of the commit or PR text
   - Evidence:
     - Commit 1215898 body: "The project's /doctor and /design keep their names: both replace Claude Code's bundled skills on purpose".
     - code.claude.com/docs/en/commands, quoted through a fetch agent: `/doctor` is listed as a built-in command ("Alias: `/checkup`"); `/design` is labelled "Skill" (a bundled skill).
     - code.claude.com/docs/en/skills, "Resolve skills that share a name" table, quoted through a fetch agent: bundled skill row "Your skill replaces the bundled command, but not its aliases."; built-in command row "In a local terminal session, your skill replaces the built-in command, but not its aliases." So the `/doctor` replacement is documented only for a local terminal session. The table does not name `.claude/commands/` files against built-in names directly; the fetch agent inferred they behave like skills.
     - Keeping the names is still sound, and `docs/tutorial.md:49` already names `/checkup`.
   - Location: commit 1215898 message; `docs/tutorial.md:49` / `docs/build_tutorial.py:57` ("both replace Claude Code's built-in commands").
   - Suggested fix: do not amend (`.claude/rules/git.md` § Discipline). Say it correctly in the PR description: "/design replaces a bundled skill; /doctor replaces a built-in command in a local terminal session". Optionally record a follow-up to add that terminal-only caveat to the tutorial.

5. Two skill sub-files still carry `priority: HIGH` front matter
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: unread-skill-front-matter
   - Acceptance: NEW
   - Trigger: none at runtime; same class as the removed keys, outside the stated rule scope
   - Evidence: `.claude/skills/12-testing-strategies/impossibility-surface.md:4` and `.claude/skills/12-testing-strategies/oidc-offline-crypto-test-vectors.md:4`: "priority: HIGH" (both also have `tags:`). No harness script reads them (same grep as finding 2). These are sub-files inside a skill folder, not `SKILL.md`. My inference, not checked against the docs, is that Claude Code does not parse their front matter at all.
   - Location: the two files above.
   - Suggested fix: record a follow-up to drop `priority` and `tags`, or leave them and say in the PR why skills are out of scope.

### Checked and clean
- Worktree checks passed. HEAD = 1215898b2a303d336dcb4e19d6e0b411280544a2, one commit on top of origin/main 72e5f25 (the merge base); `git status --porcelain` was empty before and after every command.
- The diff removes only `priority`, `scope`, `cli_delivery`, `name` and `description` lines, plus the empty `---` blocks they leave. Apart from `worktree-isolation.md` and `worktree.md`, a filter of every +/- line in the rule files left nothing else.
- Path scoping is unchanged. On origin/main, every rule with `scope: path-scoped` already had `paths:`, and every `scope: baseline` rule had none (checked per file with `git show origin/main:<f>`). No rule moved between always-loaded and path-scoped, so no rule's meaning or loading changes.
- Front matter is well formed in all 22 `.claude/rules` and 6 `.harness/rules` files. Each file either starts with a `# ` heading or has one `---` block holding only `paths:` and `  - "<glob>"` lines, closed by `---`. An awk check confirmed this, and it flagged a planted `foo: 1` in a control. No empty `---` blocks are left.
- No surviving reference to the removed keys. Control first: `git grep -niE 'priorit'` hits `task-delivery.md:3`, and `git grep -c '^priority:' origin/main -- .claude/rules` is above 0. Then `git grep -niE 'priorit|baseline|skill.channel|cli.delivery|load order|loading order' -- .` across the whole tree: every hit is unrelated (task-delivery § Priority, value-prioritization, test "baseline", design levels) except the two skill files in finding 5. `git grep -niE 'retir'` hits only `probe-driven-verification.md:243` (regex assertions) and `README.md:53` (retiring the product), so nothing still calls the option "retired".
- `paths` as the only field read, and no-`paths` rules loading at launch: memory docs, quoted through a fetch agent: "`paths` is the only field Claude Code reads from a rule; any other field is ignored without an error." and "Rules without `paths` frontmatter are loaded at launch with the same priority as `.claude/CLAUDE.md`." This matches the commit body and `worktree.md:18` "(always loaded)".
- The option is still supported: the sub-agents docs, quoted through a fetch agent, list `isolation` with "Set to `worktree` to run the subagent in a temporary git worktree". The worktrees docs refer to "the default location under `.claude/worktrees/`". The Agent tool in this session also offers `isolation: "worktree"`. The new wording "still supported but places the worktree under the repo's own `.claude/`" is accurate.
- Not verified: the exact `<repo>/.claude/worktrees/agent-<id>` path in Rule 1 (a) (old text, unchanged). The docs fetch did not state the subagent path, only "default location". If that location can be configured, "places the worktree under `.claude/`" describes the default only. Not raised as a finding.
- `/checkup` is named in `docs/tutorial.md:49` and `docs/build_tutorial.py:57`, as the commit body says.
- `node .harness/bin/check-adapters.mjs`: "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." Exit 0. It does not read rule front matter, so this shows only that the adapters did not regress.
- `node --test ".harness/tests/*.mjs"`: tests 120, pass 120, fail 0. No test reads rule front matter, so this shows no regression only. The "nothing parses the keys" claim rests on the grep above.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only code blocks in the changed areas are the `Agent(...)` DO/DO NOT examples in `worktree-isolation.md`. Their code lines are unchanged and are illustrations, not runnable programs; only their comment labels changed (covered by finding 1).

### Background tasks
- None started; none running.
