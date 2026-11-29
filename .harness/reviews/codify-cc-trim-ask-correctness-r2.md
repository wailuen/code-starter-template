# Correctness review — docs/codify-cc-trim-ask round 2 — reviewed d3c2bfa87904ebb51264ae4bc8aa6272fba32216
Verdict: CLEAR

## Review Report — codify-cc-trim-ask, round 2, commit d3c2bfa87904ebb51264ae4bc8aa6272fba32216, lens: correctness

Scope reviewed: `git diff HEAD~2 HEAD` (base 1215898, commits 0f0af7e and d3c2bfa), one file, `.claude/rules/recommendation-quality.md`, 43 insertions and 91 deletions net. No BUG or INVEST-NOW finding. All seven round 1 notes are fixed. Every rule sentence, heading and rule number is unchanged, and each of the eight example blocks still shows its case. One small commit-message wording point remains (INCREMENTAL).

### Round 1 notes, one by one
- Note 1 (gate-stop bad example lost the "pushes toward continuing" clause): fix holds. Lines 88-90: "# DO NOT — a made-up con that pushes toward continuing" / "Recommend: stop here. Cons (honest): the write waits for next session; if you'd rather I keep" / "going, just say so." The label now names the failure, and the tail that shows the pressure is back.
- Note 2 (MUST-7 bad example lost "hide the confidence" and the reason): fix holds. Lines 187-188: "# DO NOT — hide the confidence" / "Going with `--strict-mode` (matches two siblings). Done." Same as the original at HEAD~2.
- Note 3 (MUST-7 summary lost the overturn invitation and "that"; "no naming doc" vs "the convention doc"): fix holds. Lines 185-186: "\"Named it `--strict-mode` per your instruction (low confidence that two siblings make a" / "convention; say if you want another).\"". Lines 182-183 now say "no convention doc" and "find the convention doc first", the same term both times.
- Note 4 (MUST-8 bad example lost "in scope"): fix holds. Line 213 label "# DO NOT — persist it because it is cheap and in scope"; line 214 "(just a local commit, in scope). Done." This matches the rule's "cheap, local and in scope" in the prose above the block.
- Note 5 (text on "# " continuation lines read as labels; "(no cons)" inside the example): fix holds. At HEAD, no line inside a block starts with "#" unless it is a "# DO — " or "# DO NOT — " label (awk check below; on HEAD~1 the same check prints lines 104, 118, 200 and 201, so it can fire). Line 73 label is "# DO NOT — pros only, cons left out", and "(no cons)" is gone from the example text.
- Note 6 (MUST-5 Why quotes "or, alternatively"): fix holds. Line 125: "Recommend: revert PR #52. Or, alternatively, we could (a) patch forward, (b) start clean,". The Why line below still quotes "or, alternatively, the menu", and it now matches.
- Note 7 (commit figures mixed two baselines): fix holds in substance. The second commit's body gives 300 lines and 14,508 bytes as the start, which matches HEAD~2, and says "largest always-on rule by lines; security.md is larger in bytes", which is true (counts below). The first commit's wrong "305" stays in history, which is correct under `.claude/rules/git.md` § Discipline (follow-up commit, no amend). One wording point is left; see finding 1.

### Findings
1. The "correction" sentence gives the branch's end state, not the first commit's own numbers
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: commit-message-accuracy
   - Acceptance: NEW
   - Trigger: someone reads commit d3c2bfa's body to learn what commit 0f0af7e did, or copies the numbers into the PR description.
   - Evidence: d3c2bfa body: "Correction to the previous commit's numbers: against its parent the file goes from 300 to 252 lines and 14,508 to 13,026 bytes." Measured with `git show <rev>:.claude/rules/recommendation-quality.md | wc -lc`: HEAD~2 "300 14508", HEAD~1 "240 12611", HEAD "252 13026", main "305 14545". So the previous commit's corrected figures are 300 to 240 lines and 14,508 to 12,611 bytes; 252 and 13,026 are the file after both commits. Every number in the sentence is a real measurement, but "correction to the previous commit's numbers" next to "300 to 252" can be read as "the first commit went to 252".
   - Location: commit d3c2bfa message body, second paragraph.
   - Suggested fix: in the PR description, write it out: "First commit: 300 to 240 lines, 14,508 to 12,611 bytes (its message said 305, which is main's count before 1215898). After both commits: 252 lines, 13,026 bytes." Do not amend the commit.

### Checked and clean
- Worktree guard ran as given and printed OK. HEAD is d3c2bfa87904ebb51264ae4bc8aa6272fba32216. `git status --porcelain` was empty at the start and at the end, so nothing was written in the worktree. `git diff HEAD~2 HEAD --name-only` lists only `.claude/rules/recommendation-quality.md`.
- Nothing outside the code blocks changed. I removed fenced blocks from the HEAD~2 and HEAD versions with an awk filter (each fence replaced by a "FENCE" marker so a moved block would show) and diffed them: empty output, "PROSE IDENTICAL". Control: changing one prose word (`Staying "neutral"` to `Staying neutral`) made the same diff report a difference. This covers every heading, MUST number, Why line, MUST NOT item and Enforcement text.
- Fences balance: 16 lines starting with three backticks at HEAD~2 and at HEAD, 8 blocks, all opening with "```markdown". The first commit's "eight DO / DO NOT example blocks" is right.
- Layout is consistent: each of the 17 labels (8 blocks, MUST-7 has three) is "# DO — " or "# DO NOT — " on its own line with the example text below it; no blank lines inside any block; no line inside a block starts with "#" except a label. This matches the second commit's "Each example now has one label line and its text below it." `git diff --check HEAD~2 HEAD` exit 0 (no trailing whitespace). Longest example line is 95 characters (lines 70 and 214); the file's longest line is still prose line 170 at 129, unchanged.
- Block-by-block against HEAD~2, each case is still shown:
  - MUST-1 (lines 32-36): a pick with its reason and trade-off vs a bare menu with no pick. "Trade-off: ~150 changed lines vs ~30, once." is terser than the old "one-time churn against ongoing bug-class prevention", but "keeps the bug class alive" still carries the ongoing side.
  - MUST-2 (51-56): one-time cost, ongoing effect, reversibility vs a bare recommendation. The old "document upload limit from a hard reject" became "queue a failed upload for retry instead of rejecting it", which reads more clearly.
  - MUST-3 (68-74): pick with pros and a real con vs pros only.
  - MUST-3 gate-stop (86-90): plain stop vs an invented con that pushes toward continuing.
  - MUST-4 (105-110): term translated where it appears vs untranslated jargon.
  - MUST-5 (122-126): recommendation then yes/no vs recommendation then the menu again.
  - MUST-7 (180-188): escalate with stated confidence and what would raise it; proceed and put the confidence in the summary; and the hidden-confidence bad case.
  - MUST-8 (209-214): names the boundary, offers the lower-exposure form, asks vs a silent write excused as cheap and in scope.
- Commit numbers: the net diffstat 43+/91- gives 300 to 252; the second commit's 28+/16- gives 240 to 252 (240 + 28 - 16 = 252). Rule files at HEAD without `paths:` front matter (these load every session): recommendation-quality.md 252 lines / 13,026 bytes, zero-tolerance.md 196 / 10,210, security.md 190 / 15,406, and smaller ones. So "largest always-on rule by lines; security.md is larger in bytes" is true. The front-matter check reports `paths:` on worktree-isolation.md and value-prioritization.md (both have it, read with `head`), so it can tell the two kinds apart.
- No other file quotes the removed example wording. `git grep -lF` outside this file for "naming-convention doc", "genericized", "Genericize", "not glossed", "cons elided", "emission pipeline", "document upload limit", "failure surface", "fabricated con", "manufactured con", "jargon-heavy", "sensitivity-elevating", "tenant-scoped table", "driver layer", "resume in a fresh": one hit only, `.harness/roles/security-reviewer.md:59`, which is that role's own text about tenant tables. Control: the same grep on this file finds "strict-mode" in 4 lines.
- Citations by rule number still resolve, since the numbers did not change: `.claude/commands/autonomize.md:13` (MUST-7), `.claude/commands/sweep.md:181` (MUST-1/2/3), `.claude/rules/evidence-first-claims.md:64` (MUST-3), `.claude/rules/security.md:91` (MUST-8), `.claude/rules/time-pressure-discipline.md:90,132`, `.claude/rules/value-prioritization.md:281`, `.harness/rules/autonomous-execution.md:178`, `.harness/backlog/harness-04-ask-fewer-obvious-questions.md:14`.
- There is no mirrored copy of this rule (`git ls-files | grep -i recommendation-quality` lists only this file), and no script in `.harness/bin`, `.harness/lib` or `.claude/hooks` names it (`git grep -ln` exit 1).
- Already there before this branch, not raised on this diff: MUST-2's example never names blast radius; the MUST-7 escalate question is an A/B choice, not a yes/no; "RLS" in the MUST-3 and MUST-4 bad examples is never spelled out in that block.
- No secrets in the diff.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The eight blocks are sample agent messages, so there is nothing to run.
