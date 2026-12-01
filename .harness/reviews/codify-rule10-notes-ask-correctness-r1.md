# Correctness review — docs/codify-rule10-notes-ask round 1 — reviewed 7f498e6024ba3cb9fa366eaad2b37e8c2a727612

Verdict: NOT_CLEAR

## Review Report — codify-rule10-notes-ask, round 1, commit 7f498e6024ba3cb9fa366eaad2b37e8c2a727612, lens: correctness

**Checkout state.** At the start and at the end, `git rev-parse HEAD` printed `7f498e6024ba3cb9fa366eaad2b37e8c2a727612` and `git status --porcelain` printed nothing. I ran all test probes in `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r10n-r1-correctness/` (`$SP` below). That folder holds:
- a throwaway repository at `$SP/fake/proj`;
- its worktree at `$SP/fake/.proj-wt/feat`;
- a look-alike folder at `$SP/fake/proj-old`;
- a profile row reading `ports: 47391; compose project: r10nprobe; label: com.r10nprobe.test`.

I started eight dummy processes, each with the background option:

| Probe | PID | What it is |
| --- | --- | --- |
| A | 40442 | Server whose working folder is the project |
| B | 40468 | Idle process whose command line names the project, with dummy secrets |
| C | 40513 | Server in the `proj-old` look-alike folder |
| D | 40573 | Server elsewhere, on port 47391 (the profile's port) |
| E | 40607 | Server whose working folder is the worktree |
| F | 40668 | Process whose executable is named `claude`, in the project |
| G | 40782 | Process whose executable is named `tmux`, naming the project |
| H | 40886 | Process naming the project through the `/tmp/...` alias of `/private/tmp/...` |

### Findings

1. The secret scrub misses names the header says it covers
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: scrub-secret-names
   - Acceptance: NEW
   - Trigger: a leftover's command line holds a secret in an option or variable named like a password or key, but not with the exact spellings the pattern knows.
   - Evidence: probe B's listed line, from both the text and the `--json` output, read `... --token=*** postgres://***@db/x --client-secret *** DB_PASS=PROBESECRET4`. The value after `DB_PASS=` was printed unchanged.
     - Calling `scrubCommand` directly also returned these unchanged: `x --pass S2`, `mysql -uroot -pS3`, `x --key S5`, `x REDIS_PASS=S6`, `x --jwt S11`, and `curl -H "Authorization: Bearer S4" u`.
     - It did replace `MYSQL_PWD=`, `PGPASSWORD=`, `--api-key=` and `GITHUB_TOKEN=`.
     - The header (`find-leftovers.mjs:18-19`) promises to replace "options or variables named like a token, password or key". `--key` and `*_PASS` fit those words.
     - `/wrapup` copies this output into Open questions, so the secret ends up saved.
   - Location: `.harness/lib/leftovers.cjs` `SECRET_NAME` and `scrubCommand` (lines 48-54).
   - Suggested fix:
     - Widen the name pattern to cover `pass` as a whole name part (`DB_PASS`, `--pass`, `--requirepass`), `key` as an option name, and `jwt`/`bearer`.
     - Handle the attached `-p<value>` form for known clients, and `Authorization:` headers.
     - Add each of these cases to the "secrets in command lines are replaced" test.

2. The test that claims to cover "never lists a Claude Code session" cannot fail
   - Category: BUG
   - Severity: LOW
   - Root-cause key: claude-skip-test-vacuous
   - Acceptance: NEW
   - Trigger: someone removes or breaks the `comm === "claude"` skip.
   - Evidence:
     - In a `git archive` copy at `$SP/mut`, I deleted `if (comm.get(p.pid) === "claude") continue;` (`grep -c '"claude"'` then printed `0`). `node --test .harness/tests/leftovers.mjs` still reported `pass 7`, `fail 0`.
     - The mutation did reach live behavior: the mutated script run against the throwaway repository listed `40668` (probe F). The unmutated script does not list it.
     - Cause: in the fixture, pid 300 (the script) has parent 204 (claude). So pid 204 is hidden by the ancestor rule, never by the `claude` skip.
   - Location: `.harness/tests/leftovers.mjs` `fixture()` (lines 22-35) and the test "never lists a look-alike folder, a Claude Code session, or the script's own ancestors".
   - Suggested fix: add a `claude` process that is not an ancestor of the script (for example parent 1, command line naming `/home/u/app`, `comm` ending in `/MacOS/claude`). Assert it is not listed. Confirm the test goes red with the skip removed.

3. The user tutorial still says `/wrapup` does not look for leftovers
   - Category: BUG
   - Severity: LOW
   - Root-cause key: tutorial-wrapup-stale
   - Acceptance: NEW
   - Trigger: a user reads the tutorial row for ending a session.
   - Evidence: `docs/tutorial.md:296` says `/wrapup` "does not yet look for servers left by earlier sessions". `/wrapup` now runs `find-leftovers.mjs` (`.claude/commands/wrapup.md:47-51`). The diff does not touch the tutorial.
   - Location: `docs/tutorial.md:296`, its source `docs/build_tutorial.py:194`, and `docs/tutorial.pdf`.
   - Suggested fix: update the sentence in `build_tutorial.py`, for example "and lists servers left by earlier sessions, asking before stopping any". Then regenerate both the Markdown and the PDF.

4. `/ws` and `/wrapup` ask about every listed item, including ones Rule 10 says never to offer
   - Category: INCREMENTAL
   - Severity: MEDIUM
   - Root-cause key: leftover-offer-scope
   - Acceptance: NEW
   - Trigger: the script lists a match on the profile's port only, or a terminal host or Codex session whose command line names the project.
   - Evidence:
     - Rule 10 § Asking to stop says: "Never offer another project's process, a live Claude Code or Codex session, or a terminal host such as tmux or screen."
     - `ws.md:80-84` says to show "each process or container it lists ... with the question whether to stop it". `wrapup.md:47-51` says the same, adding a recommendation.
     - The script lists port matches marked "may be another project's" (probe D, 40573).
     - It listed the executable named `tmux` (probe G, 40782). It skips only the executable name `claude`.
     - Inference, not tested: a real tmux server keeps its starting arguments (for example `-c <folder>`), so it would be listed the same way.
     - Every path still asks the user before any stop, so no stop happens without the user.
   - Location: `.claude/commands/ws.md:80-84`, `.claude/commands/wrapup.md:47-51`, `.harness/lib/leftovers.cjs` `pickProcesses`.
   - Suggested fix: have the script mark terminal hosts (`tmux`, `screen`) and `codex`. Have `/ws` and `/wrapup` show port-only matches and marked items as information, not as a stop question.

5. Rule 10's process-id stop steps do not fit the script's output
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: leftover-pid-stop-procedure
   - Acceptance: NEW
   - Trigger: the user says yes to stopping a process the script listed.
   - Evidence:
     - Rule 10 § Asking to stop (not changed by the diff) says a process id "comes only from the user, or from a search the user asked for". It asks for a start time, and for a re-check that the start time and command still match. That re-check uses `ps -o lstart=,command=`.
     - The script prints elapsed time (`running 06:05`), a command with secrets replaced, and "folder unknown" for any process that is not listening (probes B and G).
     - The re-check therefore has no start time to compare against. Its command comparison fails whenever something was scrubbed.
   - Location: Rule 10 § Asking to stop; `find-leftovers.mjs:118-119`.
   - Suggested fix: print the start time (`lstart`). Add one sentence to § Asking to stop covering process ids the script listed.

6. A command line that names the project through a folder alias is missed
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: symlinked-path-alias
   - Acceptance: NEW
   - Trigger: a command line uses a symlinked alias of the project path, such as `/tmp` for `/private/tmp`.
   - Evidence: probe H (40886) was not listed. `extraRoots` adds only `realpath(main)`, never the alias forms.
   - Location: `.harness/lib/leftovers.cjs` `commandNamesTree` and `find-leftovers.mjs:61-62`.
   - Suggested fix: resolve path-like words in the command line before comparing, or note the gap in the header.

7. Podman containers are never listed, though Rule 10 now covers Podman
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: podman-containers-unlisted
   - Acceptance: NEW
   - Trigger: a computer with only Podman installed.
   - Evidence: the script runs only `docker ps` (`find-leftovers.mjs:101`). The "Not checked" line says "Docker not installed or not running", so the gap is reported, not silent.
   - Location: `find-leftovers.mjs:95-110`.
   - Suggested fix: also try `podman ps` with the same filters, or name Podman in the "Not checked" line.

### Checked and clean

- **Claim 1, apart from findings 1, 6 and 7.**
  - From `$SP/fake/proj` and from `$SP/fake/.proj-wt/feat`, the text outputs were identical (`diff` printed SAME_MAIN_WT). Both named the same main folder.
  - Listed: A and E (reason: "listens on a port and runs in this project's folders"), B (reason: "command line names this project's folders"; `--token`, URL password and `--client-secret` replaced), and D (reason: "listens on a port the project profile names (47391); may be another project's").
  - Not listed: C (look-alike folder) and F (`claude`).
  - A copy of the script placed inside the project, run through `sh -c "cd $SP/fake/proj && node …"`, listed neither itself nor that shell.
  - Exit codes:
    - The real repository, run from the main checkout and from this worktree, printed "None running." and a "Not checked" line for the unset profile row, with identical output (REAL_SAME).
    - Outside git: exit 2, "not inside a git repository".
    - With `ps` missing from the search path: exit 2.
    - With `lsof` missing: exit 0, with "Not checked: … `lsof` is not installed".
    - With a stub `docker`: both containers listed, the duplicate merged, exit 0.
  - Nothing was changed, and the review checkout stayed clean.
- **Claim 2, apart from finding 2.** Each single mutation was run in the throwaway copy. With no mutation, the suite reported pass 7, fail 0. Results:

  | Mutation | Tests failing |
  | --- | --- |
  | Working-folder match turned off | 2 |
  | Whole scrub turned off | 2 |
  | Option-name scrub removed | 1 |
  | URL scrub removed | 1 |
  | Variable scrub removed | 1 |
  | Look-alike check on working folder | 2 |
  | Look-alike check on command line | 2 |
  | Ancestor skip removed | 3 |
  | "may be another project's" marker removed | 1 |
  | "None running." removed | 1 |
  | Worktree folder dropped | 2 |

  This matches the commit's "fails two tests … fails one".
- **Claim 3, apart from findings 4 and 5.** Every place that mentions stopping a listed item requires the user's answer:
  - `ws.md` ("stopping any of them needs the user");
  - `wrapup.md` ("stop one only on the user's answer");
  - Rule 10 § Out of scope;
  - `autonomous-execution.md:162-166`.

  The dispatch text still gives dispatched agents no stop at all. Its new "ask it before starting a compose project" matches Rule 10's "ask the user first". "Marking as theirs the ids your own agents listed" matches Rule 10's "passes their ids up". The profile row's format matches `parseProfileRow`, and the test pins it.
- **Claim 4.** All four wording notes are in place:
  - `start-app-command-scope`: Rule 10 lines 312-313 and the dispatch text both say "including a recorded one … do not change it".
  - `detached-start-not-tracked`: "note it … as a server the user started" appears in both Rule 10 sentences, and `ws.md`/`wrapup.md` add "any server you asked the user to start (no task id; give its address)".
  - `docker-ps-daemon-down`: "if neither Docker nor Podman is installed, this check does not apply", which is wider than the suggested fix.
  - `bare-what-needs-user-xref`: now names `.harness/rules/autonomous-execution.md`.

  For #33, the code at `settings-deny.mjs:63-66` drops anything up to the last "@", lowercases, keeps the last two path parts, and compares them to the lowercased name. That matches the new wording in both `HARNESS-SOURCE.md` and the code comment.
- **Claim 5.**
  - `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest…" and exited 0.
  - `node --test ".harness/tests/*.mjs"` reported tests 133, pass 133, fail 0, skipped 0.
  - The commit body matches the diff, with one exception: its "replaces secrets in command lines" is only partly true (finding 1). It names no review finding or report.
  - `.github/workflows` does not exist, and the profile's Local CI parity row is `<unset>`, as the commit says.

**Probes left running.** I did not stop the eight probe processes. Rule 10 says a dispatched agent stops no background task, and I have no `TaskStop` tool. Their task ids, for the coordinator to stop: `bk1lcze6s` (A), `bs4p9m94w` (B), `b1rvms2hd` (C), `bdoi04z8y` (D), `bun7cdavq` (E), `bbcbwxslz` (F), `b3k2b6r67` (G), `bc7h8p7ks` (H). Each runs `node` or a symlink to `node` on `$SP/other/srv.js` or `$SP/other/idle.js`, inside `$SP`. B holds only the dummy values `PROBESECRET1` to `PROBESECRET4`.

### Code Example Validation (documentation reviews)
- Tested: 1 (the README usage line `[--json] [--root <main checkout>]`, run in both forms). Passing: 1. Failing: 0.
