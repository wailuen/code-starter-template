# Correctness review — docs/codify-stop-own-tasks-ask round 8 — reviewed d8155412f3ae5fe330cfaff065d6c424db9aaa17
Verdict: CLEAR

## Review Report — codify-stop-own-tasks-ask, round 8, commit d8155412f3ae5fe330cfaff065d6c424db9aaa17, lens: correctness

Scope read: `git diff ea677a3...HEAD` (whole branch) and `git diff 4fc2cfa HEAD` (this round). Read in full: Rule 10 of `.claude/rules/worktree-isolation.md` (lines 290-394) plus its MUST NOT line 410; the changed lines and their context in `.harness/rules/agent-delegation.md`, `.harness/rules/autonomous-execution.md`, `.claude/commands/{ws,wrapup,sweep,worktree}.md`, `.harness/phases/prototype.md`, `docs/build_tutorial.py`, `docs/tutorial.md`. I also read the places that assume someone starts the app: `.harness/guides/project-profile.md:37`, `.claude/agents/testing/testing-specialist.md:82-83`, `.harness/rules/e2e-god-mode.md:119`, `docs/tutorial.md:257`.

### Earlier keys (round 7 correctness), disposition at this head

- `start-app-command-scope`: the round-7 conflict is fixed. There is no allowance left next to the "never". Line 310 now reads "never with `&`, `nohup`, `setsid`, a detach flag such as `docker … -d`, or another command that returns while what it started keeps running". The unqualified DO NOT entry `docker compose up -d` (line 384) now agrees with it. One small part is still open: finding 1.
- `detached-start-not-tracked`: partly fixed. The agent no longer runs a start that leaves no task id. The user does, at lines 312-313: "ask the user to start it and, later, to stop it". What is left is finding 2.
- `dispatch-flagless-detach`: fixed. `.harness/rules/agent-delegation.md:27-29` now reads "or another command that returns while what it started keeps running; if a step needs such a command, ask the coordinator".
- `detach-test-step-scope`: fixed. The sentence "stopping what it started always needs the user" is gone. Test steps stay out of scope (lines 298-303), and the dispatch text keeps "run as the profile says".
- `docker-ps-daemon-down`: the round-7 issues are fixed. The wrong-way "below" is gone. Three identical failures now count, at lines 330-331: "if it failed because Docker is not running, it failed the same way all three times". This commit adds a small new gap: finding 3.
- `reported-id-own-task-check`: closed by deletion. The sentence "Before stopping a reported id, make sure it is not the id of one of your own tasks" is removed. The after-stop command check (lines 334-337, "If the command is not the one you expected, tell the user at once") stays as the detector.
- `agent-stop-scope`: fixed. Lines 339-340 read "stopping a dispatched agent (say that any server it started but had not reported may keep running)". The canonical list now names "dispatched agent" (`.harness/rules/autonomous-execution.md:167`).

### Findings

1. "A server that only such a command starts" lets a recorded `docker compose up -d` go two ways: ask the user, or drop the flag and run it in the background
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: the project profile's "Start the app locally" command (`.harness/guides/project-profile.md:37`) is `docker compose up -d`. A headed walk or an E2E run needs the app (`testing-specialist.md:82-83`, `e2e-god-mode.md:119`).
   - Evidence: `.claude/rules/worktree-isolation.md:312-313` reads "If a step needs a server that only such a command starts, ask the user to start it and, later, to stop it, as in Codex." The same server also starts without `-d`: `docker compose up` under `run_in_background` gives a task id. So one careful reader asks the user. Another reader concludes the server is not one that "only" a detaching command starts, drops `-d` and runs the recorded command changed. The project's `CLAUDE.md` says of profile commands "Never guess a command; read it there". The dispatch text has the same open point: "if a step needs such a command, ask the coordinator" (`agent-delegation.md:28-29`). Inference: neither reading leads to an unsafe stop, because a container still needs the user (line 326 onward). The cost is uneven behaviour between sessions, and a recorded command run in a changed form.
   - Location: Rule 10 § Starting (Claude Code), lines 312-313; `.harness/rules/agent-delegation.md:28-29`.
   - Suggested fix: pick one reading and state it. Recommended, because it keeps recorded commands as recorded: at line 312, write "If a step needs such a command, including a recorded one such as a `docker compose up -d` start command, do not change it: ask the user to start it and, later, to stop it." If dropping `-d` is the intended path, say that instead: "a recorded command with a detach flag runs without the flag, as a background task".

2. A server the user started at the coordinator's request is not listed by `/ws` or named by `/wrapup`, so the later stop request has no reminder
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: detached-start-not-tracked
   - Acceptance: NEW
   - Trigger: under lines 312-313, the coordinator asks the user to start a server. The session then ends, or `/ws` runs, before the step is done.
   - Evidence: Rule 10 says "ask the user to start it and, later, to stop it" (lines 312-313). It does not say where that open request is kept. `.claude/commands/ws.md:74-75` lists "this session's background tasks and the task ids its agents listed, each numbered with its task id". `.claude/commands/wrapup.md:45-46` reads "Name anything left running on purpose under In-flight state, with its task id, command (secrets replaced) and folder". A server the user started has no task id, so neither list fits it. Inference: at the end of a session, the "later, to stop it" request can be forgotten, and the server keeps its port. The Codex path at line 316 has the same gap.
   - Location: Rule 10 § Starting, lines 312-313 and 316; `.claude/commands/wrapup.md:44-48`; `.claude/commands/ws.md:74-79`.
   - Suggested fix: Rule 10, line 313: add "note it with its command, folder and address, as for a task id". `wrapup.md`, line 46: write "with its task id (or `started by the user`), command (secrets replaced) and folder". `ws.md`, line 74: add "and any server you asked the user to start".

3. The new `docker ps -q` condition cannot hold on a computer without Docker installed
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: docker-ps-daemon-down
   - Acceptance: NEW
   - Trigger: Docker is not installed. The coordinator wants to stop its own `npm run dev` task, which no script links to a container tool.
   - Evidence: line 315 runs the check only "If Docker is installed". The stop condition at lines 329-332 requires that "`docker ps -q` printed the same list at the start, once it was up and just before the stop (if it failed because Docker is not running, it failed the same way all three times). If you cannot tell, it is not this case." With no Docker installed, the command was never run, and the exception covers only "not running". So read literally, the condition fails and the stop goes to the user. The round-7 wording ("no container appeared when it started and none has appeared since") held without Docker. This commit introduced the gap. The failure is on the safe side: one extra question, no unsafe stop. The tutorial asks users to open Docker Desktop, so most users have Docker installed.
   - Location: Rule 10, second must-hold bullet, lines 329-332.
   - Suggested fix: at line 330, write "(if Docker is not installed, this check does not apply; if it failed because Docker is not running, it failed the same way all three times)".

### Checked and clean

- Step 0: `pwd` printed `/Users/wailuen/Development/.code-starter-template-wt/review-r8-correctness`. `git rev-parse HEAD` printed `d8155412f3ae5fe330cfaff065d6c424db9aaa17`.
- The dispatch text in `.harness/rules/agent-delegation.md:26-32` matches, word for word, the copy I received in my own dispatch prompt.
- `git grep` found no leftover copy of the removed wording: "runs as recorded", "profile records it", "recorded start command", "before it has reported", "one of your own tasks", "appeared since". Control: the same grep with `nohup` finds the three expected current hits (`worktree-isolation.md:310`, `:383`, `agent-delegation.md:27`), so the search works on these files.
- No other harness file tells the coordinator to stop, cancel or kill a dispatched agent. I grepped `.claude` and `.harness` for cancel, abort, terminate, kill or stop followed by an agent, lane, reviewer or dispatch, and for stuck or hung agents. Only Rule 10 and unrelated text matched. So adding "dispatched agent" to the needs-the-user list (`autonomous-execution.md:167`) conflicts with nothing.
- The `docker ps -q` steps in the DO block (lines 373-378: before the start, once up, just before the stop) match the stop condition at lines 329-331. "At the start" (line 330) matches "just before you start it" (line 315).
- A detaching "Start the app locally" command now has one consistent answer in Rule 10: the user starts it and stops it (lines 302-303 put that server in scope; lines 309-313 send it to the user; line 384 agrees). Nothing in `testing-specialist.md:82-83`, `e2e-god-mode.md:119` or `docs/tutorial.md:257` contradicts this. Those lines only say the app is started with the profile's command, or that the user asks Claude to start it. The only unclear point is finding 1. Consequence of the user's decision, not a defect: with such a command, headed walks and E2E runs need the user each time.
- A recorded `npm run dev` whose script runs `docker compose up -d` is still handled. The stop bullet's "read them" (line 327) and the `docker ps -q` list change both send the stop to the user. This commit did not change it.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0. It checks that the adapter files match the manifest, not this rule's content.
- I rebuilt `docs/tutorial.md` from a scratch `git archive` copy with `python3 -I docs/build_tutorial.py` (exit 0). The output is byte-identical to the committed `docs/tutorial.md`: `cmp` printed nothing and SAME. Control: appending one byte made `cmp` report a difference. I did not compare `docs/tutorial.pdf`. This commit does not touch it.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only code block in the change is the Rule 10 DO/DO NOT block. It is illustrative pseudo-tool syntax (`Bash(run_in_background: …)`, `TaskStop(…)`) and cannot be run as written. I checked its steps against the prose instead (see above).
