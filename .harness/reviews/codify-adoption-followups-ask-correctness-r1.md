# Correctness review — docs/codify-adoption-followups-ask round 1 — reviewed 540d5d7f10d8aed2382a792aa0a18ba2a63d38e0

Verdict: NOT_CLEAR

The review checkout was at `540d5d7f10d8aed2382a792aa0a18ba2a63d38e0`, and `git status --porcelain` was empty at the start and at the end. I ran every probe in throwaway copies under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/fu-r1-correctness/`. I ran no Claude Code sessions.

### Findings

1. Projects created with GitHub's "Use this template" button get `HARNESS-SOURCE.md`, so the strict test runs on their own settings file.
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: `harness-marker-inherited-by-template-copy`
   - Acceptance: issue #25, first bullet of the last comment. That bullet asks for a check that runs only in the harness repository, because a test cannot judge a project's merged settings file.
   - Trigger: someone starts a project the way the root `README.md` lists first ("Use it", step 1: "Click **Use this template** on GitHub"). This is also the only path in `docs/tutorial.md`, line 42. `gh repo view` reports `{"isTemplate":true,"visibility":"PUBLIC"}`. GitHub's template copy includes every root file. The project then does something both `.harness/README.md` step 1 and `.claude/rules/security.md` § Enforcement allow: it adds its own deny entry, or it leaves out `Read(!**/.env.example)`.
   - Evidence: I made two copies that keep the marker file, as a template-made project would.
     - Copy p4 adds `Read(./secrets/**)`. Result: `✖ in the harness repository, .claude/settings.json holds exactly the expected entries`, with `pass 5`, `fail 1`. The message names `'Read(./secrets/**)'`.
     - Copy p2 removes `Read(!**/.env.example)`. Result: the same test fails, `pass 5`, `fail 1`, with the message "entries in this test's lists missing from .claude/settings.json". This message does not tell the reader to delete `HARNESS-SOURCE.md`; only the extra-entry message does.
     - `git grep -n 'HARNESS-SOURCE'` finds the name only in `.harness/tests/settings-deny.mjs` (lines 47, 52, 53 and 58). Neither the root `README.md` nor the tutorial tells a template user to delete the file.
     - `HARNESS-SOURCE.md`, the test comment ("projects do not copy it") and the commit message all say projects do not copy the file. That holds only for the manual copy path.
     - Effects: `.harness/phases/codify.md` (lines 144 and 227) requires the self-tests to exit 0 before a codify change merges. `.harness/README.md` step 3 still calls `Read(!**/.env.example)` optional. The profile's self-tests row does not list this kind of failure.
   - Location: `HARNESS-SOURCE.md` (the first paragraph), the comment and second assertion in `.harness/tests/settings-deny.mjs`, and root `README.md` § Use it, step 1.
   - Suggested fix:
     - Add "delete `HARNESS-SOURCE.md`" to root `README.md` § Use it step 1, next to the existing `LICENSE` note, and to the tutorial step that uses the template.
     - Give the second assertion's message the same "delete HARNESS-SOURCE.md if this is a project" hint.
     - Reword "projects do not copy it" in `HARNESS-SOURCE.md`, the test comment and the commit message so they also cover the template path.

2. The profile's self-tests row does not list the new harness-only failure.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `profile-self-test-failure-meaning-incomplete`
   - Acceptance: NEW
   - Trigger: the self-tests fail in the harness repository because the test's lists and the settings file have drifted apart.
   - Evidence: `.harness/guides/project-profile.md` line 101 lists only these failure meanings: a tool regressed, the file does not parse, there is no deny list, or a harness entry is missing.
   - Location: `.harness/guides/project-profile.md` § Mechanical checks.
   - Suggested fix: add "or, in the harness repository, the settings file and the test's lists differ".

### Checked and clean

- **Claim 1.** `git diff --stat origin/main 540d5d7` lists exactly three files: `.harness/README.md` (13 lines), `.harness/tests/settings-deny.mjs` (17 lines) and the new `HARNESS-SOURCE.md` (9 lines). The README has four edits: the step 3 sentences, the intro to the update section, the settings row, and "Where the project's copy and the older harness's differ". The test file has the new `existsSync` import and one new test.
- **Claim 2.** Each open item in issue #25's last comment is addressed. The "did not load" item, the harness commit noted at adoption, the settings-row item and the "name both copies" item each have new text. The self-test list item is the new test, apart from finding 1.
  - `.harness/VALIDATION.md` really has a Notes column (`| Date | Commit | Command | Exit | Notes |`).
  - No new sentence contradicts the rest of `.harness/README.md`, `.claude/rules/security.md` § Enforcement (lines 185 onward) or the profile's Mechanical checks note (lines 104 to 107). The one contradiction I found is with the root `README.md` (finding 1).
- **Claim 3.**
  - Unchanged copy (p0): the new test passes, with tests 6, pass 6, fail 0, skipped 0.
  - One entry added (p1): it fails and names `'Read(//**/.env.extra)'`.
  - `Read(!**/.env.example)` removed (p2): it fails and names that entry.
  - No marker file plus a project entry (p3): the test is reported as `﹣ ... # not the harness repository (no HARNESS-SOURCE.md at the root)`, with pass 5 and skipped 1. It is not counted as passed.
  - `.harness/README.md` step 1 copies only `.claude/`, `.harness/`, the `.gitignore` entries and `AGENTS.md`, so it does not bring the marker file. The repository root also holds `README.md`, `LICENSE`, `docs` and `HARNESS-SOURCE.md`. The template path does copy all of them (finding 1).
- **Claim 4.** The two places to judge are the step 3 sentence ("A 'did not load' message fails the check...") and the settings row ("this matters most for an entry that starts with `!`"). Both state results or what to do. Neither explains how Claude Code matches entries. `HARNESS-SOURCE.md` and the test comment don't either.
- **Claim 5.** The commit message names no review finding.
  - In a fresh clone at 540d5d7, `node .harness/bin/check-adapters.mjs` exited 0.
  - `node --test ".harness/tests/*.mjs"` reported tests 126, pass 126, fail 0, cancelled 0, skipped 0. I am citing the printed counts, not an exit code: my exit-code capture printed blank.
  - "pass 5, skipped 1" reproduces in p3.
  - The profile's Local CI parity row is `<unset>`, and `.github/workflows` does not exist.
  - The live-check command line is unchanged in the diff.

### Code Example Validation (documentation reviews)
- Tested: 2 (the two commands in step 3), passing: 2, failing: 0.
