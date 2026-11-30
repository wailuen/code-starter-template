# Correctness review — docs/codify-skills-review-only-ask round 1 — reviewed 2b04866179c0f289eebef46eba8237b0491e694a

Verdict: NOT_CLEAR

### Checkout
- `git rev-parse HEAD` printed `2b04866179c0f289eebef46eba8237b0491e694a` at the start and at the end.
- `git status --porcelain` printed nothing at the start or at the end. The full test suite ran in this checkout in between, so the empty result at the end shows the run left no files behind.

### Claim 1: scope of the diff. Holds.
- `git diff --stat 8e12737 2b04866` shows two files: `.claude/skills/16-validation-patterns/SKILL.md` (6 lines added, 4 removed) and `.claude/skills/17-gold-standards/SKILL.md` (4 added, 4 removed).
- The word diff shows skill 17 changes only the line issue #19 names. "has no such row," became "lists no project check for it,", and the rest is rewrapping.
- Skill 16 changes the line the issue names ("Anything not" became "A project standard with no check"). It also adds a whole new sentence: "The harness's own tools that phases run, such as `.harness/bin/check-codify-allowlist.mjs`, are not listed there." That is more than an edit to the named line, but it stays within what the issue asked for.

### Claim 2: each new sentence is true. Fails for one sentence.
- The profile's Mechanical checks section (`.harness/guides/project-profile.md:92-106`) says rules and reviewers use the table "to find the project checks that run as tools".
- The table has three rows: `node .harness/bin/check-adapters.mjs` (line 100), `node --test ".harness/tests/*.mjs"` (line 101), and a secret scan still marked `<unset>` (line 102).
- The note below the table (lines 104-106) covers the `.env` access block in `.claude/settings.json`. It does not conflict with "review only", because it is a settings rule, not a check that runs.
- `check-codify-allowlist.mjs` is run by a phase. `.harness/phases/codify.md:81-84` gives its run commands. It is not in the Mechanical checks table or the Commands table: `grep -n codify-allowlist .harness/guides/project-profile.md` found nothing. That grep can fire, because the same command found `check-adapters` at line 100.
- The skill 17 sentence is true.
- The skill 16 sentence "A project standard with no check listed there is enforced by review only" is true.
- The new skill 16 sentence about harness tools is false as a general statement. See finding 1.

### Claim 3: no contradictions. Fails for the same sentence.
- Neither changed sentence contradicts the profile's phrase "to find the project checks that run as tools".
- The new harness-tools sentence in skill 16 contradicts the bullet three lines above it in the same file. See finding 1.
- Skill 17's "**Checked by:**" lines (54, 84-85, 112, 211, 225, 234, 257) all point to profile rows or to review. None conflicts with the new wording.

### Claim 4: commit message and commands. Commands hold; the message repeats the slip.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
- `node --test ".harness/tests/*.mjs"` reported `tests 120`, `pass 120`, `fail 0`. A second run without a pipe exited 0.
- Other statements in the message check out:
  - The Local CI parity row is `<unset>` (profile line 34).
  - The repository has no CI workflows: `.github/workflows` does not exist, and `git ls-files .github` lists nothing.
  - PR #21 (`ffd98b0`) is the change that removed "anything not listed is enforced by review only" from the profile.
  - The branch changes two skill files only.
- The message says the table "lists project checks; harness tools that phases run, such as the codify allowlist checker, are not in it". Both filled rows in the table are harness tools that a phase runs. This is the same slip as finding 1.

### Findings
1. The new skill 16 sentence says harness tools that phases run are not in the table, but two of them are.
   - Category: BUG. Reason: the only content this change ships is a sentence that is false as written, which fails the purpose of issue #19. `.harness/rules/product-completion-first.md` MUST-1 says an unclear category goes to BUG.
   - Severity: LOW
   - Root-cause key: `harness-tools-overgeneralized`
   - Acceptance: issue #19, which asks that the line be made accurate.
   - Trigger: a reader takes "The harness's own tools that phases run … are not listed there" as a rule for all such tools.
   - Evidence:
     - `.harness/phases/codify.md:143-145` and `:226-227` run `node .harness/bin/check-adapters.mjs` and `node --test ".harness/tests/*.mjs"`.
     - Both are listed in the profile table (`project-profile.md:100-101`).
     - The same skill says at lines 41-44 that § Mechanical checks holds "the harness's own checks (`node .harness/bin/check-adapters.mjs`, `node --test ".harness/tests/*.mjs"`)". The new sentence at lines 47-48 says the opposite.
     - The commit message's second sentence makes the same general claim.
   - Location: `.claude/skills/16-validation-patterns/SKILL.md:47-48`. The commit message of 2b04866 has the same wording.
   - Suggested fix: change it to "Other harness tools that phases run, such as `.harness/bin/check-codify-allowlist.mjs`, are not listed there." "Some of the harness's own tools…" would also work. Fix the commit message the same way when the branch is next committed. Per `.claude/rules/git.md`, do not amend: describe the correction in the follow-up commit.

### Checked and clean
- Issue #19 text, read with `gh issue view 19`.
- The skill 17 sentence is accurate and matches the profile's "project checks" wording.
- `check-codify-allowlist.mjs` exists in `.harness/bin/` and is run by `.harness/phases/codify.md:81-84`.
- PR #21 (`ffd98b0`) changed the profile wording. `git diff 13dc34d 8e12737` shows neither skill changed between those two commits, which matches the issue's "unchanged since 13dc34d".

### Code Example Validation (documentation reviews)
- Tested: 0. The changed lines have no code blocks. The two commands named in the commit message were run (see claim 4), and both pass.
