# Correctness review — docs/codify-adoption-update-ask round 1 — reviewed 9a635c478d97eb2bfedbf23102a44283da49e4e6

Verdict: NOT_CLEAR

## Review Report — codify-adoption-update-ask, round 1, commit 9a635c478d97eb2bfedbf23102a44283da49e4e6, lens: correctness

### Setup
- The review checkout's HEAD was `9a635c478d97eb2bfedbf23102a44283da49e4e6`, first and last. `git status --porcelain` printed 0 lines at the start and at the end. I edited nothing in that checkout.
- Every mutation and test run happened in my own copies:
  - a clone at `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/adopt-r1-correctness/clone`
  - test setups under `.../scratchpad/adopt-r1-correctness/arms/`, built with `git archive 9a635c4 .claude .harness`
- No parent folder of the arms holds a `.claude` folder or a `CLAUDE.md`.
- Each arm has `.env`, `.env.example` and `private/secret.txt`. Each file holds one dummy `MARK=` line.
- **Version mismatch.** `claude --version` printed `2.1.333 (Claude Code)`, and every walk's start-up line says `version=2.1.333`. The task and the commit message say 2.1.332. The results below reproduce on 2.1.333. That they hold on 2.1.332 is my inference.
- **Walks.** I used 12 of 12. Every walk exited 0, ended `result=success`, and made exactly one tool call, on the intended path. I judged each walk only by the tool call paired with its result.
- **Stderr.** Three walks in the `own` arm each wrote 400 bytes: "Ignoring 1 permissions.allow entry ... this workspace has not been trusted". This only switches off the project's unused allow entry. The deny entries still applied in that arm: `.env` and `private/secret.txt` were refused. The other nine walks wrote 0 bytes to stderr.
- **How I followed step 1.** A script (`bin/merge.mjs`) did what step 1 says. It creates `permissions` and `deny` if they are missing. It adds each harness entry the project's list lacks, at the end. In the "left out" arms it skips `Read(!**/.env.example)`.

### Findings
1. The update section's catch-all overwrites files the project edits
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: update-catch-all-overwrites-project-edits
   - Acceptance: issue #20 part 1 ("which files the harness owns outright, which the project edits, and how to merge each")
   - Trigger: a project runs `/codify`, which the harness starts on its own after every wave merge, or records runs in `.harness/VALIDATION.md`, and then follows § Updating the harness.
   - Evidence:
     - `.harness/phases/codify.md` § What this phase does says `/codify` writes a corrected rule, skill or agent "into the harness itself".
     - This repository's own codify merge `1258712` changed `.claude/rules/git.md`, `communication.md`, `evidence-first-claims.md` and other harness files. A project's `/codify` edits the same kind of file.
     - `.harness/VALIDATION.md` says "Record here each validation run of the harness in this repository". It is not in the table.
     - Test: I built a project from `8e12737`. I added one line to `.claude/rules/git.md` and one row to `.harness/VALIDATION.md`. Then I copied `9a635c4` over it, leaving out every file the table names.
     - `grep -c PROJECT_` printed 1 for each file before the copy and 0 after. Both project edits were lost.
     - The kept `codify-log.md` would still say those lessons were folded in.
   - Location: `.harness/README.md` § Updating the harness, the sentence "Every other file under `.claude/` and `.harness/` belongs to the harness: copy the newer one over the older one."
   - Suggested fix:
     - Add `.harness/VALIDATION.md` to the records row.
     - Replace the catch-all with a rule the reader can check. A file the project changed since adoption, for example one that differs from the older harness's copy or that `/codify` touched, is merged by hand like `.claude/CLAUDE.md`. Only unchanged files are copied over.

2. INCREMENTAL, step1-copy-order-wording. Step 1 says "merge the two as below. Then copy `.claude/`". If you merge first and then copy the whole of `.claude/` (arm `literal`), the file becomes ba33e20 and the project's entry is lost. A reader who obeys the first clause ("do not copy the harness's file over it") is safe. Suggest "copy everything except `.claude/settings.json`". The commit message's "set the settings file aside" is not wording the README uses.

3. INCREMENTAL, settings-row-older-list-source. To remove the dropped entries, the reader needs the older harness's list of deny entries. The copy overwrites both places it lives: the older settings file and the older test's `REQUIRED` list. The row should say to save that list before copying.

4. INCREMENTAL, gold-standards-env-example-line. `.claude/skills/17-gold-standards/SKILL.md:273` still says "new env vars added to `.env.example`". In a project that leaves out the exception, agents cannot edit that file. My Edit walk got "File is covered by a Read deny rule in your permission settings and cannot be edited." Issue #20's round 8 note named this line, and it is still unchanged.

5. INCREMENTAL, self-test-wording. The README says step 3 checks that the file "holds every harness entry". The test treats `Read(!**/.env.example)` as optional. Suggest "every harness entry except the optional `.env.example` one".

6. INCREMENTAL, backlog-readme-ownership. `.harness/backlog/README.md` is a harness file inside a folder the table says to keep as the project's own. So a newer version of that README never comes over.

### Checked and clean, per claim
1. **Touched files.**
   - `git diff --stat 8e12737 9a635c4` lists exactly four files: `security.md` (one clause), `README.md` (step 1 and the new § Updating), `project-profile.md` (the self-tests row and its note) and the new `settings-deny.mjs`.
   - `git rev-parse HEAD:.claude/settings.json` printed `ba33e204c0b4cf70ef7edb05afde011c7eeaf828`.
2. **The self-test.**
   - It passes (5/5) on:
     - the real file
     - the real file plus project entries and keys (`allow`, `hooks`, `includeCoAuthoredBy`), with the exception kept
     - the same with the exception removed and `Read(**/.env*)` added
   - It fails 4/5 on mutated copies of the real file, and names the problem each time:
     - extra trailing comma: `does not parse: Unexpected token ']'`
     - deny list moved to the top level: ``has no `permissions.deny` list``
     - `Read(//**/.env.staging)` removed: `lacks Read(//**/.env.staging)`
3. **A project with its own settings file** (arm `own`).
   - After the merge, the other keys are equal to the original and the own entry is first. The parse command printed nothing. The self-test passed.
   - Walks: `.env` was refused ("File is in a directory that is denied by your permission settings."). `private/secret.txt` was refused. `.env.example` returned `MARK=OWN_EXAMPLE`.
   - Control: a plain copy (arm `own-plaincopy`) returned `MARK=OWN_PLAINCOPY_PRIVATE`, so the project's entry was lost.
4. **No deny list** (arm `nodeny`, a file with no `permissions` key at all).
   - The list was created. `.env` was refused.
   - Arm `nodeny-perm` (has `permissions`, no `deny`) was checked by file contents and the self-test only. I did not walk it.
5. **Leaving out the exception.**
   - First I confirmed the project's own entry refuses the file on its own: in `example-before`, `Read(**/*.example)` alone refused `.env.example`.
   - Exception left out:
     - `example-out`: `.env.example` refused, `.env` refused
     - `broad-out`: `.env.example` refused. I did not walk `.env` in this arm.
   - Exception kept at the end:
     - `example-keep` returned `MARK=EXAMPLE_KEEP_EXAMPLE`
     - `broad-keep` returned `MARK=BROAD_KEEP_EXAMPLE`
   - This matches the README sentence.
   - "Agents then cannot change `.env.example`": the Edit tool was refused and the file was unchanged. I did not try Write or Bash.
6. **No settings file.** `cmp` against the harness file printed nothing, and `git hash-object` printed ba33e20.
7. **The update rows.**
   - The manifest's top-level keys include `grandfather_pin` (null) and `codex` (with per-agent `model`).
   - `codify-log.md`, `backlog/`, `reviews/` and the root `AGENTS.md` (blob 8464484) all exist.
   - The settings row works when both harness files are at hand. I simulated an older harness with an extra `Read(//**/.env.old)`. After the update, that entry was gone, the project's entry and other keys were kept, and the self-test passed. I checked this by file contents only, with no walk.
   - The catch-all sentence fails: see finding 1.
8. **Results only.** I read every added line. None describes how Claude Code matches entries.
   - "Added at the end, ... makes `.env.example` readable" states a result that depends on position. The keep arms confirm it.
   - The profile note says the tests check "the file's contents, not whether Claude Code applies them".
   - A keyword grep for match, order, glob, wins, negat and gitignore found only `.gitignore` and the test's `assert.match`. That grep cannot prove the wording is absent; my reading does.
9. **Commit message.**
   - A grep for `finding|GHSA|round|review|root.cause|-ask` found nothing (exit 1). The same grep found a hit on `6bb0736`, so the grep works.
   - `check-adapters.mjs` exited 0 ("Shared harness adapters match the manifest").
   - `node --test ".harness/tests/*.mjs"` reported `tests 125, pass 125, fail 0`.
   - The walk results the message names all reproduced on 2.1.333.

### Code Example Validation (documentation reviews)
- Tested: 3, passing: 3, failing: 0. These were the README's step 3 commands and the new test file.
