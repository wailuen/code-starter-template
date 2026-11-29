# Correctness review — docs/codify-stop-own-tasks-ask round 9 — reviewed 72a3ce419cbed9ce8a1584525d6d7146ef9bc063
Verdict: NOT_CLEAR

## Review Report — codify-stop-own-tasks-ask, round 9, commit 72a3ce419cbed9ce8a1584525d6d7146ef9bc063, lens: correctness

Scope read: `git diff ea677a3...HEAD` (whole branch) and `git diff d815541 HEAD` (this round). Read in full: Rule 10 of `.claude/rules/worktree-isolation.md` (lines 290-400) and its MUST NOT line 416; the changed lines and their context in `.harness/rules/agent-delegation.md` (lines 15-33), `.harness/rules/autonomous-execution.md` (lines 158-175), `.claude/commands/ws.md` (70-80), `.claude/commands/wrapup.md` (40-50); the whole-branch hunks of `.claude/commands/sweep.md`, `.claude/commands/worktree.md`, `.harness/phases/prototype.md`, `docs/build_tutorial.py`, `docs/tutorial.md`. Round 8 correctness report used for earlier keys.

### Earlier keys (round 8 correctness), disposition at this head

- `start-app-command-scope`: fixed in Rule 10 (line 313-314: "or a recorded command uses one (never change a recorded command to avoid it)"). Still open in the dispatch text: finding 4.
- `detached-start-not-tracked`: mostly fixed. Rule 10 line 314-315 now says "note its command, folder and address as a server the user started"; `ws.md:74-76` and `wrapup.md:45-48` list such servers. Small leftover: finding 6.
- `docker-ps-daemon-down`: fixed on the stop side (line 334-337: "if Docker or Podman is installed, each list printed the same ..."). This commit left the start side behind: finding 3.

### Findings

1. The dispatch text now asks only for ids "you started", which drops the ids of a dispatched agent's own agents that Rule 10 says must be passed up
   - Category: BUG
   - Severity: MEDIUM
   - Root-cause key: nested-agent-id-relay
   - Acceptance: NEW
   - Trigger: the coordinator dispatches agent A (for example a specialist whose tool list includes `Agent`). A dispatches agent B, B starts a dev server as a background task and ends with it still running, and reports its id to A as told.
   - Evidence: `.harness/rules/agent-delegation.md:31-33`, the text every dispatch prompt carries word for word, now reads "In your final report, list each background task id you started that is still running". Before this commit it read "list each background task id still running" (`git diff d815541 HEAD -- .harness/rules/agent-delegation.md`). Rule 10 still says, at `.claude/rules/worktree-isolation.md:348-350`: "it lists each background task id still running in its final report. An agent that dispatched agents of its own passes their ids up the same way; only the top session stops anything." B's id is not one A started, so A, following its prompt word for word, leaves it out. The coordinator never learns the id: `/ws` lists only "the task ids its agents listed" (`ws.md:74-75`) and `/wrapup` has nothing else to name. The server keeps its port, which is the failure Rule 10's "Why" (line 397-400) describes. This commit introduced the conflict. Observed: five agent definitions list the `Agent` tool (`git grep -n '^tools:.*Agent' .claude/agents` matched `backend-specialist.md:4`, `frontend-specialist.md:4`, `tdd-implementer.md:4`, `reviewer.md:4`, `testing-specialist.md:4`). Rule 10 itself does not reach most dispatched agents: `worktree-isolation.md:1-11` is `scope: path-scoped`, loaded only for the phase files, `.claude/commands/worktree.md` and `**/*worktree*`. So for a middle agent the dispatch text is usually the only instruction it sees on this point, and that text now drops the child's id. Not tested here: an actual two-level dispatch run.
   - Location: `.harness/rules/agent-delegation.md:31-33` (dispatch text); `.claude/rules/worktree-isolation.md:348-350`.
   - Suggested fix: dispatch text: "In your final report, list each background task id still running that you started, or that an agent you dispatched reported, saying which, with its full command (secrets replaced), folder and reason." Rule 10 line 349: "it lists each background task id it started that is still running, and passes up, marked as such, the ids its own agents reported." The no-question bullet (line 327-330) already sends a relayed id to the user, because it is not "one it started"; say so in one clause so the reader does not think the relay is pointless ("an id an agent passed up from its own agent goes to the user").

2. Read literally, "not one the coordinator holds itself" excludes every reported id, because line 323 defines the coordinator as the one that holds them
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: reported-id-own-task-check
   - Acceptance: NEW
   - Trigger: a dispatched agent reports the id of a server it started under a command the coordinator gave it; the step is done.
   - Evidence: line 323: "The session that holds a background task id (the coordinator) may stop it". Line 329-330, new this commit: "and the id is not one the coordinator holds itself or saw from another agent". Once reported, the id is held by the coordinator in line 323's sense, so the reported-id branch never holds and the stop goes to the user. The intended meaning (inference) is "not an id the tool returned to the coordinator's own call". The bullet's shape also leaves it open whether the "and ..." clause applies to the first branch ("the tool returned the id to the coordinator's own call"), which would make that branch impossible too. Both readings fail safe: one extra question.
   - Location: `.claude/rules/worktree-isolation.md:323` and `:327-330`.
   - Suggested fix: split the bullet: "- the tool returned the id to the coordinator's own call; or - an agent it dispatched reported the id, with its full command and folder, as one it started; the command is one the coordinator told the agent to run (...); and the id is not one the tool returned to the coordinator's own calls or one another agent reported."

3. The start-side container list still names Podman only inside "If Docker is installed"
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: docker-ps-daemon-down
   - Acceptance: NEW
   - Trigger: a computer with Podman installed and Docker not installed; the coordinator starts and later wants to stop `npm run dev`.
   - Evidence: line 317-318: "If Docker is installed, list the running containers (`docker ps -q`) just before you start it and again once it is up (with Podman installed, `podman ps -q` as well)." The stop bullet, line 334-337: "if Docker or Podman is installed, each list printed the same at the start, once it was up and just before the stop ... If you cannot tell, it is not this case." On a Podman-only computer the start text takes no list, so the stop condition cannot be shown and the stop goes to the user. Fails safe, but the two places disagree, and this commit changed only one.
   - Location: `.claude/rules/worktree-isolation.md:317-318`.
   - Suggested fix: "If Docker or Podman is installed, list the running containers (`docker ps -q`, `podman ps -q`, whichever is installed) just before you start it and again once it is up."

4. The dispatch text still lets an agent drop `-d` from a recorded command, which Rule 10 now forbids
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: a dispatched agent needs the app, and the profile's "Start the app locally" command is `docker compose up -d`.
   - Evidence: Rule 10 line 313-314 now says "or a recorded command uses one (never change a recorded command to avoid it)". The dispatch text, `agent-delegation.md:26-29`, says only "never ... a detach flag such as `docker … -d` ...; if a step needs such a command, ask the coordinator." A dispatched agent that reads the dispatch text but not Rule 10 can still satisfy "never a detach flag" by running `docker compose up` in the background. Round 8 finding 1 named both places; only Rule 10 changed. No unsafe stop follows (a container still needs the user).
   - Location: `.harness/rules/agent-delegation.md:28-29`.
   - Suggested fix: "if a step needs such a command, including a recorded one, ask the coordinator; do not change it."

5. "Containers of the same compose project are already running" gives the agent no way to tell, and no fallback when it cannot
   - Category: INCREMENTAL
   - Severity: MEDIUM
   - Root-cause key: sec-own-start-that-stops
   - Acceptance: NEW
   - Trigger: the coordinator starts, as a background task, a command that runs `docker compose up` (no `-d`) in a folder whose compose project the user already has running.
   - Evidence: line 318-320, new this commit: "If containers of the same compose project are already running, starting it again can replace them: that counts as a stop, so ask the user first." The only container check Rule 10 gives is `docker ps -q` (line 317), which prints container ids only, so it cannot show which compose project a container belongs to. Unlike the stop bullet ("If you cannot tell, it is not this case", line 337-338), this sentence has no rule for "cannot tell". Inference: an agent that does not think to run `docker compose ps` proceeds, and a changed compose file then recreates the user's containers, losing anything stored inside them outside volumes. INCREMENTAL because the duty to ask already stands (line 295-296: "a container is never stopped without the user", and the needs-the-user list at `autonomous-execution.md:167`); only the way to tell is missing. Key reused from the security lens's earlier rounds (inferred from its name: a start that acts as a stop).
   - Location: `.claude/rules/worktree-isolation.md:318-320`.
   - Suggested fix: "Before starting a command that runs `docker compose` or `podman compose`, run `docker compose ps -q` (or `podman compose ps -q`) in its folder; if it prints anything, or fails for any reason other than the tool not being installed, starting it counts as a stop: ask the user first."

6. User-started servers: `/ws` and `/wrapup` drop the address Rule 10 asks to note, and the Codex sentence has no "note it"
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: detached-start-not-tracked
   - Acceptance: NEW
   - Trigger: the user started a server at the session's request; `/ws` or `/wrapup` runs.
   - Evidence: Rule 10 line 314-315: "note its command, folder and address as a server the user started". `ws.md:75-76`: "each numbered with its task id (if any), command (secrets replaced) and folder". `wrapup.md:46-47`: "with its task id (if any), command (secrets replaced) and folder". Such a server has no task id, so the address is what tells the user which one to stop. Rule 10 line 320-321 (Codex): "ask the user to start a server a step needs, and to stop it" has no matching "note it". 
   - Location: `.claude/commands/ws.md:74-76`; `.claude/commands/wrapup.md:45-48`; `.claude/rules/worktree-isolation.md:320-321`.
   - Suggested fix: add "and, for a server the user started, its address" to both lists; in the Codex sentence add "and note it as a server the user started".

7. Rule 10 still says "data a process or container holds", while the canonical pointer now says "holds or held"
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: sec-own-list-data-parity
   - Acceptance: NEW
   - Trigger: a container this session started is gone and its volume is left; the agent considers `docker volume rm`.
   - Evidence: `autonomous-execution.md:167-168` now reads "deleting data one holds or held (a volume left after its container is gone)". Rule 10 line 347-348 still reads "and deleting data a process or container holds", and its volume examples at line 369-370 ("`docker compose down -v`, `docker rm -v`, a project's data-reset command") do not name `docker volume rm` or `docker volume prune`. Line 369's "Never remove volumes" still covers it in general, so nothing is unsafe. Key reused from the security lens's earlier rounds (inferred from its name: the data-deletion wording differing between lists).
   - Location: `.claude/rules/worktree-isolation.md:347-348`, `:369-370`.
   - Suggested fix: line 348: "deleting data a process or container holds or held (a volume left after its container is gone)"; line 369: add `docker volume rm` to the examples.

### Checked and clean

- Step 0: `pwd` printed `/Users/wailuen/Development/.code-starter-template-wt/review-r9-correctness`; `git rev-parse HEAD` printed `72a3ce419cbed9ce8a1584525d6d7146ef9bc063`.
- The dispatch text in `.harness/rules/agent-delegation.md:26-33` matches, word for word, the copy in my own dispatch prompt.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest (Claude Code only; Codex not enabled)." and exited 0. It checks adapter files against the manifest, not this rule's content.
- Tutorial: in a scratch `git archive` copy I deleted `docs/tutorial.md`, ran `python3 -I docs/build_tutorial.py` (exit 0), and the regenerated file was byte-identical to the committed one (`cmp` silent, SAME). Deleting first means a no-op build could not pass. `docs/tutorial.pdf` not compared; this commit does not touch it.
- `wrapup.md:45-48`: asking the user to stop a server they started matches Rule 10 line 314 ("ask the user to start it and, later, to stop it"). The tutorial row ("asks before stopping anything else") does not contradict it.
- `autonomous-execution.md:167-169`: the new "(a volume left after its container is gone)" sits inside the needs-the-user list and the sentence still parses; it widens, never narrows, what needs the user.
- The compose "counts as a stop, so ask the user first" sentence agrees with the needs-the-user list and with the no-question bullet (any container makes it not that case).
- Whole-branch hunks in `sweep.md:103`, `worktree.md:87` and `prototype.md:131-134` point to Rule 10 and add no conflicting instruction; the out-of-scope parts (leftovers from earlier sessions, a profile row, test steps) are stated as decided and were not reported.
- I started no background task in this review.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The only code block in the change is Rule 10's DO/DO NOT block, written in illustrative tool syntax (`Bash(run_in_background: …)`, `TaskStop(…)`) that cannot run as written; this commit did not change it.
