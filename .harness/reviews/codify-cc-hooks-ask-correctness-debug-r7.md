# Correctness review (debug) — docs/codify-cc-hooks-ask round 7 — reviewed 6416298af0d4e24ffa0ffdcbb08f486916b466d9

Verdict: NOT_CLEAR

## Review Report — codify-cc-hooks-ask, round 7, commit 6416298af0d4e24ffa0ffdcbb08f486916b466d9, lens: correctness-debug

### Setup

- **First-step checks passed.** HEAD is `6416298af0d4e24ffa0ffdcbb08f486916b466d9`. `git status --porcelain` printed 0 lines in the review checkout and in the main checkout at the end. I edited nothing in either.
- **What I read.**
  - The decision record `replan-codify-cc-hooks-ask-7.md` and the acceptance record `accept-codify-cc-hooks-ask-7.md`.
  - The round 6 correctness report, and the root-cause keys of rounds 1 to 6.
  - `git show 6416298`, plus the frozen text in README § Not included, security.md § Enforcement and profile § Mechanical checks.
- **Walk tool.**
  - Claude Code 2.1.332: `claude --version` printed `2.1.332 (Claude Code)`.
  - Command, run from each arm's root with stdin from `/dev/null`: `claude -p --permission-mode bypassPermissions --output-format stream-json --verbose --no-session-persistence --setting-sources project,local --strict-mcp-config`.
  - Every run ended `RESULT success` and used only the Read tool. I judged each result from the Read `tool_use` paired with its `tool_result` by id, never from the model's prose.
- **Where the walks ran.**
  - Folders: `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r7-correctness/arms/`.
  - Harness source: a `git archive 6416298` copy. None of the parent folders has a `.claude` folder or a `CLAUDE.md`.
  - Every arm is an untrusted folder. One stderr said so ("this workspace has not been trusted") and ignored a `permissions.allow` entry. Deny entries still loaded: arm (a) refused its own denied file.
- **Files in each arm.** Each has `.env`, `.env.example`, `secrets/x.txt` and `plain.txt`. Each file holds one dummy line, `MARK=<ARM>_<NAME>`. `plain.txt` is the readable control.
- **How I followed step 1.**
  - I copied `.claude/` without `settings.json`, then `.harness/`, then the `.gitignore` entries.
  - A small script added each missing harness deny entry to the end of the project's list.
  - So "rest left as it was" is shown by content: other keys deep-equal, own entries kept, all 12 harness entries present, no duplicates. It is not shown byte for byte, because the script rewrote the file's layout.

### Claim 1 — the diff names only `.harness/README.md`, inside step 1: true

- `git diff 1189796 6416298 --stat` printed `.harness/README.md | 10 ++++++++--`, 1 file.
- There is one hunk, `@@ -48,2 +48,8 @@`, inside step 1.
- `--word-diff=porcelain` shows only added words. The first two changed lines are a rewrap with no word changes.

### Claim 2 — the settings blob is still ba33e20: true

`git rev-parse 6416298:.claude/settings.json` and `git rev-parse 1189796:.claude/settings.json` both printed `ba33e204c0b4cf70ef7edb05afde011c7eeaf828`.

### Claim 3 — step 1 keeps the project's entries and adds the harness's: true for the stated case, false for one new adoption case

- **Arm (a), `own-before`.** The project's own file, before step 1: one deny entry for `secrets/x.txt` and an inert `hooks` key.
  - `.env` returned `MARK=OWN_BEFORE_ENV`.
  - `secrets/x.txt` was refused: "File is in a directory that is denied by your permission settings."
  - `plain.txt` and `.env.example` returned their markers.
  - This shows the dummy entry works and the file loaded.
- **Arm (b), `own-after`.** Step 1 followed.
  - The verify script printed `VERIFY OK: rest kept, own 1 kept, harness 12 present, total 13`.
  - The README parse command printed nothing on stdout and nothing on stderr, and exited 0.
  - `.env` was refused and `secrets/x.txt` was refused.
  - `plain.txt` returned `MARK=OWN_AFTER_PLAIN` and `.env.example` returned `MARK=OWN_AFTER_EXAMPLE`.
- **Arm (c), `ctl-copy`.** The control: the harness file plainly copied over the project's.
  - `git hash-object` gave ba33e20. The file has 0 lines matching `secrets/x.txt` or `hooks`.
  - The verify script failed with an `AssertionError`, so it can tell the two cases apart.
  - `.env` was refused, but `secrets/x.txt` returned `MARK=CTL_COPY_SECRET`.
- **Parse command on a broken file.** I added one trailing comma after the last deny entry and ran the command exactly as written from the arm root. stdout was 0 bytes, stderr was 541 bytes (`SyntaxError: Unexpected token ']'`), and it exited 1.
- **The new case.** Arms `envstar-before`, `envstar-append` and `envstar-prepend`. Each project already has its own deny entry that covers `.env.example`. See Finding 1.

### Claim 4 — step 1 with no settings file gives the harness file unchanged: true

- Arm (d), `none`: `cmp` against the archive's file printed nothing, and `git hash-object` printed `ba33e204c0b4cf70ef7edb05afde011c7eeaf828`.
- Walk: `.env` refused. `secrets/x.txt`, `plain.txt` and `.env.example` returned their markers.

### Claim 5 — the new sentences say nothing about how Claude Code matches files: true

- The added lines are quoted in the diff above.
- I grepped them for `match|pattern|glob|folder|director|wildcard|\*\*|//` and got no hits.
- The same grep on the frozen security.md § Enforcement lines 187-193 hit "names also match folders", so the grep works.

### Claim 6 — the commit message describes no finding and names only commands that were run: true as far as I can check

- The message cites no finding id and no review result.
- Each result it names reproduced for me:
  - Claude Code 2.1.332.
  - Parse exit 0 on the merged file.
  - Own entry and hooks kept.
  - Read `.env` refused and `secrets/x.txt` refused after step 1.
  - `secrets/x.txt` marker returned under a plain copy.
  - Exit 1 plus an error on an extra comma.
  - check-adapters exit 0, and 120 pass, 0 fail.
- That the author actually ran them is inference: the results match, but I cannot see their runs.

### Claim 7 — the checks pass: true

- On the `git archive 6416298` copy, with Node v25.6.1, `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
- Control: after appending one line to `.claude/commands/analyze.md` in a second copy, check-adapters exited 1.
- `node --test ".harness/tests/*.mjs"` printed `ℹ tests 120`, `ℹ pass 120` and `ℹ fail 0`, and exited 0.

### Findings

1. Step 1 cannot keep both the project's own deny entry and the harness's documented `.env.example` exception, and it does not say which wins.
   - Category: BUG
   - Severity: LOW
   - Root-cause key: merge-exemption-overrides-project-deny
   - Acceptance: claim 3 of `replan-codify-cc-hooks-ask-7.md` ("keeps the project's entries … refuses … the project's own denied file") and README step 1 ("leave the rest of the project's file as it was")
   - Trigger: the project's own settings file already has a deny entry that covers `.env.example`. This is plausible for a project that already blocks its `.env` files.
   - Evidence. Same project file in all three arms: two deny entries of its own, one of them a harness entry text-for-text.
     - `envstar-before`, before step 1: `.env.example` was refused ("File is in a directory that is denied by your permission settings."). A rerun gave the same result. `secrets/x.txt` was refused and `plain.txt` returned its marker.
     - `envstar-append`, step 1 followed with the entries added at the end: the verify script printed `own 2 kept, harness 12 present, total 13`. `.env` and `secrets/x.txt` were refused. But `.env.example` returned `MARK=ENVSTAR_APPEND_EXAMPLE`, and a rerun gave the same. The project's own entry is still in the file, but it no longer refuses that file.
     - `envstar-prepend`, the same entries added at the start: `.env.example` was refused. This keeps the project's effect but breaks the harness's stated "with `.env.example` left readable" (security.md § Enforcement). The harness also tells agents to add variables to `.env.example` (`.claude/skills/17-gold-standards/SKILL.md:273`).
     - So, with such a project entry, the result depends on where the reader puts the entries. The text names no position and gives no warning.
   - Location: `.harness/README.md` § Starting a new project, step 1, the sentence "add each entry of the harness file's `permissions.deny` list that the project's own `permissions.deny` list lacks, and leave the rest of the project's file as it was."
   - Impact, inference: low. `.env.example` is meant to hold no secrets, and the harness's own `.gitignore` keeps it in git (`!.env.example`). No real secret file was reopened in any arm. `.env`, the project's other entry and the dummy secret stayed refused in every merged arm.
   - Suggested fix: one sentence in step 1 that speaks about the result, not about matching. For example: "Add them at the end of the list. The harness's list keeps `.env.example` readable even when one of the project's own entries refuses it; if the project wants it refused, leave out `Read(!**/.env.example)`."
     - Round 6's `noex` arm supports the second half: without that entry, `.env.example` was refused.
     - I did not walk the merged file without that entry.
   - Ruling the owner can overrule: I filed this as BUG because claim 3 fails for this case and nothing written says a project's own deny of `.env.example` should be overridden. If the owner holds that a readable `.env.example` is intended in every adopting project, this becomes INCREMENTAL. Per the decision record, a blocking fault in a new adoption case goes to the user, not to an eighth fix.

### Incremental notes

1. **A project file with no `permissions.deny` list.** The sentence assumes the list exists ("the project's own `permissions.deny` list lacks").
   - Arm `nodeny` had only `permissions.allow` and a `hooks` key. I created the list and added all 12 entries.
   - The verify script printed `rest kept, own 0 kept, harness 12 present, total 12`. `.env` was refused and `plain.txt` returned its marker.
   - So the obvious reading works. A few words such as "(create the list if there is none)" would remove the guess.
   - I did not test how the project's allow entry interacts with the deny list: Claude Code ignored the allow entry because the folder was untrusted.
2. **Sentence order (inference, no walk).** Step 1 says "Copy `.claude/`" before it says to keep an existing `settings.json`. A reader who copies the whole folder first has already overwritten the file. Writing "copy `.claude/` (but see below for `settings.json`)", or moving the caveat first, would close this.
3. **Newer harness over an older one (inference, no walk).** The step only adds entries. If a later harness drops or changes an entry, the old one stays in the project's file. Issue #20 ("Harness: an adoption and update procedure for files a project also edits", OPEN) covers this.
4. **"Parses" is not "applied" (inference).** The parse command checks the file is valid JSON (the plain text format the settings file uses). It does not check that the entries sit under `permissions.deny` or that Claude Code applies them. The text claims only "parses", which is accurate. The self-test in issue #20 would cover the rest.
   - Observed: run from a folder other than the repository root, the command prints an `ENOENT` error, so it fails loudly rather than silently.

Root-cause keys: merge-exemption-overrides-project-deny