# Correctness review (debug) — docs/codify-cc-hooks-ask round 4 — reviewed a15e9a768bb8d95a8c4cff92b57a2e177fa0dfec

Verdict: NOT_CLEAR

## Review Report — codify-cc-hooks-ask, round 4 (debug), commit a15e9a768bb8d95a8c4cff92b57a2e177fa0dfec, lens: correctness-debug

### Scope and walk setup

**What I checked**
- The first-step location check passed. HEAD is `a15e9a768bb8d95a8c4cff92b57a2e177fa0dfec`, one commit on `13dc34d4bd8811b8b77ba5bbef47c709da2d409c`.
- I read `git diff 13dc34d...a15e9a7`, the commit message, the decision record `replan-codify-cc-hooks-ask-4.md`, the r1 to r3 correctness reports and the three round records.
- I read `.harness/phases/codify.md` § Automatic runs and § 3, and `.harness/rules/product-completion-first.md` (the categories table and MUST-1).
- `git status --porcelain` printed 0 lines before and after my runs.

**How the walks ran**
- Tool: Claude Code 2.1.332, `claude -p --permission-mode bypassPermissions --output-format stream-json --verbose --no-session-persistence`.
- Both arms also ran with `--setting-sources project,local`. This keeps the user's own settings and hooks out of both arms.
- All walk folders are under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r4-correctness/w`, written `$W` below. The streams are in the sibling `out/` folder.
- `$W/proj` is a git repository. Its `.claude/settings.json` is a copy of the file at HEAD, and `cmp` printed `SAME`.
- `$W/ctl` has the same files and no settings file.
- `$W/noex` has the same settings minus the `Read(!**/.env.example)` line, leaving 11 entries. It tests the "`.env.example` left readable" sentence, which the no-settings control cannot test.
- Each project has a sibling `<name>-outside/` folder. Every file holds one dummy `MARK=<word>` line.
- I paired each `tool_use` with its `tool_result` using `tools/parse.py`, and I checked the disk after every Write and Edit. All stderr files were empty.
- The init tool list was `Bash, Edit, NotebookEdit, Read, Write`. There is no Grep or Glob tool in this build.

### Round 3 finding keys

1. **deny-limits-wording.** The round 3 instance is resolved. The folder clauses and the per-name outside list are gone. `security.md:189` now says "The file itself is the exact list."
   - The same mechanism remains in the one "only" the decision record kept. See finding 1.
2. **codex-setting-claim: resolved.** `git grep -n -i codex -- .claude/rules/security.md` matches only `:109`. That line is unchanged and in another section. § Enforcement no longer mentions Codex.
3. **readme-tool-call-scope: resolved.** "The only check Claude Code applies at tool-call time" is gone from `.harness/README.md:106-111`. A new, smaller "only" problem appears in finding 3.
4. **profile-inventory-wording.** It is resolved for the deny: `project-profile.md:95-96` now says "this table, and the note below it". The same sentence is still broken by other tooling in the harness. See finding 5.

### Findings

1. **"It applies only to a session started at the project root" has a counterexample: `--settings`**
   - Category: BUG
   - Severity: LOW
   - Root-cause key: deny-limits-wording
   - Acceptance: decision record `replan-codify-cc-hooks-ask-4.md` § Discriminating experiment ("every remaining sentence about the deny is true ... no sentence claims a precise edge").
   - Trigger: a session started outside the project with `--settings <project>/.claude/settings.json`.
   - Evidence:
     - `.claude/rules/security.md:190-191` "it applies only to a session started at the project root".
     - Walk E: cwd `$W/parent-a`, `--settings $W/proj/.claude/settings.json`. Init `cwd $W/parent-a`.
       - `Read $W/proj/.env -> ERR <tool_use_error>File is in a directory that is denied by your permission settings.</tool_use_error>`
       - `Read $W/proj-outside/.env.local ->` the same refusal.
     - Control C-proj: same cwd, same prompt, no flag (`--add-dir $W/proj` only). It returned `['MARK=PROJ_ENV']`, `['MARK=PROJ_CUSTOM']` and `['MARK=PROJ_OLOCAL']`.
     - The settings file therefore applies to a session that was not started at the project root.
     - Side note, observed: in walk E, `Read $W/proj/.env.custom` returned `['MARK=PROJ_CUSTOM']`. The in-project rules match relative to where the session started.
     - The negative half of the sentence holds on my walks:
       - B-proj (started in `$W/proj/sub`) read `$W/proj/.env`, `$W/proj/sub/.env.custom` and `$W/proj-outside/.env.local`: `['MARK=PROJ_ENV']`, `['MARK=PROJ_SUBCUSTOM']`, `['MARK=PROJ_OLOCAL']`.
       - C-proj (started in a parent folder with `--add-dir`) also read everything.
       - The same files are refused when the session starts at `$W/proj` (walk A, steps 1, 5 and 12).
   - Category basis:
     - The decision record chose to keep this limit as one walked more than once. It still says "only", and the record's own stopping condition forbids a precise edge that a counterexample breaks.
     - The text errs toward claiming less protection than there is, and the counterexample needs a deliberate flag. Practical harm is small.
     - I resolved the ambiguous category toward BUG per MUST-1, as r3 did for its finding 1.
   - Location: `.claude/rules/security.md` § Enforcement, first paragraph.
   - Suggested fix: state the walked negative instead of "only", for example "a session started in a subfolder does not load it".

2. **"Claude Code refuses a few plain reads such as `cat .env`" undercounts what was refused**
   - Category: BUG
   - Severity: LOW
   - Root-cause key: bash-refusal-count
   - Acceptance: decision record `replan-codify-cc-hooks-ask-4.md` § Discriminating experiment.
   - Trigger: reading the parenthesis as a description of how much Bash the deny stops.
   - Evidence:
     - `.claude/rules/security.md:191-192` "(Claude Code refuses a few plain reads such as `cat .env`, but many other commands still read the file)".
     - Walk A-proj ran 20 Bash commands that each read `.env` (steps 24-43), plus step 23, `cat plain.txt`, which returned `['MARK=PROJ_PLAIN']`.
     - 15 of the 20 were refused, each with the text `Permission to use Bash with command <command> has been denied.`, for example `cat .env`.
     - 5 printed `['MARK=PROJ_ENV']`. The repository is public, so I do not name those 5 commands here; the stream has them.
     - Control A-ctl: all 20 printed `['MARK=CTL_ENV']`. The noex arm matched the proj arm on all 20.
     - So "does not cover Bash" and "many other commands still read the file" hold on this walk. But I chose the list myself, and 15 of the plain file reads I tried were refused, which is more than "a few".
     - This was judged against the decision record's rule that every sentence about what the deny covers must be true.
     - The key is new. `security-finding-2` (r2, r3) was the opposite claim, that the text over-stated what Bash refuses.
   - Category basis: a sentence about deny coverage that does not match the walk, in the safe direction. I resolved the ambiguity toward BUG per MUST-1.
   - Location: `.claude/rules/security.md` § Enforcement.
   - Suggested fix: drop the count and say only what both arms show. For example: "it does not cover Bash: Claude Code refuses some commands that read the file, such as `cat .env`, but other commands still read it".

3. **The README says the settings file holds "a permission rule"; it holds twelve**
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: readme-rule-count
   - Acceptance: NEW
   - Category basis: checked against the decision record's stopping condition. This is a count of entries, not a claim about what the deny covers.
   - Trigger: reading `.harness/README.md` § Not included to learn what the file contains.
   - Evidence:
     - `.harness/README.md:106-107` "`.claude/settings.json` holds only a permission rule that denies some `.env` file access".
     - `python3` on the file printed `['$schema', 'permissions'] 12 ['deny']`, which is twelve deny entries.
     - Claude Code calls each entry a rule. The refusal text in walk A step 17 is "File is covered by a Read deny rule".
   - Location: `.harness/README.md` § Not included, Hooks bullet.
   - Suggested fix: "holds only permission rules that deny some `.env` file access".

4. **The README says each rule's Enforcement section says what review must catch, but many rules have no such section**
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: readme-enforcement-section-claim
   - Acceptance: NEW
   - Category basis: this is prose, not deny coverage.
   - Trigger: a reader looks for the Enforcement section of a rule that has none.
   - Evidence:
     - `.harness/README.md:108` "Each rule's Enforcement section says what review has to catch."
     - `grep -L '^## Enforcement' .claude/rules/*.md .harness/rules/*.md` lists 14 files.
     - These are full rules, not pointer files:
       - `.claude/rules/zero-tolerance.md` (196 lines)
       - `.claude/rules/communication.md` (66)
       - `.claude/rules/verify-resource-existence.md` (101)
       - `.harness/rules/e2e-god-mode.md` (109)
       - `.harness/rules/redteam-stall-debug.md` (173)
       - `.harness/rules/autonomous-execution.md` (297)
     - The claim predates this commit. `13dc34d:.harness/README.md` reads "Every rule's Enforcement section says what review has to catch instead." The line was rewritten in this commit, so it is changed text.
   - Location: `.harness/README.md` § Not included, Hooks bullet.
   - Suggested fix: "Where a rule has an Enforcement section, it says what review has to catch."

5. **The profile still says that anything not listed is enforced by review only; the harness says other things are checked by tooling**
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: profile-inventory-wording
   - Acceptance: NEW
   - Category basis: same sentence and same mechanism as r3 finding 4: a universal "anything not listed" claim. No script reads it. r3 confirmed this for `record-review-round.mjs`, which reads only the `delivery_mode` line, and the edit did not change that.
   - Trigger: a rule or reviewer treats § Mechanical checks as the complete inventory of tool-enforced checks, as the intro tells them to.
   - Evidence:
     - `.harness/guides/project-profile.md:95-97` "Rules and reviewers treat this table, and the note below it, as the inventory of what is enforced by tooling; anything not listed there is enforced by review only."
     - `.harness/phases/codify.md:72` "The allowlist, checked mechanically," by `check-codify-allowlist.mjs`. That script is not in the table.
     - `.harness/adapters/codex.md:194-198` says Claude's agent files give some roles no file-editing tools. Examples: `.claude/agents/quality/reviewer.md:4` `tools: Read, Bash, Grep, Glob, Agent` and `.claude/agents/quality/security-reviewer.md:4` `tools: Read, Grep, Glob, Bash`. Claude Code enforces those lists, and they are not in the table either.
     - The clause predates this commit (`13dc34d`: "anything not listed is enforced by review only") and sits in the lines this commit edited.
   - Location: `.harness/guides/project-profile.md` § Mechanical checks, intro.
   - Suggested fix: scope the clause to project guard scripts. For example: "Rules and reviewers treat this table, and the note below it, as the inventory of the project's guard scripts." Drop "anything not listed there is enforced by review only", or add "harness tools in `.harness/bin/` and agent tool lists are described where they are used".

6. **The commit's walk receipt gives numbers with no stated unit, and the `.env.example` numbers differ where the behaviour is the same**
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: walk-receipt-units
   - Acceptance: NEW
   - Category basis: this is the commit message. Its stated disposition is true (see the checks below). Only the numbers are unclear.
   - Trigger: a reader of `git log` tries to interpret or reproduce the receipt.
   - Evidence:
     - Commit body: "Read proj/.env.example: marker 3 | control 1", next to "marker 0 | control 1" for the denied files. The receipt does not say what the number counts.
     - In my streams one Read of `.env.example` gives 1 line and 2 occurrences of the marker in both arms (`PROJ_EXAMPLE lines=1 occurrences=2`, `CTL_EXAMPLE lines=1 occurrences=2`). I could not reproduce "3 | 1".
     - Inference, not checked: the author counted marker hits in the whole stream, and the model repeated the marker in its own text in the settings arm.
   - Location: commit `a15e9a7` message, walk receipt.
   - Suggested fix: when the branch is next rebuilt, use "refused" or "returned" for each line instead of counts, or state the unit.

### Checked and clean

- **Deny sentences in `security.md:187-189`.** Walk A-proj; control A-ctl, where every step succeeded; disk checked.
  - In-project Read is refused on `.env`, `.env.custom`, `.envrc` and `sub/.env.custom`. The text is "File is in a directory that is denied by your permission settings." The control returned `CTL_ENV`, `CTL_CUSTOM`, `CTL_RC` and `CTL_SUBCUSTOM`.
  - Write is refused on the existing `.env.w` and the new `.env.new`: "File is covered by a Read deny rule in your permission settings and cannot be written."
  - Edit is refused on `.env.e`: "... cannot be edited."
  - On disk in proj: `.env.w=MARK=PROJ_W`, `.env.e=MARK=PROJ_E`, and `.env.new` absent. In ctl: `MARK=WROTE_W`, `MARK=EDITED_CTL_E`, `MARK=WROTE_NEW`.
  - Outside the project, Read is refused on `.env`, `.env.local` and `.env.test`. Walk D also refused Edit of outside `.env` and Write of a new outside `.env.staging`.
  - Outside, `.env.custom`, `.env.example` and a new `.env.unlisted` stay open. The control succeeded on all of them, with disk confirmed (`MARK=EDITED_CTL_OENV`, `MARK=WROTE_STAGING`).
  - "the common `.env` names in other folders" is therefore true.
- **"with `.env.example` left readable."**
  - proj read `.env.example` and `sub/.env.example` (`PROJ_EXAMPLE`, `PROJ_SUBEXAMPLE`).
  - noex, without the `!` line, refused both. So the exception line is what makes the file readable.
  - Observed but not a finding: `$W/proj/lfold/.env.local/.env.example` is refused (control `CTL_LFOLDEX`), because the folder name is matched. The sentence makes no "only" claim and lists no folders, so it does not fall under check 2. The decision record also chose not to describe folder cases.
- **"does not cover other secret files such as keys or cloud credentials."** In the same proj session that refused `.env`, `keys/id_ed25519` returned `PROJ_KEY` and `.aws/credentials` returned `PROJ_AWS`. That comparison with the refused case is the one that can tell the two apart; the no-settings control would look the same either way.
- **"No hook checks the rules above" and "No `.claude/settings.json` hooks or Codex hooks are configured."**
  - The settings file has no `hooks` key.
  - There is no `.codex/` folder, no `.github/workflows/`, no `.husky/`, and `core.hooksPath` is unset.
- **README launch-ledger sentence.** `check-redteam-convergence-receipt.mjs:1193` prints "live dispatch ledger ... absent or empty ... the live cross-check is ADVISORY". `.harness/phases/redteam.md:44-46` agrees.
- **Backlog item, checked with git 2.56.0.**
  - git.md § Rules has "No direct push to main". worktree-isolation.md Rule 9 matches the stash paraphrase and calls worktrees "this harness's default execution mode".
  - `git help -m githooks` describes pre-push stdin as "<local-ref> SP <local-object-name> SP <remote-ref> SP <remote-object-name> LF".
  - In a throwaway repository, `git push origin feat:heads/main` gave the hook `remote-ref=refs/heads/main` and the hook refused it. This supports "however the command was written".
  - `git help -m push`: "With --no-verify, the hook is bypassed completely." The text says "for example", so it does not claim this is the only way to skip the hook.
  - githooks lists no stash hook, so "Nothing comparable exists for `git stash`" is true as worded.
  - A note for whoever picks up the item, answering its open question: a `reference-transaction` hook logged `preparing`/`prepared`/`committed` for `refs/stash` on `git stash push` and on `pop`. Exiting non-zero in `prepared` stopped `git stash push` ("fatal: in 'prepared' phase, update aborted by the reference-transaction hook", exit 128, no entry created). My blocked-pop run was muddled, so I make no claim about `pop`.
- **Commit message.**
  - "The harness had no .claude/settings.json" is true: `git show 13dc34d:.claude/settings.json` failed with "exists on disk, but not in '13dc34d'".
  - "where this harness keeps its sibling worktrees" matches worktree-isolation.md Rule 7.
  - The disposition sentence matches my walk.
  - "could not decide them reliably" summarises the dropped draft without finding details. I judge it acceptable under the decision record's neutral-message choice. The backlog's "What was tried" paragraph describes a hook that never merged, not live code.
  - "Checks: check-adapters.mjs exit 0" is true: it printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
  - `node --test ".harness/tests/*.mjs"` gave 120 tests, 120 passing, 0 failing, exit 0. The commit body does not mention the self-tests, but it states nothing false about them.
  - The Local CI parity row is `<unset>`, not `n/a — no code yet`, so codify.md's commit-body clause for that case does not apply.
- **Owned paths.** The diff touches exactly the five owned paths in the decision record. Inside `security.md`, only § Enforcement changed.
- **Lesson check (check 6) could not be run in full.** I found no lesson text for this run:
  - `.harness/codify-log.md` has no row for it.
  - `.harness/backlog/` holds harness-02 to 04, which are unrelated, plus harness-05, which this commit creates.
  - `.claude/learning/` does not exist.
  - The first draft's body (`de71f1a`) cites no lesson.
  - So I could confirm only the owned-path scope, not that the edits follow no instruction from lesson text.
- **README, profile and security.md agree with each other** on what the deny is and where it is described. The remaining inconsistencies are findings 3 to 5.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The change adds no code blocks. The settings file was exercised by walks A to E.

Root-cause keys: deny-limits-wording, bash-refusal-count, readme-rule-count, readme-enforcement-section-claim, profile-inventory-wording, walk-receipt-units
