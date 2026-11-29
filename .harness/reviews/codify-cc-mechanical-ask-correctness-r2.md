# Correctness review — docs/codify-cc-mechanical-ask round 2 — reviewed 7e06680dfc400b731ce3913bd4c31b4484daa748
Verdict: CLEAR

## Review Report — codify-cc-mechanical-ask, round 2, commit 7e06680dfc400b731ce3913bd4c31b4484daa748, lens: correctness

No BUG and no INVEST-NOW finding. Two INCREMENTAL findings follow. Both are small leftovers of round 1 notes 1 and 5. Neither changes how any rule loads.

### Round 1 notes: does each fix hold?

1. `isolation-option-wording`: mostly holds. The four sites round 1 quoted are fixed. `.claude/rules/worktree-isolation.md:22` "dispatches without Claude Code's isolation option"; `:45` and `:199` now say "the `isolation` option" / "pass the `isolation` option"; `:414` "Both place the worktree ..."; `.claude/commands/worktree.md:26-27` now says "`isolation: \"worktree\"` (for agent waves) or `EnterWorktree({name})` (for a session)". Two "flag" leftovers remain (finding 1).
2. `unread-rule-front-matter`: holds. All six `.harness/rules/*.md` now start with their `# ` heading (checked with `head -1` on each). `.harness/phases/codify.md:179-182` now says the pointer's `paths:` "is what decides when Claude Code loads it" and "a change to when it loads goes in the pointer's `paths:`". The `e2e-god-mode` drift is gone, because only one list is left: `.claude/rules/e2e-god-mode.md` keeps all eight globs, including `"tests/**/*.spec.*"`. The four pointer lists match the removed shared lists exactly, apart from that extra glob, which was already only in the pointer. So no rule's scope changed.
3. `claude-md-ancestor-load-claim`: holds. `.claude/commands/worktree.md:17-20` and `.claude/rules/worktree-isolation.md:209` now state the probe result as an observation ("That probe saw no double load of `CLAUDE.md` ...", "The harness's own probe saw this only for path-scoped rules"), then cite the docs and hedge with "may get those twice as well". The docs agree. code.claude.com/docs/en/memory, read through a fetch agent with the quotes given verbatim: "Claude Code loads `CLAUDE.md` and `CLAUDE.local.md` from your current working directory and every directory above it." The page does not say whether `.claude/rules/` in parent folders loads, and the new text claims nothing about that. One point supports the hedge (my inference): a worktree nested at `<repo>/.claude/worktrees/x` has `<repo>/.claude/` as a parent folder, and this repository keeps its `CLAUDE.md` there.
4. `commit-body-doctor-kind`: holds for what round 1 required. The 7e06680 body adds "Correction to the previous commit's message: /doctor is replaced by the project's own command, and the built-in stays reachable as /checkup." It no longer calls `/doctor` a bundled skill, and 1215898 was not amended, as `.claude/rules/git.md` § Discipline requires. Round 1 marked the "local terminal session only" caveat and the tutorial follow-up as optional. They were not taken up: `docs/tutorial.md:49` still says "both replace Claude Code's built-in commands". I do not raise this again.
5. `unread-skill-front-matter`: partly holds. `priority: HIGH` is gone from both files. `tags:` and a `paths:` list remain (finding 2).

### Findings
1. Two "flag" leftovers in the isolation-option wording
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: isolation-option-wording
   - Acceptance: NEW
   - Trigger: a reader of `/worktree` or the Rule 1 DO example
   - Evidence:
     - `.claude/commands/worktree.md:34-35`: "a DISPATCHED agent does, because nothing sets its cwd once the flag is gone." This is the old "retired flag" framing: "the flag" was never introduced in the rewritten paragraph, and "once ... is gone" says it was removed. The paragraph above (`:26`) now says the harness "does not use" the option.
     - `.claude/rules/worktree-isolation.md:37`: "# DO — pre-made SIBLING, no isolation flag, STEP-0 assertion MANDATED in the prompt". Every other site in the file now says "option".
     - Found with `git grep -niE 'retir|isolation flag|the flag' -- .`, run over the whole tree with no output limit (10 hits). Every other hit is unrelated (`ws.md:134`, `recommendation-quality.md:225-226`, `redteam-stall.cjs:61`, `redteam-stall-debug.md:119,151`, `probe-driven-verification.md:243`, `README.md:53`).
   - Location: `.claude/commands/worktree.md` intro, last sentence of the second paragraph; `.claude/rules/worktree-isolation.md` Rule 1 DO example comment.
   - Suggested fix: `worktree.md:35` "because nothing else sets its cwd when the isolation option is not used"; `worktree-isolation.md:37` "no `isolation` option".

2. The two skill sub-files still carry `tags:` and a `paths:` list that nothing reads
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: unread-skill-front-matter
   - Acceptance: NEW
   - Trigger: none at runtime. A reader may take the `paths:` list to mean the file loads when tests are touched.
   - Evidence:
     - `.claude/skills/12-testing-strategies/impossibility-surface.md:4-9`: "tags: [testing, security, ...]" then "paths:" with "  - \"tests/**\"", "  - \"**/*test*\"", "  - \"**/*spec*\"". `oidc-offline-crypto-test-vectors.md:4-5` has the same shape.
     - These are sub-files that `.claude/skills/12-testing-strategies/SKILL.md:12,15` links to. They are not `SKILL.md` files. `git grep -nE '^(paths|tags|name|description):' -- '.claude/skills/**'`, leaving out `SKILL.md`, finds only these two files plus one `description:` in `10-deployment-git/application-deployment.md:2`. No script in `.harness/bin`, `.harness/lib` or `.claude/hooks` mentions `tags`.
     - Commit 7e06680 removes the `.harness/rules` `paths` lists because they "were read by nothing". These `paths` lists fall under the same reasoning. code.claude.com/docs/en/skills, read through a fetch agent with the quotes given verbatim: "Configure a skill with YAML frontmatter between `---` markers at the top of `SKILL.md`." Its `paths` row ("Glob patterns for the files that activate this skill") belongs to that `SKILL.md` front matter. For supporting files the page says only: "Reference supporting files from `SKILL.md` so Claude knows what each file contains and when to load it." The page never says a supporting file's front matter is ignored. So "Claude Code does not read this block" is my inference from the docs, not a quoted statement.
     - Round 1 suggested dropping `priority` and `tags`, or saying in the PR why skills are out of scope. Only `priority` was dropped.
   - Location: the two files above, front matter.
   - Suggested fix: drop `tags:` and `paths:` from both sub-files (and `name:` and `description:` too, since the docs describe front matter only for `SKILL.md`), or say in the PR that skill sub-files are out of scope for this branch.

Open check, not a finding: `.claude/rules/worktree-isolation.md:22` (Rule 1 (a), edited on this branch) says `isolation: "worktree"` and `EnterWorktree({name})` "both place the worktree at `<repo>/.claude/worktrees/agent-<id>`". I could not confirm or refute this path. Through a fetch agent: code.claude.com/docs/en/worktrees says "By default, the worktree is created under `.claude/worktrees/<name>/` at your repository root" for `claude --worktree <name>`. The sub-agents page says only "Set to `worktree` to run the subagent in a temporary git worktree". No page I read states the path for `EnterWorktree`, and `agent-<id>` appears on none of them. The sentence is old text; this branch changed only its first half. A safe wording is `<repo>/.claude/worktrees/` with no folder name, which is true either way.

### Checked and clean
- Worktree checks passed as written. HEAD = 7e06680dfc400b731ce3913bd4c31b4484daa748, two commits on top of the merge base 72e5f25bd3d7f1ea53920ca8ee7f528d711e4480. I read both commit messages in full. `git status --porcelain` was empty before the test run, and `git status --porcelain --ignored` was empty after it. I wrote nothing in the worktree.
- Nothing relies on `.harness/rules/*.md` having front matter. `.harness/bin/check-adapters.mjs` renders only from `.harness/manifest.json` (`renderAdapters`, lines 58-85). Its only front-matter mention is the "Ignore Claude frontmatter model, effort and tools" text for generated Codex agents (line 39). `.harness/adapters/codex.md` § Session entry says "Read every `.harness/rules/*.md` and `.claude/rules/*.md` at session start", and `AGENTS.md:17-18` says the same, regardless of front matter. `git grep -nE 'front ?matter|frontmatter'` across the tree finds only journal-entry front matter (`check-codify-allowlist.mjs`, `learn.md`, `codify.md:77-78`, `journal.md`), deploy config, agent files and the codex.md line. None of these is about shared rule files. `git grep -nE 'harness/rules|rules/'` in the scripts finds only comment citations and test fixture paths.
- No other file says a shared rule's `paths` decide loading. `git grep` for `paths:`, `` `paths` ``, `path-scoped`, `always loaded` and `ancestor-load`, outside `.claude/rules` and `.claude/skills`, hits only `codify.md:180-182` (now correct), `worktree.md:10,16,18,22,94` (about `.claude/rules`, correct) and unrelated code. A second sweep across the whole tree for the parent-folder claim in other words (`git grep -niE 'ancestor|parent (folder|dir)|nested (root|worktree)|double.?load|loads? .*twice'`, no output limit) finds no file that still says `CLAUDE.md` or rules with no `paths` do not load from parent folders. The only loading statements are `worktree.md:15-21,94` and `worktree-isolation.md:209-230`, and they speak about path-scoped rules or carry the new hedge. A full `isolation` + `worktree` sweep found no other "retired" or "flag" wording beyond finding 1. `.harness/adapters/claude.md:9` says "Claude Code loads `.claude/rules/*.md` itself; the six that are pointers to `.harness/rules/` must be followed through", which is consistent. No `.harness/rules` body refers to its own front matter (`git grep -nE 'paths|scope:|front|baseline' -- .harness/rules` finds only unrelated prose).
- Front matter shape across all 22 `.claude/rules` files and 6 `.harness/rules` files (counted with `ls ... | wc -l` this session): each file either starts with `# ` or has exactly one `---` block holding only `paths:` and `  - "<glob>"` lines. An awk check found no violation. It did flag a planted `foo: 1` in a control file in the scratchpad, so it can fire. No empty `---` block is left. `git grep -nE '^(priority|scope|cli_delivery):'` finds nothing at HEAD. The same grep on `origin/main` finds hits, so the check can fire.
- Every removed `.claude/rules` line (besides `worktree-isolation.md`) is a `priority`, `scope`, `cli_delivery`, `name` or `description` key, or a `---` fence. The filtered diff showed no other `+` or `-` line.
- Memory docs, read through a fetch agent with the quotes given verbatim: "`paths` is the only field Claude Code reads from a rule; any other field is ignored without an error." and "Rules without `paths` frontmatter are loaded at launch with the same priority as `.claude/CLAUDE.md`." This matches both commit bodies and `worktree.md:18`.
- `node .harness/bin/check-adapters.mjs`: "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." Exit 0. It does not read rule files, so this shows only that the adapters did not regress.
- `node --test ".harness/tests/*.mjs"`: tests 120, pass 120, fail 0. No test reads shared-rule front matter, so this shows only that nothing regressed. The claim that nothing reads the front matter rests on the greps above.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only code blocks in the changed areas are the `Agent(...)` DO/DO NOT examples in `worktree-isolation.md`. They are illustrations, not runnable programs. Only their comment labels changed (finding 1 covers one).

### Background tasks
- None started; none running.
