# Correctness review (debug) — docs/codify-cc-hooks-ask round 5 — reviewed e57ae19e20a6a67289fe9d9a7d7a7522734d0b6d

Verdict: NOT_CLEAR

## Review Report — codify-cc-hooks-ask, round 5, commit e57ae19e20a6a67289fe9d9a7d7a7522734d0b6d, lens: correctness-debug

### Scope and walk setup

- The first-step checks passed. HEAD is `e57ae19e20a6a67289fe9d9a7d7a7522734d0b6d`, one commit on `13dc34d`. `git status --porcelain` printed 0 lines in the review checkout and in the main checkout at the end.
- I read `git diff 13dc34d...e57ae19`, `git diff a15e9a7 e57ae19`, the commit message, the decision record `replan-codify-cc-hooks-ask-4.md`, the round 4 correctness report, `accept-codify-cc-hooks-ask-5.md`, `.harness/phases/codify.md` § When it runs, § Automatic runs, § 3 and § 5, and the categories table in `.harness/rules/product-completion-first.md`.
- Walks: Claude Code 2.1.332, `claude -p --permission-mode bypassPermissions --output-format stream-json --verbose --no-session-persistence --setting-sources project,local --strict-mcp-config`. Every stderr file was 0 bytes and every run ended `RESULT success`.
- Folders are under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r5-correctness/w`, written `$W`. Streams are in the sibling `out/` folder.
- Arms:
  - `$W/proj`: a git repository. Its `.claude/settings.json` came from `git show e57ae19:.claude/settings.json`; `cmp` printed `SAME`.
  - `$W/ctl`: the same files, no `.claude` folder.
  - `$W/noex`: the same settings minus the `Read(!**/.env.example)` line (`diff` shows only that line). Only this arm can show that the `!` line is what keeps `.env.example` readable.
  - Each arm has a `<arm>-outside/` folder, a `<arm>-o2/` folder, and a real linked worktree `<arm>-wt/` made with `git worktree add`, holding a `.env.local`.
- Every file holds one dummy `MARK=<word>` line. I paired each `tool_use` with its `tool_result` by id and checked the disk after every Write and Edit.
- In A-proj the model sent steps 11 to 22 in one batch, although the prompt asked for one call at a time. Each call still has its own result, in the order asked.

### Round 4 keys

1. **deny-limits-wording: resolved.** `security.md:190-191` now reads "a session started in a subfolder of the project does not load it". The "only" is gone. See the subfolder walk below for the `--settings` ruling.
2. **bash-refusal-count: resolved.** `security.md:191-192` now reads "Claude Code refuses some commands that read the file, such as `cat .env`, but other commands still read it". In walk A-proj, 5 of 6 Bash commands that read `.env` were refused and 1 printed `MARK=PROJ_ENV`. Control A-ctl printed `MARK=CTL_ENV` for all 6, so the refusals come from the settings file. "some" fits 5 of 6. I do not name the command that got through.
3. **readme-rule-count: resolved.** `.harness/README.md:107` now reads "holds only permission rules that deny some `.env` file access".
4. **readme-enforcement-section-claim: resolved.** `.harness/README.md:108-109` now reads "Where a rule has an Enforcement section, it says what review has to catch." I read every `^## Enforcement$` section in `.claude/rules/` and `.harness/rules/` (14 files). Each one says catching a violation depends on the agent and on review. The two that name a tool also say this: security.md (after its deny paragraph) and user-flow-validation.md (after describing `check-browser-walk-receipts.mjs`).
5. **profile-inventory-wording: resolved.** `project-profile.md:95-96` now reads "Rules and reviewers use this table, and the note below it, to find the project checks that run as tools." The claim that anything unlisted is review-only is gone. Two unchanged skill files still make that claim; see the follow-up note.
6. **walk-receipt-units: resolved.** The receipt now says "refused", "marker returned", "created" and "edited" instead of counts. Each line matches my walk (see check 5). A separate problem in the message's `Checks:` line is finding 1.

### Walk results against each sentence

**Session started at the project root (A-proj; controls A-ctl and A-noex):**
- These were refused with "File is in a directory that is denied by your permission settings." in proj, and returned the marker in ctl:
  - Read `.env`, `.env.custom`, `.envrc`, `sub/.env.custom`
  - Read outside `.env`, `.env.local`, `.env.test`
  - Read the linked worktree's `.env.local`
- Write of a new `.env.w` in the project was refused with "File is covered by a Read deny rule in your permission settings and cannot be written." On disk, proj has no `.env.w`. In ctl the file was created with `MARK=WROTE_W`.
- Edit of outside `.env` was refused ("... cannot be edited."). On disk it stayed `MARK=PROJ_OENV`. In ctl it changed to `MARK=EDITED_OENV`.
- Walk C added the two remaining combinations:
  - Edit in the project: `proj/.env.e` was refused and stayed `MARK=PROJ_E`. In ctl it changed to `MARK=EDITED_E`.
  - Write in another folder: new `proj-o2/.env.staging` and `proj-o2/.env` were refused and nothing was created. In ctl both were created.
- So "denies the Read, Write and Edit tools on `.env` files ... in the project ... and the common `.env` names in other folders, such as sibling worktrees" is true on these walks.
- Outside `.env.custom` returned `MARK=PROJ_OCUSTOM` in proj. This fits "common names" and "The file itself is the exact list".

**`.env.example`:** proj returned `MARK=PROJ_EXAMPLE` and `MARK=PROJ_SUBEXAMPLE`. noex refused both. "with `.env.example` left readable" is true, and the `!` line is what does it.

**Other secret files:** in the same proj session that refused `.env`, `keys/id_ed25519` returned `MARK=PROJ_KEY` and `.aws/credentials` returned `MARK=PROJ_AWS`. That comparison with a refused case supports "does not cover other secret files such as keys or cloud credentials".

**Bash:** see key 2. `cat plain.txt` worked in both arms, so the Bash tool itself was working.

**Session started in a subfolder (B-proj, cwd `$W/proj/sub`; control B-ctl):**
- B-proj read `proj/.env` (`MARK=PROJ_ENV`), `proj/sub/.env.custom`, outside `.env.local` (`MARK=PROJ_OLOCAL`) and the worktree's `.env.local` (`MARK=PROJ_WTLOCAL`).
- The same files were refused in A-proj, which started at the project root. The rules that apply anywhere on disk (`//**/...`) would have refused them if the file had loaded. So "a session started in a subfolder of the project does not load it" is true for a session started the ordinary way.
- Bs-proj used the same subfolder with `--settings $W/proj/.claude/settings.json`. Step 1, Read `proj/.env`, was refused. Step 4, Read outside `.env.local`, was refused.
- My ruling is that this is not a finding. The sentence describes a session started the ordinary way. The flag is the user handing the file over on purpose, and the sentence errs toward claiming less protection than there is. I record it here so the owner can overrule me.

### Findings

1. **The commit message's `Checks:` line names a self-test command that fails as written**
   - Category: BUG
   - Severity: LOW
   - Root-cause key: receipt-test-command
   - Acceptance: NEW. Judged against review check 5 ("the commit message ... states nothing false") and `.harness/phases/codify.md` § 5, which requires `node --test ".harness/tests/*.mjs"` to exit 0 before the commit.
   - Trigger: a reader reruns the command the commit body names, to reproduce the recorded gate.
   - Evidence:
     - The commit body reads: "Checks: check-adapters.mjs exit 0; node --test .harness/tests: 120 pass, 0 fail."
     - On a `git archive e57ae19` copy, with Node v25.6.1 (the only `node` on PATH; no `.nvmrc`, `.tool-versions`, `.node-version` or `engines` pin in the repository), `node --test .harness/tests` printed `Error: Cannot find module '.../arch/.harness/tests'`, then `ℹ tests 1`, `ℹ pass 0`, `ℹ fail 1`, and exited 1.
     - The profile's command, `node --test ".harness/tests/*.mjs"`, printed `ℹ tests 120`, `ℹ pass 120`, `ℹ fail 0` on the same copy. `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
     - `check-adapters.mjs exit 0` on the same line is also a short form, but run as `node .harness/bin/check-adapters.mjs` it does exit 0. Only the test command fails as written.
     - So the stated result is true for the profile's command. As written, though, the command gives the opposite result.
     - Inference, not checked: the author ran the glob form and shortened it in the message. `.harness/README.md:53-54` gives the glob form and "Node.js 22+".
   - Category basis: this is false evidence for a required gate, in text that will merge. MUST-1 says to resolve an unclear category toward BUG. It differs from `walk-receipt-units`, which the round 4 report classed INCREMENTAL because those results were true but unclear. Here the named command fails.
   - Location: commit `e57ae19` message, `Checks:` paragraph.
   - Suggested fix: on the next rebuild of the single commit, write the command exactly as run, `node --test ".harness/tests/*.mjs"`: 120 pass, 0 fail.

### Checked and clean

- **Check 3 (no sentence claims a precise edge that a counterexample breaks):**
  - The deny paragraph lists no folder cases and makes no "only" claim. It defers to "The file itself is the exact list."
  - The edges I probed were these: project root and subfolder starts, with and without `--settings`; Read, Write and Edit in the project, in other folders and in a linked worktree; `.env.example` with and without the `!` line; an unlisted outside name (`.env.custom`); six Bash reads; and a key and a cloud credential file. None broke a changed sentence, except the `--settings` case ruled on above. I did not probe other edges, for example nested `.env.*` names in folders outside the project.
- **Check 4 (agreement):**
  - README:106-111, profile:95-96 and :104-106, and security.md:187-197 agree that the file holds permission rules about `.env` access, that it is not a hook, and that security.md § Enforcement describes it.
  - "No `.claude/settings.json` hooks or Codex hooks are configured" holds. The settings file has no `hooks` key. `git ls-files .codex .github .husky | wc -l` printed 0, and `core.hooksPath` is unset (exit 1). The tracked `.claude/hooks/lib/*` files were already in `13dc34d`. `state-resolver.js` is a library that `.claude/commands/worktree.md:99` cites, not a configured hook.
  - The ledger sentence matches `check-redteam-convergence-receipt.mjs:1193`: "live dispatch ledger ... absent or empty ... the live cross-check is ADVISORY".
  - The profile intro says "checks that run as tools" and the note says "Not a runnable check". The note is about something a tool enforces that cannot be run as a command. I judge that these agree and that no reader acts wrongly on them.
  - A grep for other "enforced mechanically", "tool-call time" and "no settings.json" claims found the old README sentence at `13dc34d:.harness/README.md:107`, so the grep works. At `e57ae19` it matches only the unchanged "ships without" lead-in.
  - No harness instruction tells an agent to Read or Write a `.env` file. I grepped `.env`, `` `.env ``, dotenv and direnv across tracked files. The nearest is `e2e-god-mode.md:107`, "Configuration (e.g. `.env`) loaded and verified", which concerns the running app.
- **Backlog item `harness-05` (git 2.56.0):**
  - `harness-05` is one above the highest number in `git log --all --diff-filter=A` (`01` to `04`).
  - Its cited headings exist: `.claude/rules/git.md:68` § Rules ("No direct push to main"), `:83` § Discipline ("document any hook bypass (including `--no-verify`)"), and worktree-isolation Rule 9 at `:275`, which calls linked worktrees "this harness's default execution mode".
  - `git help -m githooks` shows pre-push input "<local-ref> SP <local-object-name> SP <remote-ref> SP <remote-object-name> LF" and a `reference-transaction` hook. It has no line containing "stash", so "Nothing comparable exists for `git stash`" holds.
  - `git help -m push` says `--no-verify` toggles the pre-push hook. The text says "for example", so it does not claim this is the only way to skip the hook.
- **History sentences.** `git show --stat de71f1a` (the first draft) shows a `PreToolUse` hook on Bash that read the command text. The round 1 correctness report on the review branch (`codify-cc-hooks-ask-correctness-r1.md`, finding 2) records commit messages that mention `git stash` being refused. These support the backlog's "What was tried" paragraph and the commit body's "was tried in a draft". `e57ae19` has no hook file, which supports "It was removed before merge". I add no detail about what got through.
- **Check 5 (commit message):**
  - Each receipt line matches my walk: `.env`, `.env.custom`, outside `.env.local` refused; `.env.example` returned; new `.env.w` refused and not created; outside `.env` refused and unchanged; `proj/.env` read from a `proj/sub` session in both arms. The control arm differed on every line except the two that are the same by design.
  - The disposition sentence is true, and it describes no review finding. "could not decide them reliably" is a neutral summary of a draft that never merged.
  - "Local CI parity is unset in the project profile" is true (`project-profile.md:35` `<unset>`).
  - The only false statement is finding 1.
- **Check 6 (scope and lesson text):**
  - `git diff --name-only 13dc34d...e57ae19` lists exactly the five owned paths. In security.md the only hunk is `@@ -184,7 +184,14 @@`, inside § Enforcement.
  - I found no lesson text for this run, so I can confirm only the owned-path scope. Where I searched:
    - no `workspaces/*/journal/` on `main`
    - no `.claude/learning/`
    - no row in `.harness/codify-log.md` on `main`, on `docs/codify-cc-hooks-ask-review` or at `e57ae19` that mentions hooks, settings or `.env`
    - nothing named as a lesson under `.harness/reviews/` on the review branch
    - the backlog items, which count as lessons until the codify log closes them (`.harness/backlog/README.md`). The grep `hook|deny|settings|\.env|PreToolUse` matched 6 lines in `harness-05` at `e57ae19`, so it works. It matched nothing in `.harness/backlog/` at `13dc34d` (exit 1). No earlier item asks for this change.
- **Code examples:** none were added. The settings file was exercised by walks A, B, Bs and C.

### Follow-up outside the changed text (not a finding of this round)

Two unchanged skill files still say that anything not listed in the profile's § Mechanical checks is enforced by review only. This is the same idea r4 `profile-inventory-wording` found in the profile, which this commit removed:
- `.claude/skills/16-validation-patterns/SKILL.md:46`, "Anything not listed there is enforced by review only"
- `.claude/skills/17-gold-standards/SKILL.md:16`, "if the profile has no such row, the standard is enforced by review only"

Both lines are the same at `13dc34d`, so this commit did not introduce them. They do not make any changed sentence false. A tool-run check such as `check-codify-allowlist.mjs` is not in the table, so the claim is still too broad. I suggest a backlog item in a later change. These paths are outside the decision record's owned paths.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The change adds no code blocks.

Root-cause keys: receipt-test-command
