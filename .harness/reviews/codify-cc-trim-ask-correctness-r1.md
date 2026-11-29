# Correctness review — docs/codify-cc-trim-ask round 1 — reviewed 0f0af7e9dcf4e7153ce5c9a39cbcc878ebf5a8a0
Verdict: CLEAR

## Review Report — codify-cc-trim-ask, round 1, commit 0f0af7e9dcf4e7153ce5c9a39cbcc878ebf5a8a0, lens: correctness

Scope reviewed: `git diff HEAD~1 HEAD` only (parent 1215898b2a303d336dcb4e19d6e0b411280544a2), one file, `.claude/rules/recommendation-quality.md`, 34 insertions and 94 deletions. No BUG or INVEST-NOW finding: every rule sentence, heading and rule number is unchanged, and each of the eight example blocks still shows the same case (good and bad) it showed before. The findings below are small losses of illustration and one commit-message figure, all INCREMENTAL.

### Findings
1. Gate-stop bad example no longer shows the "pressures toward continuing" half of its Why
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: example-lost-illustrated-point
   - Acceptance: NEW
   - Trigger: a reader learns the gate-stop rule from the example.
   - Evidence: old DO NOT was "Recommend: stop here. Cons of stopping here (honest): the write doesn't land until next session; if you'd rather I keep going, just say so." New `.claude/rules/recommendation-quality.md:85` is "# DO NOT — Recommend: stop here. Cons (honest): the write waits for next session." The Why at lines 88-89 still says the invented con "misframes the hand-back as a compromise and pressures toward continuing"; the dropped clause "if you'd rather I keep going, just say so" was the only text showing that pressure. The labels "no fabricated con" / "manufactured con dressing the correct gate-stop as a trade-off" are also gone, so the example relies on line 78 to say what is wrong.
   - Location: MUST-3, gate-stop block.
   - Suggested fix: add back the short tail, e.g. "...the write waits for next session; say if I should keep going."

2. MUST-7 bad example no longer isolates "confidence hidden" and lost its label
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: example-lost-illustrated-point
   - Acceptance: NEW
   - Trigger: a reader compares the MUST-7 bad example with the MUST NOT "Present a low-confidence pick as if it were verified."
   - Evidence: old was "# DO NOT — hide the confidence" then "Going with `--strict-mode` (matches two siblings). Done." New line 178 is "# DO NOT — Going with `--strict-mode`. Done." Without "(matches two siblings)" the example is a bare pick with no reason, which also fails MUST-1's rationale, so it no longer shows the specific failure (a reason that sounds verified, with confidence left out). The label naming the failure is gone too.
   - Location: MUST-7 block, line 178.
   - Suggested fix: "# DO NOT — hide the confidence: Going with `--strict-mode` (matches two siblings). Done."

3. MUST-7 second good example dropped the overturn invitation; clipped grammar
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: example-lost-illustrated-point
   - Acceptance: NEW
   - Trigger: a reader copies the summary shape.
   - Evidence: old summary ended "(low confidence that two siblings make a convention; say if you want another)." New line 177: "\"Named it `--strict-mode` per your instruction (low confidence two siblings make a convention).\"" Line 169 says the summary is there "so the user can overturn it"; the pick and its confidence are still shown (which is what the rule requires), but the invitation to overturn and the word "that" are gone. Line 174 also now says "no naming doc" while line 175 says "the convention doc" (old: "naming-convention doc").
   - Location: MUST-7 block, lines 174-177.
   - Suggested fix: "(low confidence that two siblings make a convention; say if you want another name)"; use "convention doc" in both places.

4. MUST-8 bad example dropped the "in scope" excuse
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: example-lost-illustrated-point
   - Acceptance: NEW
   - Trigger: a reader checks the example against the rule's "even when the write is cheap, local and in scope".
   - Evidence: old DO NOT: "(pasted a colleague's real local file paths — just a local commit, in scope for onboarding). Done." with label "auto-persist the escalation because it is cheap + in-scope". New line 202: "# DO NOT — Wrote a colleague's real local paths into the shared doc (just a local commit). Done." Lines 190-191 still say "cheap, local and in scope". "Cheap/local" is still shown; "in scope" is not. The good example (lines 199-201) still names the boundary, offers the lower-exposure form and asks, so the rule's three asks are intact.
   - Location: MUST-8 block, line 202.
   - Suggested fix: "(just a local commit, and in scope). Done."

5. Mixed block layout: continuation lines start with "#" and read as new labels
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: example-block-layout
   - Acceptance: NEW
   - Trigger: a reader skims the blocks.
   - Evidence: some blocks keep "label line, then body" (lines 32-36, 51-54, 67-71, 172-177); others put the example on the label line and wrap with "# " continuations: line 104 "# wrapper so the pooled role can't bypass the isolation boundary.", line 118 "# hybrid. Which way?", lines 200-201 "# real `.env.local` paths, ..." and "# Generic, or the real paths?". The last one is the question the agent asks, but it looks like a third label. Line 72 puts an editor's note "(no cons)" inside the example text. Fences are balanced (16 before, 16 after), so this is readability only.
   - Location: MUST-4, MUST-5 and MUST-8 blocks; MUST-3 line 72.
   - Suggested fix: for any example longer than one line, use the label-then-body shape the other blocks use; keep "(no cons)" in the label ("# DO NOT — pros only, no cons").

6. MUST-5 Why quotes wording the example no longer has
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: why-quote-anchor-lost
   - Acceptance: NEW
   - Trigger: a reader matches the quote to the example.
   - Evidence: line 121: "A recommendation that ends in \"or, alternatively, the menu\" cancels itself out." Old example had "Or, alternatively, we could (a) ..."; new line 117 has "Or we could (a) patch forward, ...".
   - Location: MUST-5 block, line 117.
   - Suggested fix: keep "Or, alternatively, we could" in the example (two extra words).

7. Commit message figures mix two baselines
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: commit-message-accuracy
   - Acceptance: NEW
   - Trigger: someone reads the commit body as describing this commit.
   - Evidence: body says "largest always-on rule file (305 lines)" and "305 to 240 lines, 14,508 to 12,611 bytes." `git show HEAD~1:.claude/rules/recommendation-quality.md | wc -lc` prints "300 14508"; the diffstat (34+, 94-) gives 300 to 240. `git show main:... | wc -lc` prints "305 14545": the 305 is main's count before the parent commit removed 5 lines of front matter, while 14,508 is the parent's byte count. "Largest" holds by line count among always-on rules (worktree-isolation.md, 436 lines, has `paths:` front matter) but not by bytes: `.claude/rules/security.md` at HEAD~1 is 15,406 bytes (190 lines) and has no front matter.
   - Location: commit 0f0af7e message body.
   - Suggested fix: in the PR description, state "300 to 240 lines (305 on main), 14,508 to 12,611 bytes" and "largest by line count". Whether to reword the commit itself is the author's call under `.claude/rules/git.md` § Discipline.

### Checked and clean
- Worktree guard ran as given and printed OK; HEAD is 0f0af7e9dcf4e7153ce5c9a39cbcc878ebf5a8a0, tree clean, only `.claude/rules/recommendation-quality.md` changed (`git diff HEAD~1 HEAD --name-only`).
- Nothing outside the code blocks changed: I stripped fenced blocks from the old and new file with an awk filter and diffed them; output was empty ("PROSE IDENTICAL"). Control: changing one prose word (`Staying "neutral"` to `Staying neutral`) made the same diff report a difference, so the filter can see prose changes. This covers every heading, MUST number, Why line, MUST NOT and Enforcement text.
- Fences balanced: 16 lines starting with three backticks before and after; all blocks still open with "```markdown".
- Block-by-block, each case is kept: MUST-1 pick with reason and trade-off vs bare menu (lines 32-36); MUST-2 implications incl. one-time cost, ongoing effect, reversibility vs bare recommendation (51-55); MUST-3 symmetric pros and cons vs pros only (67-72); MUST-3 gate-stop plain stop vs invented con (84-85, finding 1); MUST-4 term translated vs jargon (100-104; "tenant" became "customer", plainer); MUST-5 recommendation plus yes/no vs re-offered menu (116-118); MUST-7 both good cases, escalate (172-175) and proceed-then-summarize with the user's words now in the label (176-177), plus the bad case (178, finding 2); MUST-8 names the boundary, offers the generic form, asks (199-201) vs silent write (202, finding 4).
- No other file cites the removed example lines. `git grep -F` for "document upload limit", "emission pipeline", "LOC churn", "pooled role", "strict-mode", "move auth to a service module", "hard reject", "gitignored config", "genericized template", "manufactured con", "fabricated con", "hide the confidence", "in scope for onboarding", "Cons (real, not glossed)", "or, alternatively", "isolation boundary", "queued retry", "say if you want another", "keep going, just say so", "PR #52", "Row-Level Security", outside this file: no hits except two unrelated ones, `.claude/rules/value-prioritization.md:58` ("cheap (~150 LOC)", that rule's own example) and `.claude/skills/17-gold-standards/SKILL.md:222` ("a tenant discriminator column", a different topic). Control: the same grep on this file finds "strict-mode" 4 times.
- Citations by rule number still resolve: `.claude/rules/evidence-first-claims.md:64` (MUST-3) and `.claude/rules/time-pressure-discipline.md:90,132` (MUST-1 to MUST-3); numbers unchanged per the prose diff.
- No script reads this file: `git grep -l 'claude/rules' -- .harness/bin .harness/lib .claude/hooks` lists three checkers; none names recommendation-quality (`git grep -ln 'recommendation-quality' -- .harness/bin .harness/lib .claude/hooks` is empty). check-codify-allowlist.mjs mentions only security.md.
- Pre-existing, not introduced here (same text before and after): MUST-2's example never names blast radius; the MUST-7 escalate question "Ratify `--strict-mode`, or find the convention doc first?" is an A/B pick, not a yes/no; "RLS" is never spelled out as "Row-Level Security (RLS)"; "worker" and "timeout fallback" are untranslated. Not raised as findings on this diff.
- No secrets in the diff.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The eight blocks are prose examples of agent messages, with nothing to run.
