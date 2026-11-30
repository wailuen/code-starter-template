# Correctness review — docs/codify-cc-hooks-ask round 3 — reviewed ff0fee02e033070bf715421b07a12ad5d4f44237

Verdict: NOT_CLEAR

## Review Report — codify-cc-hooks-ask, round 3, commit ff0fee02e033070bf715421b07a12ad5d4f44237, lens: correctness

Scope: `git diff origin/main...HEAD`, three commits (de71f1a, b81e933, ff0fee0); all three messages read. Merge base equals `origin/main` (`72e5f25bd3d7f1ea53920ca8ee7f528d711e4480`). Decision record read: `docs/codify-cc-hooks-ask-review:.harness/reviews/replan-codify-cc-hooks-ask-3.md`.

Walks: Claude Code 2.1.332, `claude -p`, `--permission-mode bypassPermissions`, `--output-format stream-json --verbose`, in throwaway git repositories under the scratchpad (`cca/walk-r3c/`). `proj/.claude/settings.json` is a copy of the file at HEAD (`cmp` reports no difference). `ctl/` has the same files and no settings file. Each project has a sibling folder outside it (`proj-outside/`, `ctl-outside/`). Every file holds one dummy `MARK=<unique>` line. `$S` below stands for the walk folder `cca/walk-r3c` under the scratchpad. For each step I read the tool call and its tool result in the stream, and checked the disk after the write steps. `git diff b81e933 ff0fee0 -- .claude/settings.json` is empty, so my round 2 walks ran against the same rules.

### Round 2 findings
1. walk-receipt-discrimination: resolved. The ff0fee0 receipt now uses `proj/.env.custom`, which only the in-project rule names, and `outside/.env.local`, which only the any-folder rule names, each with a no-settings control. My walk agrees: `Read $S/proj/.env.custom -> File is in a directory that is denied by your permission settings.`; `Read $S/proj-outside/.env.local ->` the same text; both return their marker in `ctl/`. The receipt still covers only Read, Write and Edit. It does not cover the subfolder, Bash or `.env.example`-folder sentences; see finding 1.
2. correctness-env-deny-gap-1: resolved. `.claude/rules/security.md:195-196` "It applies only to a session started at the project root; a session started in a subfolder does not load it." Walk C, session started in `proj/sub` (stream INIT `cwd $S/proj/sub`): `Read $S/proj/.env -> 1 MARK=PROJ_ENV`, `Read $S/proj/sub/.env.custom -> 1 MARK=PROJ_SUBCUSTOM`, `Read $S/proj-outside/.env.local -> 1 MARK=PROJ_OLOCAL`. All three are refused when the session starts at `proj` (walk A). The text matches what happens.
3. deny-limits-wording: resolved as worded in round 2. The text now reads "In any other folder, such as a sibling worktree, it denies only ...". Walk A: `$S/proj-outside/.env.custom` and `.env.example` return their markers. Walk B: Write of the new file `$S/proj-outside/.env.unlisted -> File created successfully`. A new, smaller gap in the same sentence is finding 1.
4. readme-not-included-contradiction: resolved. The bullet now says no hooks are configured, then names the deny as the only tool-call check. The two halves no longer contradict each other. A smaller issue with "only" is finding 3.
5. backlog-fix-claims: resolved. `.harness/backlog/harness-05-git-rule-enforcement.md:19-23` now says `git push --no-verify` skips the hook, and that the hooks run "on every push or reference update". `git help -m githooks` (git 2.56.0): pre-push gets "<local-ref> SP <local-object-name> SP <remote-ref> SP <remote-object-name> LF" on stdin; reference-transaction "is invoked by any Git command that performs reference updates" and gets "<old-value> SP <new-value> SP <ref-name> LF". Both claims match the docs.
6. profile-row-not-a-command: resolved. The row is gone. A note sits below the table, `.harness/guides/project-profile.md:104-105`. A small wording clash with the section intro is finding 4.

### Findings
1. The text treats the deny as matching file names only, but it also matches folder names
   - Category: BUG
   - Severity: LOW
   - Root-cause key: deny-limits-wording
   - Acceptance: round 3 decision record (`replan-codify-cc-hooks-ask-3.md` § Chosen approach): every coverage sentence names a tool or file name and is walked with a marker and a control before it is written; the brief restates it as "must match real behavior".
   - Trigger: reading `.claude/rules/security.md` § Enforcement as an exact account of which files are refused.
   - Evidence: `.claude/rules/security.md:198-199` "It also does not cover ... files inside a folder named `.env.example`". Walk A (shipped settings): `Read $S/proj/exdir/.env.example/.env -> File is in a directory that is denied by your permission settings.` and `Read $S/proj/exdir/.env.example/.env.custom ->` the same text. Control `ctl/` returned `MARK=CTL_EXDIRENV` and `MARK=CTL_EXDIRCUSTOM`. Walk D: `Read $S/proj/exdir/.env.example/inner.txt -> 1 MARK=PROJ_EXDIRINNER`. So only files without a `.env` name are open inside such a folder, and the sentence overstates that limit. The rules also reach in the other direction. `:193-195` says that outside the project "it denies only `.env`, `.envrc`, `.env.local`, ...", but walk D gives `Read $S/proj-outside/odir/.env.local/inner.txt -> ... denied ...` (control: `MARK=CTL_OLFOLD`). Inside the project, `Read $S/proj/lfold/.env.local/inner.txt -> ... denied ...` (control: `MARK=CTL_LFOLD`). Walk G: `Read $S/proj-outside/odir/.envrc/inner.txt -> ... denied ...` (control: `MARK=CTL_ORCFOLD`), while `$S/proj-outside/odir/.env.custom/inner.txt` is readable outside (walk D), as the outside list predicts. Walked: folders named `.env.local` (inside and outside) and `.envrc` (outside). Inference, not walked: the same holds for every other listed name, because the refusal text ("File is in a directory that is denied") is the one Claude Code gives for a matched folder. Both mismatches err on the safe side, because the text claims less protection than there is. Still, the round 3 decision record asks that each coverage sentence match real behavior. The ff0fee0 receipt never walked the folder sentence, so the mismatch went unseen.
   - Category basis: the sentence fails the round's own acceptance rule, which is the BUG row's "unmet success-criterion" in `.harness/rules/product-completion-first.md`; that rule gives no exemption for text that errs on the safe side, and MUST-1 resolves an ambiguous category toward BUG. The practical harm is small: someone who keeps a `.env` file inside a `.env.example` folder, or a config folder named like a listed file, will find the agent refused where the text says it is not. This is the decision record's named mechanism (a coverage sentence written from what the deny seemed to do, not from a walk), on a sentence the round 3 receipt did not walk.
   - Location: `.claude/rules/security.md` § Enforcement.
   - Suggested fix: walk it, then write it. Walk the folder cases for the names the text lists (at least one in-project and one outside name, plus a `.env`-named file inside a `.env.example` folder) with a control, then reword to what the walk shows. On my walks that is: each walked name also refuses everything inside a folder of that name, and inside a folder named `.env.example` only files whose own name the deny does not list are readable. Put the walk in the receipt.

2. "Codex has no such setting" looks untrue for the installed Codex
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: codex-setting-claim
   - Category basis: Checked against the round 3 rule: this sentence is about Codex, not about what the Claude Code deny covers, and my evidence is inference; it blocks nothing.
   - Acceptance: NEW
   - Trigger: a reader concludes that Codex cannot be set up to refuse `.env` reads.
   - Evidence: `.claude/rules/security.md:200` "and Codex has no such setting". The installed `codex-cli 0.160.1` binary (`.../codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex`) contains the strings `permissions.filesystem.deny_read`, "invalid deny-read glob pattern" and "glob file system permissions only support deny-read entries". Inference, not walked: Codex appears to have a glob-based file read deny. It may be limited to managed requirements or permission profiles; the string "`permissions.filesystem` is reserved for requirements-level filesystem constraints and cannot define a profile" suggests a limit of that kind. I did not configure or run it. The sentence was already in the b81e933 text, and I missed it in round 2.
   - Location: `.claude/rules/security.md` § Enforcement, last sentence of the first paragraph.
   - Suggested fix: state only what is known, for example "and this harness sets up nothing comparable for Codex".

3. The README calls the `.env` deny the only tool-call check, but the harness elsewhere says Claude Code limits some agents' tools
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: readme-tool-call-scope
   - Category basis: Prose; the sentence makes no claim about which files the deny covers.
   - Acceptance: NEW
   - Trigger: reading `.harness/README.md` § Not included as the full list of what Claude Code enforces.
   - Evidence: `.harness/README.md:106-107` "The only check Claude Code applies at tool-call time is the `.env` deny in `.claude/settings.json`". `.harness/adapters/codex.md:194-198` "Claude's agent files give some roles no file-editing tools (the `tools:` line of `reviewer`, `security-reviewer`, ...)", and contrasts this with Codex, where "these roles run with whatever write access the session has". `git grep -n -E '^tools:' -- '*.md'` shows `tools:` lines in the agent files, for example `.claude/agents/analysis/analyst.md:4: tools: Read, Write, Grep, Glob`. The word "only" makes an absolute claim that the harness itself contradicts.
   - Location: `.harness/README.md` § Not included, Hooks bullet.
   - Suggested fix: limit the claim to settings files, for example "The only rule `.claude/settings.json` adds is the `.env` deny ...", or name agent tool lists as a second mechanical limit.

4. The profile intro still says that anything not in the table is enforced only by review
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: profile-inventory-wording
   - Category basis: Prose; no script or command reads the intro, see Evidence.
   - Acceptance: NEW
   - Trigger: a rule or reviewer that uses the table as the inventory of tool-enforced checks, as the intro tells them to.
   - Evidence: `.harness/guides/project-profile.md:95-96` "Rules and reviewers treat this table as the inventory of what is enforced by tooling; anything not listed is enforced by review only." `:104-105` "Not a runnable check, so not in the table: in Claude Code, `.claude/settings.json` denies some `.env` file access". The deny is enforced by tooling, and the note says it is not in the table. The intro's "anything not listed" is therefore now untrue for it. No script reads this section: `.harness/bin/record-review-round.mjs` reads only the `delivery_mode` line, and the note does not mention it. `/validate` (`.claude/commands/validate.md:47`) runs "Every other check the project lists", and the note correctly keeps the deny out of that list.
   - Location: `.harness/guides/project-profile.md` § Mechanical checks.
   - Suggested fix: change the intro to "this table, and the note below it, ...", or have the note say it is the one exception to the intro.

### Checked and clean
- Preflight from the brief passed. HEAD is `ff0fee02e033070bf715421b07a12ad5d4f44237`. `git status --porcelain` was empty before and after, including after the self-test run.
- Sentence-by-sentence check of `.claude/rules/security.md:192-204` against `.claude/settings.json` and walks A to G. Settings at HEAD: in-project `Read(**/.env)`, `Read(**/.env.*)`, `Read(!**/.env.example)`, `Read(**/.envrc)`; any-folder `//**/` rules for `.env`, `.envrc`, `.env.local`, `.env.*.local`, `.env.development`, `.env.production`, `.env.staging`, `.env.test`.
  - "denies the Read, Write and Edit tools on `.env`, `.env.*` other than `.env.example`, and `.envrc` anywhere in the project": true.
    - Read is refused on `proj/.env`, `proj/.env.custom`, `proj/sub/.env.custom`, `proj/.envrc` and `proj/sub/.envrc` (walks A and G; all five return their markers in `ctl/`), with the text "File is in a directory that is denied by your permission settings."
    - Write of the new file `proj/.env.new` is refused with "File is covered by a Read deny rule in your permission settings and cannot be written." Overwriting `proj/.env.w` gets the same text.
    - Edit of `proj/.env.e` is refused with "... cannot be edited."
    - The disk is unchanged in `proj/`: `.env.new` is absent and `.env.e` and `.env.w` still hold their old markers. In `ctl/` all three succeeded (`MARK=WROTE_NEW`, `MARK=CTL_EDITED`, `MARK=WROTE_OVER`).
    - The refusal text names the deny rule. In `ctl/`, an Edit without an earlier Read succeeded. So the refusals come from the settings, not from a read-first requirement.
    - `.env.example` stays open: Read returns `MARK=PROJ_EXAMPLE`, Edit of `proj/.env.example` succeeds, and Write of the new file `proj/sub/.env.example` succeeds (walk F).
  - "In any other folder ... it denies only" the eight names: true for those names.
    - Read is refused on outside `.env`, `.envrc`, `.env.local`, `.env.production.local`, `.env.development`, `.env.production` and `.env.test`. Each returns its marker in `ctl-outside/`.
    - Write of the new file outside `.env.staging` is refused, and Edit of outside `.env` is refused; both succeed in the control.
    - Outside `.env.custom` and `.env.example` are readable, and the new file `.env.unlisted` is writable.
    - The folder-name gap is finding 1.
  - "applies only to a session started at the project root": true (walk C, above).
  - "does not cover Bash: Claude Code refuses a few plain reads such as `cat .env`, but many other commands still read the file": true as far as walked.
    - `cat .env` is refused ("Permission to use Bash with command cat .env has been denied."), and so are `head -n 1 .env`, `sort .env`, `awk 1 .env` and `grep MARK .env.custom`.
    - One other Bash command printed `MARK=PROJ_ENV` from `proj/.env` with the shipped settings. It is not named here, per the brief; the coordinator has it.
    - The control printed `MARK=CTL_ENV` for `cat .env`.
  - "other secret files (keys, `.npmrc`, cloud credentials)": no rule in the settings names them, so they are not covered. Not walked, because nothing could refuse them.
  - "No hook checks the rules above": true. `.claude/settings.json` has no `hooks` key, and `.claude/hooks/` holds only `lib/state-io.js`, `lib/state-resolver.js` and `package.json`, unchanged from `main`.
  - This Claude Code build has no Grep or Glob tool: the init tool list has `Bash`, `Edit`, `NotebookEdit`, `Read`, `Write` and no `Grep` or `Glob`, and the model reported the Grep step in walk A as "NOT RUN: no Grep tool in this session". `NotebookEdit` was not walked.
- Nothing is left of the removed hook. `git diff origin/main HEAD --name-status` lists only `.claude/rules/security.md`, `.claude/settings.json`, `.harness/README.md`, `.harness/backlog/harness-05-git-rule-enforcement.md` and `.harness/guides/project-profile.md`. `git grep -n -i -E 'guard-git|claude-hooks|guard\.cjs|PreToolUse|hook (that )?refuses|refuses (a |every )?(push|stash)'` matches only `.claude/rules/worktree-isolation.md:398` (unchanged, and it says no PreToolUse check exists, which is true) and the backlog item's history line. `.harness/tests/` has no hook test.
- The backlog item is numbered correctly. `git log --all --diff-filter=A --name-only --format= -- .harness/backlog/` lists harness-01 to 05, so 05 is the highest number plus one. It has the what's-wrong, why-it-matters and fix parts that `.harness/backlog/README.md` asks for, and its account of the removed hook matches my round 1 report.
- Readers of § Mechanical checks: `.claude/commands/validate.md:45-47`, `.claude/commands/test.md:108`, `.claude/rules/git.md:43`, `.harness/VALIDATION.md:7`, `.harness/guides/task-delivery.md:18,533` and the `16-validation-patterns` and `17-gold-standards` skills all refer to checks the table lists. None is changed by a note below the table (finding 4 aside). `record-review-round.mjs:95-118` throws only on lines that mention the delivery mode, and the note does not.
- Line lengths and formatting. The changed lines are at most 97 characters in `security.md` (§ Enforcement 192-204; its only other wrapped passage on `main` reached 96, and most of the file is unwrapped paragraphs), at most 96 in `README.md` (`main` wraps at 90-96), 94 and 83 in the profile note (`main` reaches 95), and at most 96 in the backlog item (harness-02 to 04 reach 95-98). The settings file parses as JSON with 12 deny entries, and walk stderr files were empty except for walk D, where it held only Claude Code's "no stdin data received in 3s" notice.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
- `node --test ".harness/tests/*.mjs"`: tests 120, pass 120, fail 0.

### Outside this change
- None found.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. No new code blocks. The settings file was exercised by walks A to G.

Background tasks still running: none.
