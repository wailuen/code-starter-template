# Correctness review — docs/codify-stop-own-tasks-ask round 10 — reviewed 995f6e74bb20d209f43127a7821b35f64b9ad6ea
Verdict: CLEAR

## Review Report — codify-stop-own-tasks-ask, round 10, commit 995f6e74bb20d209f43127a7821b35f64b9ad6ea, lens: correctness

Scope read: `git diff ea677a3...HEAD` (the whole branch, one commit). Read in full: Rule 10 of `.claude/rules/worktree-isolation.md` (lines 290-394), its Enforcement lines 396-402 and MUST NOT line 410, and the rule's `scope: path-scoped` header (lines 1-11). Read the changed lines with their context in `.harness/rules/agent-delegation.md` (15-35), `.harness/rules/autonomous-execution.md` (150-180), `.claude/commands/ws.md`, `.claude/commands/wrapup.md`, `.claude/commands/sweep.md`, `.claude/commands/worktree.md`, `.harness/phases/prototype.md`, `docs/build_tutorial.py` and `docs/tutorial.md`. Also read `.harness/guides/project-profile.md` (section list, line 37) to check the cross-references.

This head's tree is the round-8 tree: `git rev-parse HEAD^{tree} d8155412^{tree}` printed `33b8841f0eab4ac98d711eee5c32cb3be0a8c9ca` twice. So the three INCREMENTAL items from round 8 are still in the text. They are reported again below under the same keys. I re-read each one against this head; I did not copy them over unchecked.

### Findings

1. A recorded start command with a detach flag can go two ways: ask the user, or drop the flag and run it in the background
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: the profile's "Start the app locally" command (`.harness/guides/project-profile.md:37`) is `docker compose up -d`, and a step needs the app.
   - Evidence: `.claude/rules/worktree-isolation.md:312-313`: "If a step needs a server that only such a command starts, ask the user to start it and, later, to stop it, as in Codex." The same server also starts as `docker compose up` under `run_in_background`, so a reader can decide it is not one that "only" a detaching command starts, and run the recorded command with `-d` removed. The dispatch text has the same open point: "if a step needs such a command, ask the coordinator" (`.harness/rules/agent-delegation.md:28-29`). Neither reading gives a stop without asking, because a container still needs the user (lines 295-296 and 326-332).
   - Location: Rule 10 § Starting (Claude Code), lines 312-313; `.harness/rules/agent-delegation.md:28-29`.
   - Suggested fix: line 312: "If a step needs such a command, including a recorded one such as a `docker compose up -d` start command, do not change it: ask the user to start it and, later, to stop it." Dispatch text: "if a step needs such a command, including a recorded one, ask the coordinator; do not change it."

2. A server the user started at the session's request is not listed by `/ws` or named by `/wrapup`
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: detached-start-not-tracked
   - Acceptance: NEW
   - Trigger: under lines 312-313 (or the Codex sentence at 316-317), the session asks the user to start a server; the session ends, or `/ws` runs, before the step is done.
   - Evidence: Rule 10 says "ask the user to start it and, later, to stop it" (lines 312-313) but not where that open request is kept. `.claude/commands/ws.md:74-76` lists "this session's background tasks and the task ids its agents listed, each numbered with its task id, command (secrets replaced) and folder". `.claude/commands/wrapup.md:45-47`: "Name anything left running on purpose under In-flight state, with its task id, command (secrets replaced) and folder." A server the user started has no task id, so neither list fits it. Inference: the "later, to stop it" request can be forgotten at the end of a session, and the server keeps its port.
   - Location: Rule 10 lines 312-317; `.claude/commands/ws.md:74-79`; `.claude/commands/wrapup.md:44-48`.
   - Suggested fix: Rule 10 line 313 and line 317: add "and note it, with its command, folder and address, as a server the user started". `ws.md` and `wrapup.md`: add "and any server you asked the user to start (no task id; give its address)".

3. The `docker ps -q` condition cannot hold on a computer without Docker installed
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: docker-ps-daemon-down
   - Acceptance: NEW
   - Trigger: Docker is not installed (for example Podman only, or no container tool). The coordinator wants to stop its own `npm run dev` task, whose scripts call no container tool.
   - Evidence: line 315 takes the list only "If Docker is installed". The stop condition, lines 329-332: "`docker ps -q` printed the same list at the start, once it was up and just before the stop (if it failed because Docker is not running, it failed the same way all three times). If you cannot tell, it is not this case." With Docker not installed the command was never run, and the exception covers only "not running". Read literally, the condition fails and every stop goes to the user, which is a question about something obvious. Fails safe. The tutorial tells users to open Docker Desktop (`docs/tutorial.md`, "Starting a new session" row), so most users have Docker installed.
   - Location: Rule 10, second must-hold bullet, lines 329-332.
   - Suggested fix: line 330: "(if Docker is not installed, this check does not apply; if it failed because Docker is not running, it failed the same way all three times)".

4. "§ What needs the user" at line 301 has no file name, and the nearest file named is the project profile, which has no such section
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: bare-what-needs-user-xref
   - Acceptance: NEW
   - Trigger: a reader follows the cross-reference in Rule 10 § Out of scope.
   - Evidence: lines 300-302: "they run as `.harness/guides/task-delivery.md` and `.harness/guides/project-profile.md` § Test infrastructure say, under § What needs the user exactly as before this rule existed." The section lives in `.harness/rules/autonomous-execution.md` (heading at line 35). `grep -n '^#' .harness/guides/project-profile.md` lists Identity, Commands, Release, Production, Test infrastructure, Configuration, Mechanical checks, with no "What needs the user". Line 337 of the same rule names the file in full. No unsafe action follows; the reader just has to guess the file. Not raised in earlier rounds (grep of the earlier reports for this sentence found it only quoted inside other findings).
   - Location: `.claude/rules/worktree-isolation.md:301`.
   - Suggested fix: "under `.harness/rules/autonomous-execution.md` § What needs the user exactly as before this rule existed."

### Checked and clean

- Step 0: `pwd` printed `/Users/wailuen/Development/.code-starter-template-wt/review-r10-correctness`; `git rev-parse HEAD` printed `995f6e74bb20d209f43127a7821b35f64b9ad6ea`.
- No wording lets an agent stop something it should ask about. The no-question stop (lines 319-332) needs the coordinator to hold the id, the step to be done, the user not using it (ask if unsure), the command to be the coordinator's own or one it named, and no container involved. The needs-the-user list (`autonomous-execution.md:167-172`) names every other stop and points back to Rule 10. Rule 10 lines 337-344 list the same cases. The MUST NOT line 410 agrees. The dispatch text gives dispatched agents no stop at all. Nested ids from a grandchild agent fail the "command the coordinator told the agent to run" condition, so they go to the user (safe side).
- Dispatch text: the paragraph at `.harness/rules/agent-delegation.md:26-33` matches the copy in my own dispatch prompt byte for byte after joining lines (`cmp` printed nothing, then DISPATCH_SAME). Control: adding one byte made `cmp` report a difference. Its "list each background task id still running" covers ids a middle agent received from its own agents, as Rule 10 lines 343-344 require. "Ask the coordinator" is clear enough for an agent whose only channel is its report: it stops and reports that it needs the command run.
- Test-step carve-out reads the same in all three places: Rule 10 lines 298-303, `autonomous-execution.md:170-172`, and the dispatch text ("run as the profile says").
- Rule 10's tool claims match the observations in the brief. "`TaskStop` was seen to stop a `sh -c` wrapper together with the server it started" (line 346); "`TaskStop` returns the command of the task it stopped" (line 334); `nc -z` exits 0 before and 1 after (lines 348-349); a dispatched agent stops nothing (no `TaskStop` tool was observed for agents); a reported id can be stopped by the coordinator (observed: the agent's server outlived it and the coordinator's `TaskStop` on its id stopped it). Untested points are labelled "not tested" or "assumed" (lines 316, 335-336, 347, 369).
- Cross-references resolve: `.harness/guides/project-profile.md` § Test infrastructure (line 69) and its "Start the app locally" row (line 37); `.claude/rules/security.md` § MUST NOT, "Redact secrets in review reports and receipts"; `.claude/commands/wrapup.md` § In-flight state (lines 29 and 82); Rule 8 for the worktree analogy. Rule 10 is path-scoped (lines 1-11), but every always-loaded or command file that needs it points to it: `autonomous-execution.md:169-170`, `ws.md:77`, `wrapup.md:44-45`, `sweep.md:103`, `worktree.md:87`, `prototype.md:133-134`.
- No other harness file gives conflicting start or stop instructions. `git grep -niP` over `.claude`, `.harness`, `AGENTS.md`, `CLAUDE.md` and `docs/tutorial.md` (excluding Rule 10, tests and libraries) for kill, pkill, killall, lsof, nohup, setsid, `run_in_background`, `TaskStop`, `compose up/down`, `docker run`, "stop the server/app" and "dev server" found only `agent-delegation.md:27` (the control: the dispatch text contains `nohup`) and `docs/tutorial.md:257` ("When you are done, say *Stop the app.*"), which is a user instruction and fits Rule 10 § Asking to stop.
- Tutorial: in a scratch `git archive` copy I deleted both `docs/tutorial.md` and `docs/tutorial.pdf`, ran `python3 -I docs/build_tutorial.py` (exit 0), and both were written again. The Markdown is byte-identical to the committed file (`cmp`, MD_SAME). The PDF text from `pdftotext` matches the committed PDF's text (`diff` empty, PDFTEXT_SAME), and the committed PDF contains the new sentence ("It also stops most background servers this session started that you are no longer using, asks before stopping anything else, and does not yet look for servers left by earlier sessions"). The row's "most" and "asks before stopping anything else" match Rule 10.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0. It checks adapter files against the manifest, not this rule's content.
- Out-of-scope items (finding leftovers from earlier sessions, a project-profile row, the test steps) are stated as decided and were not reported.
- I started no background task, stopped nothing and searched for no process in this review. The worktree was not written to.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only code block in the change is the Rule 10 DO/DO NOT block (lines 372-389). It is written in illustrative tool syntax (`Bash(run_in_background: …)`, `TaskStop(…)`) and cannot run as written. I checked its steps against the prose instead: the three `docker ps -q` calls match lines 315 and 329-331, and the two `nc -z` calls match lines 348-349.
