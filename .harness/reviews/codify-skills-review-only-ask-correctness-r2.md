# Correctness review — docs/codify-skills-review-only-ask round 2 — reviewed 952ae2e3b5c72c1e5b7270a524eab09354571bbf

Verdict: CLEAR

### Checkout
- At the start and at the end, `git rev-parse HEAD` printed `952ae2e3b5c72c1e5b7270a524eab09354571bbf` and `git status --porcelain` printed nothing.
- The full self-test suite ran in this checkout between those two checks. The empty status at the end shows the run left no files behind.

### Claim 1: scope of the diff. Holds.
- `git diff --stat 8e12737 952ae2e` shows two files: `.claude/skills/16-validation-patterns/SKILL.md` (6 lines added, 4 removed) and `.claude/skills/17-gold-standards/SKILL.md` (4 added, 4 removed).
- Skill 17, word diff: "has no such row," became "lists no project check for it,". That is the line issue #19 names. The rest is rewrapping.
- Skill 16, word diff: "Anything not" became "A project standard with no check". That is the line the issue names. The only other change is the added sentence "Other harness tools that phases run, such as `.harness/bin/check-codify-allowlist.mjs`, are not listed there."
- Round 1 to round 2 (`git diff --word-diff 2b04866 952ae2e`) changes only "The harness's own" to "Other harness".

### Claim 2: each changed sentence is true. Holds.
- The profile's Mechanical checks section (`.harness/guides/project-profile.md:94-96`) says the table is used "to find the project checks that run as tools".
- `grep -n '\.harness/bin\|harness/tests'` on the profile matches only line 100 (`check-adapters.mjs`) and line 101 (`node --test ".harness/tests/*.mjs"`). The grep can fire, so its silence elsewhere means something.
- `grep -n codify-allowlist` on the profile found nothing (exit 1). So the allowlist checker is in neither the Commands table nor the Mechanical checks table.
- `.harness/phases/codify.md:81-84` runs `check-codify-allowlist.mjs`, and the file exists in `.harness/bin/`.
- `.harness/bin/` holds seven tools. Apart from `check-adapters.mjs`, none appears in the profile. So "Other harness tools that phases run … are not listed there" is true for every one of them.
- "A project standard with no check listed there is enforced by review only" (skill 16) and "if the profile lists no project check for it" (skill 17) both match the profile's "project checks" wording.

### Claim 3: no contradictions. Holds.
- Skill 16 lines 41-44 say § Mechanical checks holds "the harness's own checks (`node .harness/bin/check-adapters.mjs`, `node --test ".harness/tests/*.mjs"`)". The new sentence says "Other harness tools … are not listed there", which agrees with that and only adds to it. The round 1 contradiction is gone.
- `grep -n 'review only\|review-only'` across both skills and the profile returns only the two changed lines. No other line in these files makes a conflicting "review only" claim.

### Claim 4: commit messages and commands. Holds.
- Read together, the two messages describe only what the diff does:
  - Commit 952ae2e explains the "other" wording.
  - It also corrects 2b04866's claim that harness tools phases run are not in the table to "only some are not". That correction is true: lines 100-101 list two such tools.
  - All of 2b04866's other statements were confirmed in round 1 and are unchanged.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
- `node --test ".harness/tests/*.mjs"` exited 0 and reported `tests 120`, `pass 120`, `fail 0`. That matches what both messages state.

### Claim 5: round 1 finding `harness-tools-overgeneralized` is fixed. Holds.
- The sentence at `.claude/skills/16-validation-patterns/SKILL.md:47-48` now reads "Other harness tools that phases run, such as `.harness/bin/check-codify-allowlist.mjs`, are not listed there."
- That is round 1's suggested fix, word for word.
- The commit message slip was fixed with a follow-up commit, not an amend, as `.claude/rules/git.md` asks.

### Findings
None

### Checked and clean
- Issue #19 text (`gh issue view 19`) against both changed lines.
- Round 1 report at `/Users/wailuen/Development/.code-starter-template-wt/skills-ro-review/.harness/reviews/codify-skills-review-only-ask-correctness-r1.md`.
- `.harness/guides/project-profile.md:92-106`, `.harness/phases/codify.md` (lines 81-84, 144, 226-227), and the list of files in `.harness/bin/`.

### Code Example Validation (documentation reviews)
- Tested: 0. The changed lines have no code blocks. Both commands the commit messages name were run (see claim 4), and both pass.
