# Correctness review — docs/codify-stop-own-tasks-ask round 7 — reviewed 4fc2cfae5296930c5da82f43a0bc85abfcdfcd20
Verdict: CLEAR

Scope: `git diff ea677a3...HEAD` (whole branch) and `git diff 3a6a54a HEAD` (this round), read in
full around each change at the pinned commit, in the pinned worktree. Lens: correctness. No BUG
and no INVEST-NOW finding. Seven INCREMENTAL findings, all LOW or MEDIUM, all wording. None
permits an unsafe stop. None contradicts the user decisions of 2026-11-29 when the rule is read
in order. I ran neither `TaskStop` nor `docker`. Every claim about runtime behaviour below is
inference from the text and is labelled as such.

## Status of the round-6 correctness keys

- `test-steps-term-order`: fixed. Line 293 now reads "outside the project's test steps (defined below)".
- `taskstop-reach-unlabeled`: fixed. Lines 336-337 now read "that `TaskStop` reaches only this session's own background tasks is assumed, not tested".
- `container-tool-list-wording`: fixed. Lines 330-331 now read "(Testcontainers, Quarkus Dev Services, Spring Boot's Docker Compose support, .NET Aspire, skaffold)".
- `start-app-command-scope`: partly fixed. The moved sentence (lines 302-303) no longer splits the out-of-scope sentence. Recorded detaching commands now have a path (lines 311-314). Dispatched agents now report what they start. What is left is finding 1.
- `docker-ps-daemon-down`: partly fixed. See finding 5.
- `agent-stop-scope`: partly fixed. Rule 10 now carries the agent-stop case (lines 341-342). What is left is finding 7.

## Findings

1. Rule 10 still says "never" to a detach flag and lists `docker compose up -d` as a DO NOT, next to the new allowance for a recorded command that detaches
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: the profile's "Start the app locally" command is `docker compose up -d`, a common shape when the app needs a database. `.claude/agents/testing/testing-specialist.md:82-83` says walk-throughs and E2E use that command.
   - Evidence: `.claude/rules/worktree-isolation.md:309-311` reads "never with `&`, `nohup`, `setsid` or a detach flag such as `docker … -d`". Lines 311-313 then read "A command that returns while what it started keeps running (… or a recorded start command that detaches) leaves no task id: run it only when the project profile records it". The DO NOT block at line 386 lists `docker compose up -d` with no qualifier. A recorded `docker compose up -d` matches both the "never" and the allowance. The dispatch text settles this for agents: "a command the project profile records that detaches runs as recorded" (`.harness/rules/agent-delegation.md:28-29`). Rule 10, which the coordinator reads, does not say the recorded command wins. Worst case (inference): the coordinator refuses the recorded command or rewrites it, and the user gets an extra question. No unsafe stop follows, because a container still needs the user.
   - Location: Rule 10 § Starting (Claude Code), lines 309-314; the DO NOT block at line 386.
   - Suggested fix: at line 310, write "never add `&`, `nohup`, `setsid` or a detach flag such as `docker … -d` yourself; a command the project profile records runs as recorded, even with such a flag". At line 386, write `docker compose up -d   # unless the profile records exactly this`.

2. A start that leaves no task id is not noted, listed or asked about anywhere, and the inserted sentence breaks the next sentence's antecedent
   - Category: INCREMENTAL
   - Severity: MEDIUM
   - Root-cause key: detached-start-not-tracked
   - Acceptance: NEW
   - Trigger: the coordinator runs a recorded `docker compose start` or `pm2 start`, or a recorded start command that detaches. Its purpose ends, or the session ends.
   - Evidence:
     - Rule 10 tells the coordinator to note only "the task id the tool returns with its command, folder and … port" (`worktree-isolation.md:314-315`). For a start with no id it says only "stopping what it started always needs the user" (`:313-314`).
     - "Asking to stop" gives a shape for "a task", "a container" and "a PID" (`:357-364`). A `pm2` process or a `brew services` entry is none of these.
     - `/ws` lists "this session's background tasks and the task ids its agents listed" (`.claude/commands/ws.md:74-75`). `/wrapup` lists items "with its task id, command … and folder" (`.claude/commands/wrapup.md:45-46`). Neither lists a start with no id.
     - The dispatch text tells agents "you report what it started" (`agent-delegation.md:29`). Its last sentence and Rule 10 (`:344-345`) still list only "each background task id still running".
     - Inference: nothing tells the coordinator to keep the record that the opening's goal needs ("When its purpose ends, stop it, or hand its task id to the one who can", `:294-295`). So after a compaction, or at `/wrapup`, such a process is likely to be forgotten. That is the failure this rule exists to prevent.
     - Wording: the inserted sentence ends "leaves no task id". The next one begins "Note the task id the tool returns" (`:314`), and "the tool" now points back two sentences. "just before you start it" (`:316`) no longer says whether the `docker ps -q` before-and-after applies to a detaching command. That listing is the one way to see which containers `docker compose start` started.
   - Location: Rule 10 § Starting and § Asking to stop; `/ws` § Background tasks still running; `/wrapup` § Running processes; the last sentence of the dispatch text.
   - Suggested fix: in § Starting, after "always needs the user", add: "Note its command and folder, and what it started (any container id new in `docker ps -q`). When its purpose ends, ask the user under § Asking to stop." Move "Note the task id …" before the detaching sentence, so "the tool" again points at the Bash tool. In § Asking to stop, add "For something a detaching command started, give that command, its folder and what it started." In `/ws` and `/wrapup`, add "and anything started by a command that detaches, with that command and folder". If the dispatch text is reworded, end it "list each background task id still running, and anything a detaching command started, with its full command …".

3. The dispatch text does not bar a flagless detaching command the profile does not record. Rule 10 does.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: dispatch-flagless-detach
   - Acceptance: NEW
   - Trigger: a dispatched agent, which sees only the dispatch text, needs a server and runs an unrecorded `pm2 start app.js` or `brew services start postgresql`.
   - Evidence: the dispatch text bans "`&`, `nohup`, `setsid` or a detach flag such as `docker … -d`". It then allows "a command the project profile records that detaches" (`agent-delegation.md:26-29`). It never says that an unrecorded command that detaches without a flag is not allowed. Rule 10 does say so: "run it only when the project profile records it" (`worktree-isolation.md:313`). Inference: `pm2 start` returns at once, so an agent can read it as "not a long-running process" and run it plainly. It then has no task id to report. The agent also cannot stop it, and a `brew services` entry comes back at every login.
   - Location: the dispatch text in `.harness/rules/agent-delegation.md:26-32`.
   - Suggested fix: change the clause so it covers both kinds of detaching command: "a command that detaches, with a flag or by itself (`docker compose up -d`, `pm2 start`, `brew services start`), runs only when the project profile records it, exactly as recorded, and you report what it started." This keeps the allowance for a recorded `docker compose up -d` (finding 1).

4. "Stopping what it started always needs the user" can be read as covering recorded test provisioning, which the user's decision keeps as on main
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: detach-test-step-scope
   - Acceptance: NEW
   - Trigger: the profile's § Test infrastructure records a provisioning command that detaches (`docker compose up -d db`) and its teardown (`docker compose down`). An agent reads the new sentence while running Tier 2.
   - Evidence: `worktree-isolation.md:311-314` is about commands "the project profile records", and most of those are test provisioning. It then says "stopping what it started always needs the user". The out-of-scope paragraph (`:298-302`) takes test steps out of Rule 10, and the dispatch text repeats that (`agent-delegation.md:29-31`). Read in order, the scope wins. But "recorded" and "always" in the same sentence invite the other reading. Inference: an unattended run that reads it that way either asks before teardown or skips teardown and leaves the test container behind. Either is against "run as on main".
   - Location: Rule 10 § Starting, lines 311-314.
   - Suggested fix: write "Outside the project's test steps, a command that returns while …".

5. The Docker-not-running case is half stated: "below" points the wrong way, and consistent failure is never said to pass
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: docker-ps-daemon-down
   - Acceptance: NEW
   - Trigger: Docker Desktop is installed but closed, and the coordinator wants to stop its own `npm run dev` task.
   - Evidence: `worktree-isolation.md:317-318` reads "If `docker ps -q` fails (Docker installed but not running), it must fail the same way at every check below; a change means you cannot tell." Two of the three checks (before the start, once it is up) are in the sentence just before this one, not below it. Only the check just before the stop (`:332-333`) is below. The text gives only the negative half. It never says that the same failure at all three checks counts as "no container appeared". The second bullet still ends "If you cannot tell, it is not this case" (`:333`). Inference: an agent that follows `.claude/rules/evidence-first-claims.md` MUST-3 ("An errored or empty command confirmed nothing") can still read three errors as "cannot tell", and ask. "The same way" is also not defined (same exit code, or same message).
   - Location: Rule 10 § Starting, lines 317-318.
   - Suggested fix: "If `docker ps -q` fails because Docker is not running, and fails with the same message at all three checks (before the start, once it is up, just before the stop), no container appeared. Any other pattern means you cannot tell."

6. The new pre-stop check sits outside the "all of these hold" list, leaves agent ids out, and says nothing about what to do when it matches
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: reported-id-own-task-check
   - Acceptance: NEW
   - Trigger: an agent's report gives an id that the coordinator already holds. It could be the id of another dispatched agent, or of a task a sibling agent reported.
   - Evidence: `worktree-isolation.md:337-338` reads "Before stopping a reported id, make sure it is not the id of one of your own tasks." This sits in the paragraph after the stop, not among the conditions that "all of these hold" (`:323-333`). "Your own tasks" is not defined. Two sentences earlier, "this session's own background tasks" (`:337`) includes agents' tasks. Inference: in Claude Code a background agent also has a task id. A reported id that is a still-running agent's id would turn the "no question" stop into "stopping a dispatched agent before it has reported its task ids", which line 341 says needs the user. The check as written may not catch that. It also gives no action for a match.
   - Location: Rule 10, the first bullet of the no-question stop and the paragraph after it.
   - Suggested fix: move the check into the first bullet: "… and that id is not one your own call returned, not the id of an agent you dispatched, and not one another agent reported. If it is, it is not this case: tell the user."

7. Asking the user to stop a dispatched agent early does not say that its servers may keep running with ids that are lost
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: agent-stop-scope
   - Acceptance: NEW
   - Trigger: an agent hangs, and the coordinator asks the user whether to stop it before it reports.
   - Evidence: line 341 now lists "stopping a dispatched agent before it has reported its task ids" as needing the user. "Asking to stop" (`:357-372`) gives the question no shape for an agent. It says nothing about the agent's background tasks. The 2026-11-29 note says an agent's background server outlived the agent. Inference: once stopped, that agent never reports those ids, so the user approves without knowing that something may be left running.
   - Location: Rule 10 § Asking to stop.
   - Second point: the qualifier at line 341, "before it has reported its task ids", suggests that stopping an agent's own id after its report needs no question. Nothing but the general "any other stop" (`:340`) says otherwise. Line 393 says "A finished agent with a live background command keeps showing as "waiting"", so a coordinator may want to `TaskStop` the agent's own id to clear it. What `TaskStop` on a finished agent's id does to that agent's live background tasks is not tested (inference: it may stop them too, without the container check).
   - Also: `.harness/rules/agent-delegation.md:17-18` says "step in if one goes off track". Now that the exemption is gone, stopping an agent there needs the user. "Step in" does not say "stop", so this is not a contradiction. A short pointer would make it explicit.
   - Suggested fix: at line 341, write "stopping a dispatched agent (by the agent's own id), at any point". In § Asking to stop, add "For a dispatched agent, give its id and task, and say that servers it started may keep running with ids it can no longer report. Those become leftovers (§ Out of scope)." Optionally, in `agent-delegation.md:18`, write "step in (redirect it; stopping it needs the user, Rule 10)".

## Checked and clean

- Step 0: `pwd` printed the pinned worktree, and `git rev-parse HEAD` printed `4fc2cfae5296930c5da82f43a0bc85abfcdfcd20`.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0.
- Tutorial: I copied `docs/` to a scratch folder and ran `python3 -I build_tutorial.py` there (exit 0). `diff` of the rebuilt `tutorial.md` against the worktree's showed no difference. `cmp` of the rebuilt `tutorial.pdf` showed it byte-identical. `pdftotext` finds the new "earlier sessions" row text once in the committed PDF.
- `git diff ea677a3...HEAD -- .claude/rules/worktree-isolation.md | grep '^@@'` shows only the Rule 10 hunk and the Enforcement/MUST NOT hunk. Both were read in full (lines 286-420).
- Removing the "a dispatched agent you stop is not a background task in this sense" clause leaves `.harness/rules/autonomous-execution.md:167-171` grammatical and in line with Rule 10 line 341. To check that no other file tells the coordinator to stop an agent without asking, I first grepped `.harness` and `.claude` for phrases (`TaskStop`, "stop the agent", hung/stuck/runaway). Those patterns are line-based and wrapped prose can split them, so the empty result alone proved little. I then read the rest of `.harness/guides/task-delivery.md` § Review protocol and circuit breaker. Its stop and re-run lines (`ESCALATE_TO_HUMAN`: stop; re-run the same round after an errored dispatch) are about review rounds, not about stopping a running agent. I also grepped single terms (`timed out|timeout|throttl|returned nothing|cancel|abort|terminat|unresponsive`) across `.harness`, `.claude` and `AGENTS.md`, and read every hit that mentions an agent, dispatch or reviewer: `agent-delegation.md:17-19` ("step in if one goes off track"), `agent-delegation.md:64-67` (recover a missing delivery through the return channel), `redteam.md:50-51`, `worktree-isolation.md` Rule 4 (throttle back-off) and `autonomize.md:35`. None tells the coordinator to stop, cancel or replace a running agent without asking. So the deletion creates no contradiction. The closest text, "step in", is noted under finding 7.
- The moved "Start the app locally" sentence (`worktree-isolation.md:302-303`) is now its own sentence after "exactly as before this rule existed". That profile row exists under this name (`.harness/guides/project-profile.md:37`).
- From my own knowledge, not run here: the detaching examples are accurate. `docker compose start`, `docker start` (without `-a`), `pm2 start` and `brew services start` all return while what they started keeps running.
- From my own knowledge, not run here: the container-tool names at lines 330-331 are the real product names.
- The dispatch text appears only in `.harness/rules/agent-delegation.md`, so no second copy needs updating word for word.
- Out of scope by user decision, and not reported: leftovers from earlier sessions, a project-profile row, and test commands with their provisioning and teardown.

## Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only example block (Rule 10 DO/DO NOT, lines 374-391) is illustrative and calls `TaskStop`. I did not run it, by instruction (stop no background task).
