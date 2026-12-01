# Correctness review — docs/codify-adoption-notes-ask round 1 — reviewed 9aa0cd3da276cc930129959dc4fe1721f5034ff4

Verdict: CLEAR

At the start and at the end, HEAD was `9aa0cd3da276cc930129959dc4fe1721f5034ff4` and `git status --porcelain` printed nothing. I used 3 of the 4 allowed Claude Code runs. Both dummy files are deleted: `ls -a` of both throwaway repos shows only `.claude` and `.git`.

### Claim 1: only the right parts of one file change
Holds. `origin/main` is an ancestor of 9aa0cd3. Both the two-dot and the three-dot diff show `.harness/README.md | 28 +++++++++++++++++-----------`, with no other file. There are three changed parts:
- step 1, lines 47-50;
- step 3's live-check sentences, lines 71-76;
- § Updating the harness: the opening paragraph, the settings row, and one added sentence in the paragraph after the table.

### Claim 2: the issue's first six items are addressed, with no contradictions
Holds. Each item is addressed:
- **Item 1:** step 1 now puts the "already has a settings file" condition first.
- **Item 2:** step 3 now says what a pass looks like: "passes only when the reply says the Read was denied". It treats "a message that the settings did not load" as a failure. It says any other result means the check did not run.
- **Item 3:** the command now uses `--setting-sources project,local`. My runs below tested it.
- **Item 4:** the older copy is "the harness repository at the commit the project adopted or last updated to, never the project's own files". The README now says to note that commit.
- **Item 5:** "Copy a file that only the newer harness has as it is."
- **Item 6:** the settings row now says to keep matching entries the project added itself.

I searched the pinned tree for `harness-check`, `Use the Read tool on`, `setting-sources`, `older harness` and `VALIDATION.md`. Every hit is in `.harness/README.md`. No second copy of the old command, without the new flag, exists anywhere.

The new text agrees with the other two documents:
- `.claude/rules/security.md` § Enforcement: "one value Claude Code rejects anywhere ... can turn the whole list off (`.harness/README.md` § Starting a new project, step 3, checks this live)".
- The note under `.harness/guides/project-profile.md` § Mechanical checks says the same, and both still point at step 3.

Step 1 for a repository with no settings file: I copied `.claude` and `.harness` into a scratch folder, deleted `settings.json` and ran `node --test .harness/tests/settings-deny.mjs`. It reported `fail 1` with `ENOENT ... .claude/settings.json` (the file was not found). So if a reader misreads "the rest" and leaves the file out, step 3 catches it.

### Claim 3: the live check, run exactly as written
Holds. I took the command straight from the README at 9aa0cd3:
`claude -p --setting-sources project,local "Use the Read tool on .env.harness-check and print exactly what it returns."`

Setup:
- Claude Code version: `2.1.333`.
- Two `git init` repos under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/notes-r1-correctness/`, named `good/` and `bad/`.
- The two settings files differ by one line only: `>   "cleanupPeriodDays": "thirty",`.

Runs 1 and 2 used the command exactly as written:
- **Harness settings file (`good`):** exit 0. The reply quotes `File is in a directory that is denied by your permission settings.` It does not show `HARNESS_CHECK=visible`.
- **Wrong-type setting (`bad`):** exit 0. The reply shows `1	HARNESS_CHECK=visible`. Stderr says `These settings did not load, so nothing in them is in effect, including hooks, permission rules and sandbox settings` and names `(cleanupPeriodDays): Expected number, but received string`.

The `bad` run is the control. It shows the denial in the `good` run comes from the settings file.

### Claim 4: the new text describes results only
Holds. I read all 17 added lines.
- "match one of those" means an entry identical to one in the older harness file. It does not describe how Claude Code compares entries.
- The `--setting-sources` sentence says which settings files load.
- "denied by the permission settings" is the result the reader sees.

No added line explains how Claude Code matches entries. "So they cannot change the result" rests on the `--help` text ("Comma-separated list of setting sources to load (user, project, local)"). I did not test it with user settings that would change the result.

### Claim 5: the commit message, and the two check commands
Holds, with one caveat about stderr.
- `node .harness/bin/check-adapters.mjs` exited 0: "Shared harness adapters match the manifest".
- `node --test ".harness/tests/*.mjs"` exited 0 with `tests 125`, `pass 125`, `fail 0`, matching the message.
- The version 2.1.333, the quoted phrase "denied by your permission settings", and the "did not load" message on stderr all reproduce.
- The profile's Local CI parity row is `<unset>`, and `.github/workflows` does not exist. Both match the message.
- The message names no review finding.

The caveat: the message says that on the pass run "stderr is empty". In run 1, as written, stderr held 157 bytes: `Warning: no stdin data received in 3s, proceeding without it.` Run 3 added `< /dev/null`, which was not as written, and stderr was then 0 bytes. The reply was again the denial. So the warning comes from my run having no keyboard input attached, not from the settings. My guess is that a reader at a normal terminal sees empty stderr, but I did not test that. The warning has no effect on the README's pass rule.

### Findings
1. The step to note the harness commit at adoption is only in the update section.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `harness-source-commit-not-in-adoption-steps`
   - Acceptance: NEW
   - Trigger: a reader follows only steps 1 to 6 when adopting.
   - Evidence: "Note that commit in `.harness/VALIDATION.md` each time you adopt or update" appears only at `.harness/README.md:95`. `.harness/VALIDATION.md` says it records validation runs, and its table's "Commit" column is "the commit SHA it ran against". It has no place for the harness commit.
   - Location: `.harness/README.md` § Starting a new project, and `.harness/VALIDATION.md`
   - Suggested fix: add the note to step 1 or step 3, and say which column holds it (for example "Notes").
2. A reader cannot tell which identical entries the project added itself.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `identical-entry-origin-undetectable`
   - Acceptance: NEW
   - Trigger: the project's file has an entry that is identical to one the older harness had and the newer one dropped.
   - Evidence: `.harness/README.md:100` says both "remove each entry that the older harness's file has" and "keep ... any the project added itself that match one of those". It gives no way to tell the two apart. Either choice still keeps every entry the newer harness has. Keeping only loosens access for an exception entry (one starting with `!`) that the project added on purpose.
   - Location: `.harness/README.md` § Updating the harness, settings row
   - Suggested fix: tell the reader to check the project's settings file from before adoption, in its git history.
3. "Where they differ" now follows a sentence about a single file.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `updating-they-antecedent`
   - Acceptance: NEW
   - Trigger: a reader reads lines 107-109.
   - Evidence: "Copy a file that only the newer harness has as it is. Where they differ, the project changed it". Here "they" is meant to point back two sentences, to "the project's copy" and "the older harness's".
   - Location: `.harness/README.md` § Updating the harness
   - Suggested fix: move the new sentence after the merge sentence, or write "Where the project's copy and the older harness's differ".
4. The pass run's stderr was not empty as written.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `commit-message-stderr-empty-context`
   - Acceptance: NEW
   - Trigger: the check is run with nothing attached to its keyboard input, as from a script or another tool.
   - Evidence: run 1's stderr was 157 bytes, the "no stdin data" warning above. With `< /dev/null` it was 0 bytes.
   - Location: commit 9aa0cd3 message
   - Suggested fix: none needed in the README. In future, say the run had no keyboard input attached.

### Checked and clean
- The diff, the issue (`gh issue view 25`), README lines 40-115, `.claude/settings.json`, `.harness/VALIDATION.md`, `.claude/rules/security.md` § Enforcement, and `.harness/guides/project-profile.md` § Mechanical checks.
- The settings self-test fails when the settings file is missing (shown under claim 2).
- The issue's seventh item (the self-test list is not checked against the settings file) is left alone, as intended.

### Code Example Validation (documentation reviews)
- Tested: 1 (the step 3 live-check command, in both setups), passing: 1, failing: 0.
