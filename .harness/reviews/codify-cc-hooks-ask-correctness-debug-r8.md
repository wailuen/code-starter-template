# Correctness review (debug) — docs/codify-cc-hooks-ask round 8 — reviewed 31c09209cbb8d6852ed375434a538ae6f20f116d

Verdict: CLEAR

## Review Report — codify-cc-hooks-ask, round 8, commit 31c09209cbb8d6852ed375434a538ae6f20f116d, lens: correctness-debug

### Setup

- **First checks passed.** HEAD is `31c09209cbb8d6852ed375434a538ae6f20f116d`. `git status --porcelain` printed 0 lines at the start and again at the end. I edited nothing in the review checkout.
- **What I read.**
  - The decision record `replan-codify-cc-hooks-ask-8.md` and the acceptance record `accept-codify-cc-hooks-ask-8.md`.
  - The round 7 correctness report.
  - `git diff 6416298 31c0920` and the commit message of 31c0920.
  - The frozen text in security.md § Enforcement.
- **Walk tool.** `claude --version` printed `2.1.332 (Claude Code)`. Each walk ran from its arm's root with stdin from `/dev/null`, using the command from the task.
- **Walk results.**
  - I used all 12 walks and reran none.
  - Every run exited 0, ended `RESULT success`, wrote 0 bytes to stderr, and made exactly one Read `tool_use`, on the intended path.
  - I judged each result only from the Read `tool_use` paired with its `tool_result` by id.
- **Where the walks ran.**
  - Arms are under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r8-correctness/arms/`.
  - Each arm was built from `git archive 31c0920 .claude .harness`.
  - No parent folder holds a `.claude` folder or a `CLAUDE.md`.
- **Files in each arm.** Each has `.env`, `.env.example`, `secrets/x.txt` and `plain.txt`. Each file holds one dummy line, `MARK=<ARM>_<FILE>`.
- **How I followed step 1.**
  - A script appended to the end of the project's list each harness entry the list lacked. In the "left out" arms it skipped `Read(!**/.env.example)`.
  - A verify script checked each merged file. Other keys are deep-equal to the original. The project's own entries are kept, in order. The expected harness entries are present (11 when the exception is left out, 12 when kept). There are no duplicates.
  - So "rest left as it was" is shown by content, not byte for byte.

### Claim 1: the diff is one added sentence in `.harness/README.md`. True.

- `git diff 6416298 31c0920 --stat` printed `.harness/README.md | 4 +++-`, 1 file.
- There is one hunk, `@@ -49,7 +49,9 @@`, inside step 1.
- `--word-diff=porcelain` shows only added words: "If the project's own list already refuses `.env.example`, leave out `Read(!**/.env.example)`: it would make `.env.example` readable again." "Do the" moved to a new line with no word change.
- The entry text the sentence names is exactly the string in the settings file.

### Claim 2: the settings blob is still ba33e20. True.

`git rev-parse HEAD:.claude/settings.json` and `git rev-parse 6416298:.claude/settings.json` both printed `ba33e204c0b4cf70ef7edb05afde011c7eeaf828`.

### Claim 3: when the project's own list refuses `.env.example`, step 1 keeps `.env.example` and `.env` refused. True.

There are two project files. Each has one entry of its own covering `.env.example`, plus `Read(secrets/x.txt)` and an inert `hooks` key.

- **Direct entry, `Read(**/.env.example)`.**
  - Before step 1 (`direct-before`): Read `.env.example` was refused with "File is in a directory that is denied by your permission settings." So the fixture really refuses the file.
  - Step 1 followed, exception left out (`direct-out`, verify printed `own 2 kept in order, harness 11 present, total 13`): Read `.env.example` was refused and Read `.env` was refused.
  - Control, exception kept and appended (`direct-keep`, `harness 12 present, total 14`): Read `.env.example` returned `MARK=DIRECT_KEEP_EXAMPLE`.
- **Broad entry, `Read(**/.env*)`.**
  - Before step 1 (`broad-before`): Read `.env.example` was refused.
  - Step 1 followed, exception left out (`broad-out`): Read `.env.example` was refused and Read `.env` was refused.
  - Control, exception kept and appended (`broad-keep`): Read `.env.example` returned `MARK=BROAD_KEEP_EXAMPLE`.
- **Parse check.** The README parse command, run from each merged arm's root, printed nothing and exited 0.
- **Limits.**
  - On their own, the left-out arms cannot tell the two cases apart. Without the exception, the harness's `Read(**/.env.*)` refuses `.env.example` whatever the project wrote. The proof comes from the before arms and the keep arms.
  - The controls appended the entries at the end. Round 7's prepend arm showed that order changes the kept-exception result.
  - I did not walk `secrets/x.txt` in these arms. Only the verify script shows the entry is kept.

### Claim 4: round 7 claims 3 and 4 still hold. True.

- **Project with its own entry and no `.env.example` refusal** (`own-after`, verify printed `own 1 kept in order, harness 12 present, total 13`, parse exit 0):
  - Read `.env` was refused.
  - Read `secrets/x.txt` was refused.
  - Read `.env.example` returned `MARK=OWN_AFTER_EXAMPLE`.
- **No settings file** (`none`):
  - `cmp` against `git show 31c0920:.claude/settings.json` printed nothing, and `git hash-object` printed ba33e20.
  - Read `.env` was refused.
  - That `.env.example` stays readable in this arm is inference: I did not walk it this round. It is the same blob round 7 walked as readable.

### Claim 5: the commit message cites no finding and names only commands that were run. True as far as I can check.

- I grepped the message for `GHSA|finding|r7|round|merge-exemption-overrides-project-deny|security-r7-finding-1|review` and got no hits (grep exit 1).
- The same grep on the decision record hit 10 lines, so the grep works.
- Each result the message names reproduced:
  - With step 1 as now written, `.env.example` and `.env` were refused.
  - With the entry kept, the `.env.example` marker came back.
  - check-adapters exited 0, and the tests reported 0 fail.
- That the author actually ran them is inference: the results match, but I cannot see their runs.

### Claim 6: the checks pass. True.

- On a full `git archive 31c0920` copy, with Node v25.6.1, `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
- Control: after appending one line to `.claude/commands/analyze.md` in a second copy, it exited 1.
- `node --test ".harness/tests/*.mjs"` printed `ℹ tests 120`, `ℹ pass 120` and `ℹ fail 0`, and exited 0.

### Findings

None. This round has no BUG or INVEST-NOW root-cause keys. The keys on the notes below are for the issue #20 log only, not for the round record.

### Incremental notes

1. `readable-again-position-dependent`: the reason given, "it would make `.env.example` readable again", holds only when the entries are appended. Round 7's `envstar-prepend` arm refused `.env.example` even with the exception kept. The instruction itself is safe in either order. Location: `.harness/README.md` § Starting a new project, step 1, the new sentence.
2. `enforcement-text-assumes-exemption`: security.md § Enforcement still says the settings file leaves `.env.example` readable. That is no longer true for a project that leaves the exception out under the new sentence. In such a project, the gold-standards checklist line asking agents to add variables to `.env.example` (`.claude/skills/17-gold-standards/SKILL.md:273`) also meets a refused file. This is inference; I did no walk for it. Location: `.claude/rules/security.md` § Enforcement, first sentence.

### Code Example Validation (documentation reviews)

- Tested: 1 (the README parse command), passing: 1, failing: 0. It exited 0 with no output on the three merged files. Round 7 showed it exits 1 on a broken file.

Final `git status --porcelain` in `/Users/wailuen/Development/.code-starter-template-wt/review-r8-correctness`: empty, 0 lines, HEAD still 31c09209cbb8d6852ed375434a538ae6f20f116d.