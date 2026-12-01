# Correctness review — docs/codify-rule10-notes-ask round 2 — reviewed 26d1c204395be28b3d02c1f67b1f0ff77ccc8b20

Verdict: NOT_CLEAR

## Review Report — codify-rule10-notes-ask, round 2, commit 26d1c204395be28b3d02c1f67b1f0ff77ccc8b20, lens: correctness

**Checkout state.** At the start and at the end, `git rev-parse HEAD` printed `26d1c204395be28b3d02c1f67b1f0ff77ccc8b20` and `git status --porcelain` printed nothing.

**Setup.** All probes ran under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r10n-r2-correctness/` (`$SP` below). That folder holds:
- a throwaway repository at `$SP/fake/proj`, whose profile row reads `ports: 47392; compose project: r10nprobe2; label: com.r10nprobe2.test`;
- its worktree at `$SP/fake/.proj-wt/feat`;
- a look-alike folder at `$SP/fake/proj-old`;
- a second folder, `$SP/portsonly`, whose profile row names ports only.

**Main list.** I ran inside a Claude Code session, so every probe I started appeared under "Started by a … session". I did not detach any process. I judged the main list from three sources:
- the `--json` output, whose `why` fields use the same selection logic for both lists;
- direct calls to `pickProcesses`;
- a read-only `--root /` run, which shows the main-list line format.

### Findings

1. The container check is skipped silently when neither `docker` nor `podman` is on the search path
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: container-check-silent-skip
   - Acceptance: NEW
   - Trigger: the profile row names a compose project or label, but the `docker` command is not on the search path (for example, Docker Desktop is installed but the session's search path lacks `/usr/local/bin`). Neither is `podman`.
   - Evidence:
     - I ran `cd $SP/fake/proj && PATH=$SP/pathnodocker node find-leftovers.mjs --json`, with `git`, `ps`, `lsof`, `id` and `node` linked in and no `docker`. It printed `notChecked: [] containers: 0`.
     - On this machine `~/.docker/run/docker.sock` and `/var/run/docker.sock` both exist.
     - Rule 10 § Starting now counts such a socket as "Docker … installed".
     - The script header (lines 26-28) says no Docker "is printed under 'Not checked', never skipped silently".
     - Cause: on `ENOENT`, the loop at `find-leftovers.mjs:109-114` just runs `continue` for both tools, with no note.
   - Location: `.harness/bin/find-leftovers.mjs`, the container loop (lines 104-126).
   - Suggested fix: when the row names containers and neither tool's command was found, add `containers: neither docker nor podman was found` to Not checked. Add a test that runs the script with a search path that has no `docker`.

2. The process-kind checks hide real leftovers and offer editors
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: process-kind-classification
   - Acceptance: NEW
   - Trigger: any of the three cases below.
   - Evidence:
     - **(a) Editors are matched by lowercase name only.** On macOS the editor's program is `Visual Studio Code.app/Contents/MacOS/Code` (`ls` of that folder printed `Code`), and Cursor's is `Cursor`. `NEVER_OFFER` is a case-sensitive set of lowercase names. `neverOffered(".../MacOS/Code", ...)` and `neverOffered(".../MacOS/Cursor", ...)` both returned `false`. Through `pickProcesses`, both editors landed in the main list with `underSession: null`, so `/ws` would ask whether to stop them. The test passes only because its fixture uses a lowercase `.../MacOS/code`, which does not exist on macOS. This also makes the commit's "leaves out … editors" claim untrue on macOS.
     - **(b) A shell running a script counts as an interactive shell.** Probe H, `/bin/bash ../../other/loop.sh` (pid 18979, working folder inside the project), is not listed at all. Only its child `sleep 30` (18981) is listed, and that child's process id changes every 30 seconds, so Rule 10's start-time re-check can never match it. `neverOffered` also returned `true` for `/bin/bash scripts/dev.sh` and for `bash -lc npm run dev`. The check treats any shell without a separate ` -c ` as interactive. This breaks claim 2's "any of the user's processes whose working folder is inside them". It also misses the "wait loop" that Rule 10 names.
     - **(c) The session pattern matches folder names.** `SESSION` matches `/codex/` and `/claude-code/` anywhere in the first two words. `neverOffered("node", "node /Users/x/codex/server.js")` returned `true`. With `main=/home/u/codex`, a server whose working folder is that project gave `[]`, so the script would print "None running." with a server running.
   - Location: `.harness/lib/leftovers.cjs`, `SESSION`, `NEVER_OFFER`, `SHELLS`, `neverOffered` (lines 114-126); `.harness/tests/leftovers.mjs`, test "sessions, terminal hosts, editors …".
   - Suggested fix:
     - Compare program names without regard to case, and add the macOS app names (`Code`, `Cursor`, `Electron` under an editor's `.app`, and the editor's `Helper` processes).
     - Treat a shell as interactive only when it runs no script and no command: no `-c` in any flag group, and no argument that is not an option.
     - Match session paths only against the program, the `comm` value, or a known install path, not any folder name.
     - Add each case to the tests and confirm each test fails before the fix.

3. INCREMENTAL notes, one line each:
   - Untested alias (`private-alias-untested`): dropping the `/private` alias in `find-leftovers.mjs:68` leaves the suite at pass 9, fail 0. Live, the alias works: probe C is listed, and with the mutation it is not.
   - Untested note (`no-container-row-note-untested`): removing the "names no compose project or label" note leaves the suite at pass 9, fail 0. Live, it prints correctly for `$SP/portsonly`.
   - Session section lines (`session-section-fields`): its text lines print no start time and no "may be another project's" marker. The `--json` output has both. Probe D, a port-only match, reads like a project process there.
   - Rule 10 wording (`rule10-never-offer-list`): Rule 10 § Asking to stop's "never offer" sentence names no editors or interactive shells. The script comment cites that sentence for them, and `/ws` and `/wrapup` defer to that sentence.
   - Pipeline neighbours (`pipeline-sibling-listed`): another command in the same pipeline as the script is listed (`tail -4`, pid 19520). It shows only in the session section today.

### Claim 1: round 1 findings
- **`scrub-secret-names`: fixed.** Every round 1 example is now replaced: `x --pass ***`, `mysql -u*** -p***`, `x --key ***`, `x REDIS_PASS=***`, `x --jwt ***`, `curl -H *** Bearer *** u` and `DB_PASS=***`. Live probe C printed `--password *** DB_PASS=***`. A plain word with no option before it (`node s.js SECRETVALUE`, `-- SECRETVALUE`) still shows, as the header and `/ws`, `/wrapup` and the README now say.
- **`claude-skip-test-vacuous`: fixed.** Pid 206 has parent 1. Removing the session check fails 3 tests.
- **`tutorial-wrapup-stale`: fixed** in `build_tutorial.py:194`, in `tutorial.md:296`, and in the PDF (its text shows "lists servers and containers left by earlier sessions"; "does not yet look" appears 0 times).
- **Round 1 INCREMENTAL notes, all addressed:**
  - `leftover-offer-scope`: `/ws` and `/wrapup` now show those items as information only.
  - `leftover-pid-stop-procedure`: the start time is printed, and Rule 10 now has a sentence for processes the script listed.
  - `symlinked-path-alias`: the `/private` alias is handled. Other symlink aliases are still not.
  - `podman-containers-unlisted`: `podman ps` is now tried.

### Claim 2: the script in throwaway setups
- **Run from the main checkout and from the worktree:** the outputs were identical (`diff` printed SAME) and the exit code was 0. On the real repository, both runs gave the same lines apart from process lines; the session section held only that session's helper processes.
- **Listed, all in the session section as expected, with reasons:**
  - A (in the project folder, listening): "runs in this project's folders".
  - B (worktree folder, not listening): same reason.
  - C (`/tmp` alias on its command line): "command line names this project's folders".
  - D (profile port): "… (47392); may be another project's".
  - Each had a real start time, for example `Tue 1 Dec 17:12:19 2026`.
- **Not listed:**
  - E (look-alike folder);
  - F (program named `tmux`);
  - G (program named `claude`);
  - the script itself and its parent shell.
  - H was also not listed, which is wrong (finding 2b).
- **Main-list line,** from the `--root /` run: `- process 115, started Tue 1 Dec 12:59:40 2026 (running 04:21:18), folder / (runs in this project's folders): …`.
- **"None running."** printed for `$SP/portsonly`. With only session items, the script printed "Nothing to offer for a stop." instead.
- **Not checked** listed the stopped Docker daemon, and the ports-only row's missing containers. It did not list the case with no `docker` on the search path (finding 1).

### Claim 3: the new tests can fail
I mutated a `git archive` copy at `$SP/mut`. Unmutated, the suite reported pass 9, fail 0.

| Mutation | Tests failing |
| --- | --- |
| Scrub off in `pickProcesses` | 2 |
| `scrubCommand` returns its input | 2 |
| Option-value scrub removed | 1 |
| Authorization-word scrub removed | 1 |
| Session check removed | 3 |
| `neverOffered` call removed | 2 |
| Working-folder match off | 2 |
| Session-ancestor detection off | 1 |
| Never-offer name list removed | 1 |
| Start time dropped | 1 |
| "None running." printed even with session items | 1 |

The blind spots are finding 2a and the two untested notes above.

### Claim 4: the documents agree with each other and the script
These agree with each other: `/ws`, `/wrapup`, Rule 10 (§ Out of scope, § Starting, § After a stop, § Asking to stop), the dispatch text (now adds "docker compose run" and starts through package scripts or make targets) and the README row.

Every path still needs the user before any stop:
- `ws.md`: "Stopping any of them needs the user".
- `wrapup.md`: "stop one only on the user's answer".
- Rule 10: a listed process counts as a search only "once the user asks about it", then the start time and command are re-read, then the plain `kill` signal goes to that one process id.

Dispatched agents still stop nothing and search for nothing. The one mismatch is the socket wording (finding 1).

### Claim 5: commit messages and checks
- `node .harness/bin/check-adapters.mjs` exited 0.
- `node --test ".harness/tests/*.mjs"` reported tests 135, pass 135, fail 0, skipped 0.
- The messages name no review finding or report. The claims "29 secret shapes", "fails three tests" and "keeps partial lsof output" match the diff (before, only the working-folder search kept partial output). The "leaves out … editors" claim is not delivered on macOS (finding 2a).

### Checked and clean
- `.harness/lib/leftovers.cjs`, `.harness/bin/find-leftovers.mjs`, `.harness/tests/leftovers.mjs`, `.claude/commands/ws.md`, `.claude/commands/wrapup.md`, `.claude/rules/worktree-isolation.md` Rule 10, `.harness/rules/agent-delegation.md`, `.harness/README.md`, `docs/build_tutorial.py`, `docs/tutorial.md`.

### Code Example Validation (documentation reviews)
- Tested: 2 (the README usage line, in its `--json` and `--root` forms). Passing: 2. Failing: 0.

**Probes left running.** I could not stop the eight probes myself, so the coordinator needs to stop them. All are under `$SP`:

| Task id | Probe | Process id | Command |
| --- | --- | --- | --- |
| `bh96dw3g1` | A | 17784 | `cd fake/proj && exec node ../../other/srv.js 0` |
| `bywhump7l` | B | 17996 | `cd fake/.proj-wt/feat && exec node ../../../other/idle.js` |
| `b7whhq7m0` | C | 18191 | `cd other && exec node idle.js /tmp/…/r10n-r2-correctness/fake/proj/x --password <dummy> DB_PASS=<dummy>` |
| `bd3eyet74` | D | 18387 | `cd other && exec node srv.js 47392` |
| `biy0w5e6i` | E | 18594 | `cd fake/proj-old && exec node ../../other/srv.js 0` |
| `bhwji8yt4` | F | 18784 | `cd fake/proj && exec ../../bin/tmux ../../other/idle.js` |
| `b5yeccua6` | G | 18918 | `cd fake/proj && exec ../../bin/claude ../../other/idle.js` |
| `b90x7jis6` | H | 18979 | `cd fake/proj && exec /bin/bash ../../other/loop.sh` (its `sleep 30` child restarts every 30 seconds) |

Probe C's two values are dummies (`PROBESECRET2`, `PROBESECRET3`).
