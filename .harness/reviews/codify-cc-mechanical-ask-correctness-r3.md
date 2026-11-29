# Correctness review — docs/codify-cc-mechanical-ask round 3 — reviewed f48151624275d048db8efbc44968edd2f6dc822e
Verdict: CLEAR

## Review Report — codify-cc-mechanical-ask, round 3, commit f48151624275d048db8efbc44968edd2f6dc822e, lens: correctness

No BUG and no INVEST-NOW finding. Four INCREMENTAL findings follow. None changes how any rule loads or what any rule requires. Two of them come from a Claude Code docs passage that earlier rounds did not quote.

### Round 2 notes: does each fix hold?

1. `isolation-option-wording` (two "flag" leftovers): holds. `.claude/commands/worktree.md:35` now says "because nothing sets its cwd when the `isolation` option is not used". `.claude/rules/worktree-isolation.md:37` now says "# DO — pre-made SIBLING, no `isolation` option, STEP-0 assertion MANDATED in the prompt". `git grep -niE 'retir|isolation flag|the flag|flags? (that|which) place|both flags' -- .` (whole tree, no output limit) returns 7 hits, all unrelated: `ws.md:134`, `recommendation-quality.md:225-226` (CLI flag example), `probe-driven-verification.md:243` (retire regex assertions), `redteam-stall.cjs:61` and `redteam-stall-debug.md:119,151` (the `"debug": true` flag), `README.md:53` (retiring the product). One more site of the same class remains under another word (finding 3).
2. `unread-skill-front-matter` (`tags:` and `paths:` on two skill sub-files): partly holds. Both blocks are gone from `.claude/skills/12-testing-strategies/impossibility-surface.md` and `oidc-offline-crypto-test-vectors.md`; each now has a well-formed block with only `name:` and `description:`. Round 2's suggested fix also named those two keys; they remain (finding 4).
3. Open check from round 2 (the `<repo>/.claude/worktrees/agent-<id>` path): holds. `worktree-isolation.md:22` now says "both place the worktree under `<repo>/.claude/worktrees/`" and `:45` says "lands under <repo>/.claude/worktrees/". `git grep -n 'agent-<id>'` finds nothing at HEAD. The docs support "under `.claude/worktrees/`" as the default only (finding 2).

### Findings
1. The edited MUST NOT reason still cites a "double-load cost" for the `isolation` option, and the Claude Code docs say that subagent does not load the worktree's rules
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: subagent-worktree-load-claim
   - Acceptance: NEW
   - Trigger: a reader who weighs why the harness avoids `isolation: "worktree"`
   - Evidence:
     - `.claude/rules/worktree-isolation.md:414` (edited on this branch, "Both flags place" became "Both place"): "**Why:** Both place the worktree under the repo's own `.claude/` (Rule 7's double-load cost)." The intro at `:14`, rewritten by 1215898, gives the placement as the reason the harness does not use the option, and the 1215898 body says the same: "the harness only chooses not to use it, because it places the worktree under the repo's own .claude/".
     - code.claude.com/docs/en/worktrees, section "Isolate subagents with worktrees", read in full through a fetch agent and quoted verbatim: "A subagent in its own worktree takes the instruction files it starts with from your main conversation, not from its worktree. When that worktree is in the default location under `.claude/worktrees/`, the subagent also doesn't load the `CLAUDE.md` file or `.claude/rules/` directory at the worktree's root as it reads files there, even if those differ on the worktree's branch."
     - So, by the docs, an `isolation: "worktree"` subagent in the default place gets each rule once. Rule 7's double load was measured for a SESSION rooted at a nested worktree (`worktree.md:15-17`: "a session rooted at a NESTED worktree was measured (Claude Code 2.1.x, untracked-sentinel probe)"). I did not re-run that probe, so this is a conflict between the docs and the harness's claim, not a measurement of mine.
     - The rule itself still stands. Rule 7's grounds (b) clutter and (c) glob range (`:230`) apply to any nested checkout, and `:414`'s second sentence (the cwd guarantee) is unaffected.
   - Location: `.claude/rules/worktree-isolation.md` MUST NOT list, the `isolation` / `EnterWorktree({name})` bullet's **Why**.
   - Suggested fix: change the parenthetical to name the grounds that hold for a subagent, for example "(Rule 7 grounds (b) and (c): clutter, and a checkout inside the repo's `.claude/**` glob range; for a session root, also the double load)". The matching untouched sentences in Rule 7 and `/worktree` are listed under "outside this change".

2. The new placement wording states the folder flatly, and the docs say a hook can move it
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: worktree-default-location
   - Acceptance: NEW
   - Trigger: a project that adds a `WorktreeCreate` hook, or a reader who checks the claim against the docs
   - Evidence:
     - Lines edited on this branch: `.claude/rules/worktree-isolation.md:14` "which is still supported but places the worktree under the repo's own `.claude/`"; `:22` "both place the worktree under `<repo>/.claude/worktrees/`"; `:45` "lands under <repo>/.claude/worktrees/"; `.claude/commands/worktree.md:27` "both of which place the worktree under `.claude/worktrees/`".
     - code.claude.com/docs/en/worktrees, through a fetch agent, verbatim: "Configure a `WorktreeCreate` hook to replace the default `git worktree` logic entirely, including placing worktrees somewhere other than `.claude/worktrees/`." The same page refers to "the default location under `.claude/worktrees/`".
     - The docs pages I had read do not state where `EnterWorktree({name})` creates its worktree. The worktrees page names only the path form ("by calling `EnterWorktree` with the target path"). So "`EnterWorktree({name})` places it under `.claude/worktrees/`" rests on the harness's own observation, not on a docs line.
     - This repository has no such hook: `git grep -n 'WorktreeCreate'` finds nothing, and there is no `.claude/settings*.json`. So every claim is true for this repository today.
   - Location: the four lines above.
   - Suggested fix: add "by default" once in each sentence, for example `:22` "both place the worktree under `<repo>/.claude/worktrees/` by default". The commit 3 body's "which holds either way" is then also true when a hook is set.

3. "the harness default `worktree-agent-<hash>`" now reads as this repository's default
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: isolation-option-wording
   - Acceptance: NEW
   - Trigger: a reader of Rule 6
   - Evidence:
     - `.claude/rules/worktree-isolation.md:187`: "not the harness default `worktree-agent-<hash>`"; `:203`: "when half the branches use harness defaults". Before this branch, the file used "harness" for Claude Code's option (origin/main intro: "the harness flag `isolation: \"worktree\"` is retired"). The branch now uses "this harness" for the repository's own delivery harness and "Claude Code's" for the option (`:14`, `:22`, `:436`). That leaves these two lines crediting Claude Code's branch name to this harness. It is the same slip round 1 finding 1 fixed at `:22` ("any harness isolation flag").
     - `:199`, edited on this branch: "# DO NOT — omit -b (or pass the `isolation` option) and inherit a worktree-agent-<hash> default". The docs give no branch name for subagent worktrees (worktrees page, through a fetch agent: no branch name is stated for them; `--worktree <name>` sessions get "a new branch named `worktree-<name>`"). Old text, not changed by this branch: for the `-b` half, `git worktree add <path>` with no branch names the new branch after the path's last folder, not `worktree-agent-<hash>` (git-worktree manual, "named after $(basename <path>)"; my reading, not run here).
   - Location: `.claude/rules/worktree-isolation.md` Rule 6, first paragraph, the DO NOT comment and the **Why**.
   - Suggested fix: `:187` "not a tool-chosen default such as Claude Code's `worktree-agent-<hash>`"; `:203` "when half the branches use tool-chosen defaults"; `:199` "omit -b (git names the branch after the folder) or pass the `isolation` option (Claude Code picks the name)". Drop the exact `worktree-agent-<hash>` form unless it is confirmed, as commit 3 did for `agent-<id>`.

4. The two skill sub-files keep `name:` and `description:`, which the commit's own reasoning says are unread
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: unread-skill-front-matter
   - Acceptance: NEW
   - Trigger: none at runtime
   - Evidence:
     - Commit f481516 body: "two skill sub-files kept `tags:` and `paths:` headers that Claude Code reads only on a SKILL.md." By that reasoning the `name:` and `description:` left at `impossibility-surface.md:2-3` and `oidc-offline-crypto-test-vectors.md:2-3` are unread too. The same goes for `.claude/skills/10-deployment-git/application-deployment.md:2` ("description: ..."), which this branch did not touch. `git grep -nE '^(name|description|tags|paths):' -- '.claude/skills/**' ':!**/SKILL.md'` returns exactly these five lines.
     - code.claude.com/docs/en/skills, through a fetch agent, verbatim: "Configure a skill with YAML frontmatter between `---` markers at the top of `SKILL.md`". On supporting files the page says only "Reference supporting files from `SKILL.md` so Claude knows what each file contains and when to load it." That page was read only partly verbatim (about 80,000 of 121,000 characters), and the fetch reported "not stated on this page" for whether a supporting file's front matter is read. So "reads only on a SKILL.md" is an inference from the docs, as round 2 said. The commit states it as fact.
     - No harness script reads these keys. `check-adapters.mjs:37-38,64` writes `name`/`description` only into generated command and `SKILL.md` files.
     - Harmless: the two keys act as a readable header, and `12-testing-strategies/SKILL.md:12-20` already links and describes both files.
   - Location: the three skill sub-files above; commit f481516 message.
   - Suggested fix: either drop the remaining `name:`/`description:` blocks (or turn each into a first prose line), or say in the PR that they stay on purpose as a human-readable header. Do not amend the commit (`.claude/rules/git.md` § Discipline); if the wording matters, say "the docs describe front matter only for SKILL.md" in the PR.

### Outside this change
- `.claude/rules/worktree-isolation.md:211` ("A path-scoped rule also loads into a dispatched subagent when it reads a matching file, so a subagent working in a nested worktree can receive the same rule twice, just as a session can") and `.claude/commands/worktree.md:21-22` ("A dispatched subagent working in a nested worktree also receives path-scoped rules, so it can get the same rule twice too"). Neither line was changed by this branch (both are context lines in `git diff origin/main...HEAD`). For an `isolation: "worktree"` subagent the docs passage in finding 1 contradicts them. For a subagent sent into a hand-made nested worktree, the docs I read say nothing. This is worth a follow-up probe or a "by our probe" hedge like the one this branch added at `:209`.
- `.claude/commands/worktree.md:77`: "subsequent `{path}` switches are restricted to `.claude/worktrees/`". The worktrees docs, verbatim through a fetch agent: "When Claude enters a path outside the repository's `.claude/worktrees/` directory, Claude Code asks for your approval first." That is an approval prompt, not a restriction. Not changed by this branch.
- Round 1 note 4's optional caveat (`docs/tutorial.md:49`, "both replace Claude Code's built-in commands"; the docs limit the `/doctor` replacement to a local terminal session) was not taken up. Already noted in round 2; not raised again.

### Checked and clean
- Worktree checks passed as written. HEAD = f48151624275d048db8efbc44968edd2f6dc822e, three commits on origin/main (1215898, 7e06680, f481516). I read all three messages in full. `git status --porcelain --ignored` was empty after every command, including the test run. I wrote nothing in the worktree.
- Only front-matter keys were removed from rules and skills. `git diff origin/main...HEAD -- .claude/rules .harness/rules .claude/skills ':!.claude/rules/worktree-isolation.md'`, filtered to drop removed `priority|scope|cli_delivery|name|description|tags` lines, `---` fences, `paths:` and `  - "..."` lines, left only 14 removed blank lines. Every hunk in `.claude/rules` (worktree-isolation.md aside) starts at line 1 (`grep '^@@' | grep -v '^@@ -1,'` printed nothing).
- No rule's loading scope changed. For each of the 22 `.claude/rules/*.md`, the `paths:` block on origin/main and at HEAD hash the same (md5 of the extracted lines); nothing printed. Control: the same comparison on `.harness/rules/e2e-god-mode.md`, whose block this branch removed, printed "PATHS CHANGED (control)", so the check can fire. The four removed `.harness/rules` lists match their pointers' lists, apart from `tests/**/*.spec.*`, which was already only in `.claude/rules/e2e-god-mode.md:10`. The two removed skill sub-file `paths:` lists did not scope anything: the parent `12-testing-strategies/SKILL.md` has no `paths`.
- Front matter shape. An awk check over all 28 rule files (22 `.claude/rules`, 6 `.harness/rules`): each file's first line is `---` or a `# ` heading, and each block holds only `paths:` and `  - "<glob>"` lines, closed by `---`. No violation. Control: a scratchpad file with a planted `foo: 1` was flagged at line 4. The check also reported "no blank after fm" for `.claude/rules/{completion-criterion,e2e-god-mode,product-completion-first,redteam-stall-debug}.md`. Those four pointers were not changed by this branch (no diff), and a heading straight after `---` is valid. No tracked `.md` file has an empty `---`/`---` block. The two edited skill sub-files each have one closed block with `name` and `description` only.
- No leftover mentions of the removed keys. `git grep -nE '^(priority|scope|cli_delivery|tags):' -- .` at HEAD hits only `.claude/commands/journal.md:50` and `.claude/rules/journal.md:26` (`tags:` in the journal-entry template, a different format that the harness does read). Control: the same grep on origin/main hits `.claude/rules/communication.md` and others. `git grep -nE 'priority: ?[0-9]|priority: (HIGH|LOW|MEDIUM)|scope: (baseline|path-scoped)|cli_delivery|skill.channel'` finds nothing. A broad sweep, `git grep -niE 'baseline|unconditional|always.loaded|ancestor-load|path-scoped|load order'`, read hit by hit: the only loading statements are `worktree.md:10,16,22,94` and `worktree-isolation.md:209,211,224,228,230`. All but 211 and `worktree.md:22` (outside this change) are consistent with the docs. The rest are unrelated (deploy "monitoring baseline", test baselines).
- Claims checked against the docs, through fetch agents with verbatim quotes. Coverage: worktrees, read in full; sub-agents, about 40,000 of 114,000 characters verbatim; skills, about 80,000 of 121,000; memory, about 40,000 of 55,000. I cite only verbatim quotes. Memory: "`paths` is the only field Claude Code reads from a rule; any other field is ignored without an error." and "Rules without `paths` frontmatter are loaded at launch with the same priority as `.claude/CLAUDE.md`." These match 1215898's body and `worktree.md:18`. Memory: "Claude Code loads `CLAUDE.md` and `CLAUDE.local.md` from your current working directory and every directory above it." This supports the hedge added at `worktree.md:17-20` and `worktree-isolation.md:209`. The page does not say whether `.claude/rules/` in parent folders loads, and the new text claims nothing about it. Sub-agents frontmatter table: "`isolation` | No | Set to `worktree` to run the subagent in a temporary git worktree". This supports "still supported" (`:14`). Worktrees: a clean subagent worktree "Claude Code can remove ... right away", and the others wait for a periodic sweep. This supports "auto-cleaning" (`:273`).
- `/worktree` and Rule 1/7 agree. `worktree.md:26-28` (option for agent waves, `EnterWorktree({name})` for a session, citing Rules 1 and 7) matches `worktree-isolation.md:22` (Rule 1 forbids both for agents) and `:207` (Rule 7 forbids `EnterWorktree({name})` for session work). The probe wording at `worktree.md:17-20` matches `:209`. The `:94` and `:95` bullets match Rule 7. The subagent sentences at `worktree.md:21-22` and `:211` agree with each other; both are listed under "outside this change". `git grep -n 'EnterWorktree\|\.claude/worktrees'` outside these two files finds only `.gitignore:54`.
- `.harness/phases/codify.md:179-182` (changed in 7e06680) now says the pointer's `paths:` "is what decides when Claude Code loads it". That matches the memory docs and `.harness/adapters/claude.md:9`.
- `node .harness/bin/check-adapters.mjs`: "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." Exit 0. It renders from `.harness/manifest.json` and does not read rule or skill front matter, so it shows only that the adapters did not regress.
- `node --test ".harness/tests/*.mjs"`: tests 120, pass 120, fail 0. No test reads rule or skill front matter, so this shows only that nothing regressed.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only code blocks in the changed areas are the `Agent(...)` DO/DO NOT illustrations in `worktree-isolation.md`. Their code lines are unchanged and are not runnable programs; only comment labels changed (finding 3 covers `:199`).

### Background tasks
- None started; none running.
