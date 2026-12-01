# Correctness review — docs/codify-rule10-notes-ask round 3 — reviewed e70e27b250154e7424dace0b0f689266cadb94c0

Verdict: NOT_CLEAR

## Review Report — codify-rule10-notes-ask, round 3, commit e70e27b250154e7424dace0b0f689266cadb94c0, lens: correctness

**Checkout state.** I checked the review checkout at the start and at the end. Both times, `git rev-parse HEAD` printed `e70e27b250154e7424dace0b0f689266cadb94c0` and `git status --porcelain` printed nothing.

**Where the probes ran.** `$SP` below means `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r10n-r3-correctness`. It holds:
- `$SP/mut`: a `git archive` copy of e70e27b.
- `$SP/old`: a copy of the round 2 code at 26d1c20, used for comparison.
- `$SP/fake/proj`: a throwaway repository whose profile row is `ports: 47394; compose project: r10nprobe3`.
- `$SP/codex`: a project folder named `codex`.

### Findings

1. **The npm-installed Codex launcher is now offered for a stop. Round 2 hid it.**
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: process-kind-classification
   - Acceptance: NEW. This breaks claim 1(b) ("sessions recognised by program or install path") and claim 4 (round 2 behaviour kept).
   - Trigger: the user runs Codex installed through npm, with its working folder inside the project. This is the install on this machine: `/opt/homebrew/bin/codex -> ../lib/node_modules/@openai/codex/bin/codex.js`, which starts with `#!/usr/bin/env node`. So `ps` shows the launcher as `node /opt/homebrew/bin/codex`.
   - What the launcher does: it stays running and passes stop signals on to Codex. From `codex.js` lines 241-264: `const child = spawn(binaryPath, …)`, then `["SIGINT", "SIGTERM", "SIGHUP"].forEach(…)`, which calls `child.kill(signal)`. So the plain `kill <pid>` that Rule 10 allows would end the live Codex session.
   - Why the new code misses it:
     - The program-name check tests only the program (`node`) and the first word (`node`).
     - The install-path check needs `@anthropic-ai/claude-code`, `@openai/codex`, `/claude/versions/` or `/Claude.app/Contents/` in a word. None of these appears in `/opt/homebrew/bin/codex`.
     - Round 2's pattern tested the first two words for `(^|\/)codex(\s|$)`, so it matched.
   - Evidence 1, `neverOffered` at e70e27b compared with 26d1c20:
     - `new false old true | node /opt/homebrew/bin/codex`
     - `new false old true | node /Users/u/.npm-global/bin/codex exec x`
   - Evidence 2, a `pickProcesses` fixture: shell 60 runs `node /opt/homebrew/bin/codex` (pid 70), which runs the native `codex` (pid 71), which runs `npm run dev` (pid 72). All have working folder `/home/u/app`.
     - At 26d1c20 the main list was `[{"pid":72,"underSession":71}]`.
     - At e70e27b it was `[{"pid":70,"underSession":null,"command":"node /opt/homebrew/bin/codex"}, {"pid":72,"underSession":71}]`.
     - So `/ws` would ask the user whether to stop the live Codex launcher.
   - Evidence 3, a live run with probe T5 (`node ../../fakebin/codex`, a node-shebang script named `codex`):
     - 26d1c20 left it out completely.
     - e70e27b lists it as `14848 … node ../../fakebin/codex`. It sits in the session section only because I started it from this session.
   - Same mechanism, an interactive shell (my inference, medium confidence): `bash --init-file <file>` and `bash --rcfile <file>` changed from hidden to offered. For example, `neverOffered("/bin/bash", "/bin/bash --init-file /x/shellIntegration-bash.sh")` is true at 26d1c20 and false at e70e27b. I believe the VS Code terminal starts bash this way for its shell integration, so a user's open editor terminal in the project folder would be offered. I could not confirm VS Code's exact command line on this machine.
   - Same mechanism, unchanged since round 2 and not a regression: `npm exec @anthropic-ai/claude-code@latest` and `npm exec @openai/codex@latest` still return false. A versioned `npx` session parent is therefore offered. I confirmed that npm uses `npm exec <spec as typed>` as its process title: a local `npm exec ./npxpkg` showed the command `npm exec ./npxpkg`. I did not use the `node …/bin/claude` cases as evidence, because I could not check what `ps` shows for a real npm-installed Claude Code.
   - Location: `.harness/lib/leftovers.cjs`, `isSession`, `SESSION_PROGRAM` and `SESSION_PATH` (lines about 117-126), and `isInteractiveShell`.
   - Suggested fix:
     - When the program is `node` (or `bun`, `deno`), also test the base name of its script word (`words[1]` after options) against `SESSION_PROGRAM`.
     - Let `SESSION_PATH` accept a trailing `@<version>` (`@openai/codex(@[^/\s]*)?(\/|$)`, and the same for claude-code).
     - Count `--init-file`, `--rcfile` and `-o <opt>` as options that take a value, not as a script.
     - Add `node /opt/homebrew/bin/codex`, `npm exec @openai/codex@latest` and `bash --init-file x` to the tests. Confirm each test fails before the fix.

2. **INCREMENTAL notes, one line each:**
   - `case-insensitive-name-untested`: removing `.toLowerCase()` alone leaves the suite at pass 13, fail 0, because `EDITOR_APP` covers the same fixtures. The behaviour is correct live.
   - `session-first-word-untested`: turning off the program check on the first word passes 13/13. It only matters when a process renames its own title.
   - `session-section-start-time-untested`: dropping `started` from the session section passes 13/13.
   - `lstart-spacing-untested`: bringing back the collapsed spaces in start times passes 13/13, though Rule 10's re-read compares against the raw `ps` text.
   - `script-shell-command-scrubbed`: the probe T2 line reads `/bin/bash -l*** *** 530; true`, so a listed script shell often cannot be told apart.
   - `stdin-shell-hidden`: `bash` or `bash -s` reading a piped script still counts as interactive and is hidden.
   - `pipeline-sibling-listed` (from round 2, still open and still small): `tail -3` and `sed …` from the caller's pipeline appear in the session section.
   - `terminal-apps-unlisted`: iTerm2 and Terminal.app are not in `NEVER_OFFER`. Their working folder is normally `/`, so they are not listed.

### Claim 1: the two round 2 BUGs
- **(a) `container-check-silent-skip`: fixed.**
  - I ran `cd $SP/fake/proj && PATH=$SP/pathnodocker node …/find-leftovers.mjs`. That search path held only git, ps, lsof, id and node.
  - It printed "Not checked: - containers: neither `docker` nor `podman` was found on the search path" and exited 0. The `--json` `notChecked` field held the same line.
  - With the normal search path, it printed "`docker ps` did not run (not running?)", because Docker is installed but its daemon is stopped.
- **(b) `process-kind-classification`: partly fixed** (see finding 1). Each case below was checked by a direct call, and the live ones by probes.
  - Returns true, as claimed:
    - `.../MacOS/Code`, `.../MacOS/Electron`, `.../MacOS/Cursor`, Code Helper (Renderer) and Cursor Helper (Plugin);
    - `node …/@anthropic-ai/claude-code/cli.js` and `npm exec @anthropic-ai/claude-code`;
    - `claude` and Homebrew `codex` as the program;
    - `tmux: server`, `SCREEN`, ghostty;
    - `-zsh`, `zsh -il`, `bash --login`.
  - Returns false, as claimed:
    - `bash scripts/dev.sh`, `bash -lc …`, `sh -ec …`, `bash -x ./loop.sh`;
    - `node /Users/x/codex/server.js` and `node /Users/x/claude-code/server.js`;
    - `/Users/x/claude-code/bin/server`.
  - Live, the fake editor T4 (`…/Visual Studio Code.app/Contents/MacOS/Code`, running in the project) was not listed.
  - Live, T1 `bash loop.sh`, T2 `bash -lc` and T3 (the `codex` project's server) were listed.
  - Live, the fake session T6 was hidden, and its child `/bin/sleep 520` was listed "under session process 14874".

### Claim 2: round 2 INCREMENTAL notes
- `private-alias-untested`: addressed. Dropping the short `/private` path fails 1 test.
- `no-container-row-note-untested`: addressed. Removing the note fails 1 test.
- `session-section-fields`: addressed. Its lines now show the start time, ports and reason, including "may be another project's". The start time itself is untested (note above).
- `rule10-never-offer-list`: addressed. Rule 10 now names "an editor, or an interactive shell".
- `pipeline-sibling-listed`: not addressed, still small.

### Claim 3: the new tests can fail
I mutated a throwaway copy of e70e27b in `$SP/mutwork`. Unmutated, the suite reported pass 13, fail 0.

| Mutation | Result |
| --- | --- |
| Any shell counts as interactive | 1 test fails |
| Round 2 shell rule brought back | 1 test fails |
| Case-insensitive editor match: `EDITOR_APP` removed | 1 test fails |
| Case-insensitive editor match: `EDITOR_APP` and lowercasing both removed | 1 test fails |
| Case-insensitive editor match: lowercasing removed alone | passes (note above) |
| Case-insensitive editor match: `EDITOR_APP` made case-sensitive | passes, because the fixtures match its case anyway |
| Not-found note removed | 1 test fails |
| Session path tested on the program only | 1 test fails |
| Folder names count as sessions again | 1 test fails |
| Container marker removed | 1 test fails |
| "None running." printed always | 1 test fails |
| Only a bare `-c` counts as a command | passes; this is not a gap, because a `-lc` is always followed by a command word |

### Claim 4: round 2 behaviour kept
- Kept, checked live:
  - listing by command line and by folder;
  - the session section;
  - "Nothing to offer for a stop." with only session items;
  - "None running." with nothing at all;
  - the scrub (URL after an option is now replaced whole; the 29-shape test still passes);
  - start times, now printed exactly as `ps` prints them.
- Broken: session recognition for node-launched session programs (finding 1).
- Stopping still needs the user. The diff adds no stop command; the only match for a stop command in the added lines is `k.kill()` in a test's cleanup. `ws.md` keeps "Stopping any of them needs the user (Rule 10)".

### Claim 5: commit message and checks
- `node .harness/bin/check-adapters.mjs` exited 0.
- `node --test ".harness/tests/*.mjs"` reported tests 139, pass 139, fail 0, skipped 0.
- The message names no review finding. Its claims match the diff, except that "Sessions are now recognised by their program" does not hold for npm launchers (finding 1).

### Checked and clean
- I read `git diff 26d1c20 e70e27b` in full, plus `.harness/bin/find-leftovers.mjs` lines 30-155 and `.harness/lib/leftovers.cjs` at e70e27b.

### Code Example Validation (documentation reviews)
- Tested: 1 (the README usage line, in its `--root` and `--json` forms). Passing: 1. Failing: 0.

### Probes started
All were started with the background option, from `$SP` subfolders. All end on their own within about 9 minutes.

| Task id | Probe | Command |
| --- | --- | --- |
| `bdq4dbrwn` | T1 | `cd fake/proj && exec /bin/bash ../../other/loop.sh` (pid 14620; it starts `sleep 5` children for about 9 minutes) |
| `bvbf2ox69` | T2 | `cd fake/proj && exec /bin/bash -lc 'sleep 530; true'` (pid 14677; child `sleep 530`, pid 14696) |
| `b6v9wg89g` | T3 | `cd codex && exec node $SP/codex/srv.js` (pid 14709) |
| `bim69qj6t` | T4 | `cd fake/proj && exec "../../apps/Visual Studio Code.app/Contents/MacOS/Code" 530` (pid 14783; an ad-hoc signed copy of `/bin/sleep`) |
| `b3tflchee` | T5 | `cd fake/proj && exec ../../fakebin/codex` (pid 14848; a node-shebang idle script) |
| `b0t09ez5a` | T6 | `cd fake/proj && exec node ../../nm/@anthropic-ai/claude-code/cli.js $SP/fake/proj` (pid 14874; child `/bin/sleep 520`, pid 14894) |
