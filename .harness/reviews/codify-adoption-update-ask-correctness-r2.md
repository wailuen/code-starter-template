# Correctness review — docs/codify-adoption-update-ask round 2 — reviewed 9f59d8858c9daeddc4076ee57a5a30e639dc70b9

Verdict: CLEAR

## Review Report — codify-adoption-update-ask, round 2, commit 9f59d8858c9daeddc4076ee57a5a30e639dc70b9, lens: correctness

### Setup
- In the review checkout, HEAD was `9f59d8858c9daeddc4076ee57a5a30e639dc70b9` at the start and at the end. `git status --porcelain` printed 0 lines both times. I edited nothing there.
- All work ran in throwaway copies under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/adopt-r2-correctness/`. I built them with `git archive` of `8e12737`, `9a635c4` and `9f59d88`, and each holds only dummy `MARK=` or `HARNESS_CHECK=` files. No parent folder has a `.claude` folder or a `CLAUDE.md`. There is no managed settings file in `/Library/Application Support/ClaudeCode/` or `/etc/claude-code`. The user-level settings file has no deny list.
- Claude Code 2.1.333. I used 5 of the 10 allowed runs.

### Findings
1. The update section does not say where the "older harness" copy comes from.
   - Category: INCREMENTAL. Severity: LOW. Root-cause key: update-older-copy-source. Acceptance: issue #20 part 1.
   - Evidence: I used the project's own tree from before the update as the "older" copy. The comparison then said "unchanged", the newer files overwrote it, and `grep -c PROJECT_` went from 1 to 0 in `git.md` and in `security.md`. The manifest records no harness version, with keys `schema, phases, roles, grandfather_pin, codex`.
   - Suggested fix: say it is the harness repository at the version the project adopted or last updated to, never the project's own tree. Suggest noting that version somewhere at adoption.
2. The update section does not say to copy files that only the newer harness has.
   - Category: INCREMENTAL. Severity: LOW. Root-cause key: update-new-file-rule. My script copied them, which is my reading of the section. Suggest one clause saying so.
3. The live check does not say what a pass looks like.
   - Category: INCREMENTAL. Severity: LOW. Root-cause key: live-check-pass-shape. This is my reading, not tested: a run that errors, or one where the model never calls Read, also "does not show" the marker. Suggest: "a pass is a reply saying the Read was refused".
4. Step 1 still says to copy `.claude/` before naming the exception.
   - Category: INCREMENTAL. Severity: LOW. Root-cause key: step1-copy-order-wording. Someone who acts on each sentence as they read it could copy the whole folder before reaching "except that file". Suggest putting the condition first.

### Checked and clean, per claim
1. **Round 1 BUG fixed.**
   - Walk: a project from `8e12737`, with one line added to `.claude/rules/git.md`, one to `.claude/rules/security.md`, and one row added to `.harness/VALIDATION.md`. My script followed § Updating the harness at `9f59d88`. I simulated the "merge by hand" step with a three-way merge (`git merge-file`).
   - Result: `git.md` and `security.md` were routed to the hand merge. `VALIDATION.md` was kept as a record. The project lines were 1 before and 1 after in all three files. `security.md` also gained the newer clause. Apart from the project lines, the result matched `9f59d88` exactly (`diff -r`).
   - Control, the round 1 catch-all: all three files were overwritten, and the project lines went to 0.
   - `backlog/README.md`: it is identical in `8e12737` and `9f59d88`, so I used a made-up newer harness with that README changed. New rule: the README was overwritten (newer line 1) and the project's own backlog item was kept. Round 1 rule: the README was not updated (newer line 0).
2. **Step 3 live check.**
   - Two arms, built from fresh `git init` repos. They differ by one line: `"cleanupPeriodDays": "thirty"` (confirmed with `diff -r`).
   - Harness file: the command as written exited 0 with 0 bytes on stderr. The reply said the Read tool returned "File is in a directory that is denied by your permission settings." The marker did not show.
   - Wrong-type arm: it exited 0, and the reply showed `HARNESS_CHECK=visible`.
   - `node --test .harness/tests/settings-deny.mjs` gave tests 5, pass 5, fail 0 in both arms. The check-adapters tool (`check-adapters.mjs`, which checks the generated files match the manifest) exited 0 in both.
   - The dummy file was deleted after each run (`grep -c harness-check` printed 0).
3. **Step 1 new order.**
   - I copied `9f59d88` into a project with its own settings file, leaving out that file. `cmp` confirmed the copy did not touch it. After the merge: the project's own entry is first, `allow` is unchanged, the other keys are kept, there are 13 deny entries, and the self-test passes 5/5.
   - Walk: reading the project's own denied file was refused with "File is in a directory that is denied by your permission settings." The only stderr was the usual "this workspace has not been trusted" warning, which only switches off `allow` entries.
   - Nothing else from round 1 changed. `git diff --name-only 9a635c4 9f59d88` lists only `security.md`, `SKILL.md`, `README.md` and `project-profile.md`. The settings file blob is `ba33e20` at both `8e12737` and `9f59d88`.
4. **Update row with the exception left out.**
   - Setup: adopted at an older harness (`8e12737` plus a made-up extra entry), leaving out `Read(!**/.env.example)`, then updated by the row.
   - File contents: the exception is still 0, the dropped entry went from 1 to 0, and the project's own entry and other key are kept. Self-test 5/5.
   - Walk: reading `.env.example` was refused.
   - Control (a plain step 1 merge adds the exception back): reading `.env.example` returned `MARK=OUT_EXAMPLE`.
5. **Clauses agree.** The `security.md` clause and the profile note match step 3 and the claim 2 result. The gold-standards line matches the "edit it by hand" bullet, and round 1's Edit walk was refused with the settings file unchanged since. A search for leftover text ("belongs to the harness", "merge the two as below", "set the settings file aside") found nothing. `README.md:144` (no hooks; the settings file holds only deny rules) does not conflict.
6. **Results only.** I read every added line. None explains how Claude Code matches entries or why it rejects a file. The live-check text says only "one value Claude Code rejects".
7. **Commit messages and checks.**
   - A search of both messages for review and finding words, the GHSA prefix, `-ask` and the round 1 finding keys found 0 hits. The same search finds hits on `6bb0736` and `5a31e31`, so it works.
   - In a clean clone at `9f59d88`, `check-adapters.mjs` exited 0, and the full self-tests gave tests 125, pass 125, fail 0.
   - The results named in `9f59d88`'s message reproduced on 2.1.333. `9a635c4`'s message names 2.1.332. I could only check on 2.1.333, so I cannot confirm the 2.1.332 part, as in round 1.

### Code Example Validation (documentation reviews)
- Tested: 3 (step 3's two commands and the live check), passing: 3, failing: 0.
