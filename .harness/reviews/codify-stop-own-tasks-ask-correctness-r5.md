# Correctness review — docs/codify-stop-own-tasks-ask round 5 — reviewed 1e9dc12cf080c91cfb1fec5137365c52f4302df9
Verdict: CLEAR

## Review Report — codify-stop-own-tasks-ask, round 5, commit 1e9dc12cf080c91cfb1fec5137365c52f4302df9, lens: correctness

Reviewer: `reviewer` agent (Claude Code subagent), fresh context, own pinned worktree
`/Users/wailuen/Development/.code-starter-template-wt/review-r5-correctness` (HEAD confirmed
1e9dc12cf080c91cfb1fec5137365c52f4302df9). Diff reviewed: `git diff origin/main...HEAD`.

### Round 4 findings — status

- test-provisioning-detached-start (dispatch quote): fixed. The sentence "The project's test
  commands, and the provisioning and clean-up the project profile records for them, run as the
  profile says." now sits inside the quoted text, `.harness/rules/agent-delegation.md:26-32`.
- test-provisioning-detached-start (opening, MUST NOT, pointer): fixed. Rule 10 opening reads
  "a session starts outside the project's test commands" and "Outside the project's test steps, a
  container is never stopped without the user" (`.claude/rules/worktree-isolation.md:292-296`);
  MUST NOT line starts "Outside the project's test steps" (`:394`); pointer starts "outside the
  project's test steps" (`.harness/rules/autonomous-execution.md:167`).
- sec-own-indirect-container: fixed. The command/script read now applies to the session's own
  task too (confirmed with `git diff f514446 1e9dc12`, which moves the script read out of the
  "for a reported id" clause), so an attached `docker compose up` on an already-running stack is caught by reading
  the command; and the `docker ps -q` comparison now covers "when it started and none has
  appeared since (`docker ps -q` again just before the stop)" (`worktree-isolation.md:321-324`).
- pointer covered background tasks only: fixed. It now reads "stopping any process, background
  task or container, including one this session or an agent it dispatched started"
  (`autonomous-execution.md:167-170`).

### Findings

1. Rule 10 is still not reachable at start time outside its loaded paths
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: rule10-not-loaded-for-prototype-preview
   - Acceptance: NEW
   - Trigger: a coordinator starts a server in a session that has not read a file in Rule 10's
     `paths:` list (an ad-hoc "start the dev server" request, `/deploy`, `/analyze`).
   - Evidence: `.claude/rules/worktree-isolation.md:3-11` is `scope: path-scoped` (implement,
     redteam, fix, debug, codify phases and `*worktree*` files). The always-loaded pointer says
     "(read Rule 10 before stopping one)" (`autonomous-execution.md:169-170`); `wrapup.md:45` says
     the same. Only `prototype.md` says "read ... Rule 10 before starting it". So the "never `&`"
     start and the `docker ps -q` baseline can be missed; at stop time "If you cannot tell, it is
     not this case" then sends every such stop to the user. This fails safe (more questions, no
     unasked stop), which the round 3 decision record accepted ("If Rule 10 is not loaded, the
     fail-safe pointer means asking the user").
   - Location: `.harness/rules/autonomous-execution.md` § What needs the user, new bullet.
   - Suggested fix: change the parenthesis to "(read Rule 10 before starting a long-running
     process or stopping one)".

2. The DO example shows the no-question stop without the container checks
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: do-example-omits-container-check
   - Acceptance: NEW
   - Trigger: an agent copies the example sequence for `npm run dev` whose script runs
     `docker compose up`.
   - Evidence: `worktree-isolation.md:360-364` goes start, `nc -z`, `TaskStop`, `nc -z`. It has no
     `docker ps -q` before and after start, no `docker ps -q` before the stop, and no read of the
     `dev` script, all of which `:321-324` require. The prose governs, so this is not a gate.
   - Location: `.claude/rules/worktree-isolation.md` Rule 10 code block.
   - Suggested fix: add `docker ps -q` lines (before start, once up, before stop) and a comment
     "read package.json `dev`: no docker/podman/kubectl" to the DO block.

3. Bare `-d` in the dispatch quote
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: dispatch-bare-d-flag
   - Acceptance: NEW
   - Trigger: an agent is asked to run a preview such as `python3 -m http.server -d site 8000`,
     where `-d` means a folder, not detach.
   - Evidence: `agent-delegation.md:27` says "never `&`, `nohup`, `setsid` or `-d`"; Rule 10 says
     "`docker … -d`" (`worktree-isolation.md:307-308`). A literal reader may refuse a harmless flag.
   - Location: `.harness/rules/agent-delegation.md` § dispatch text.
   - Suggested fix: "or a detach flag such as `docker … -d`".

4. After-stop check is silent for tasks with no port, and gives no settle time
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: after-stop-no-port
   - Acceptance: NEW
   - Trigger: stopping a file watcher or wait loop (no port), or a server that takes a moment to
     close its port.
   - Evidence: `worktree-isolation.md:335-340`: "Check the server's port with `nc -z` ... it must
     exit 0 just before the stop and 1 after it. Any other pattern, or no `nc`, means you do not
     know: tell the user". It does not say what counts as done for a task that never printed a
     port, and an immediate `nc` during a graceful shutdown would read as "do not know" and cause
     a needless question.
   - Location: Rule 10 § After a stop.
   - Suggested fix: say a task with no port is checked by the `TaskStop` result alone, and allow
     a few short re-checks before calling the port result unknown.

5. Whether the profile's "Start the app locally" command is a test step is left to the reader
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: a testing agent starts the app for an end-to-end run with the profile's start
     command, and that command is `docker compose up -d`.
   - Evidence: the profile row reads "Start the app locally ... Used by headed browser
     walk-throughs (...) and E2E." (`.harness/guides/project-profile.md:37`). Rule 10 "Out of
     scope" covers "The project's own test commands, and the provisioning, teardown and orphan
     clean-up steps the project profile records for them". Bullet 1 of the no-question stop
     ("a project-profile command it named") implies the start command is in scope, but it is not
     named. `.claude/agents/testing/testing-specialist.md:75-83` lists the start command under its
     "Test Infrastructure" heading, which pushes a reader toward the test-step reading. The
     profile's § Test infrastructure rows ("How a test database/service is provisioned", "How
     orphaned test resources are cleaned up") cover test services only, not the app, so no text
     read literally lets an agent stop the walk-through app or its containers unasked.
   - Location: Rule 10 § Out of scope.
   - Suggested fix: add "The profile's 'Start the app locally' command is not a test step; this
     rule covers it."

6. The pointer now also reaches stopping a background agent
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: agent-stop-scope
   - Acceptance: NEW
   - Trigger: a coordinator wants to stop a runaway background agent with `TaskStop`.
   - Evidence: `autonomous-execution.md:167` "stopping any process, background task or container
     ... other than the one stop Rule 10 allows". A background agent has no "command", so Rule 10's
     one stop never covers it, and stopping it needs the user. A grep of `.claude`, `.harness` and
     `AGENTS.md` for text telling the coordinator to cancel, abort, kill or stop an agent found
     none, so nothing contradicts this today.
   - Location: `.harness/rules/autonomous-execution.md` § What needs the user.
   - Suggested fix: if intended, leave it; otherwise say "background command" rather than
     "background task".

### Checked and clean

- `node .harness/bin/check-adapters.mjs`: exit 0, "Shared harness adapters match the manifest
  (Claude Code only; Codex not enabled)."
- Tutorial: copied `docs/build_tutorial.py` to the scratchpad and ran it there with
  `python3 -I` (exit 0); `diff` against the committed `docs/tutorial.md` printed nothing.
  Control: the same output differs from `origin/main:docs/tutorial.md` (diff exit 1), so the
  comparison can fail. Only `tutorial.md` was compared; `docs/tutorial.pdf` was not compared.
  `git status --porcelain` in the worktree stayed empty.
- Cross-references resolve: Rule 8 "Creation Owns Teardown" (`worktree-isolation.md:234`);
  `autonomous-execution.md` § What needs the user (`:35`); `security.md` § MUST NOT "Redact
  secrets in review reports and receipts"; `wrapup.md` § In-flight state (`:82`); `ws.md` § 1
  "waiting for you" list feeds `wrapup.md` Open questions.
- Codex reaches Rule 10: `AGENTS.md:17-19` ("Read and follow ... every `.claude/rules/*.md`";
  the pointer-file sentence on 18-19 does not apply to `worktree-isolation.md`) and `.harness/adapters/codex.md:54` read every
  `.claude/rules/*.md`; dispatch quote "in Codex, ask the coordinator instead" matches Rule 10
  "ask the user to start a server ... and to stop it".
- No other file in `.claude`, `.harness` or `AGENTS.md` tells an agent to use `&`, `nohup`,
  `pkill`, `lsof`, `kill -9`, `docker compose down` or `run_in_background` in a way that
  contradicts Rule 10 (`git grep` over those patterns; only Rule 10 and the dispatch quote hit).
- The new needs-user bullet loosens nothing: it adds a question requirement next to the existing
  "killing processes you did not start" line.
- Nested agents: Rule 10 bullet 1 requires a command "the coordinator told the agent to run", so
  a grandchild's task falls to the user; consistent with "only the top session stops anything".
- The previously decided scope holds: no finding about leftovers from earlier sessions or the
  profile row (issue #11).

### Code Example Validation (documentation reviews)
- Tested: 1, passing: 1, failing: 0. `ps -o lstart=,command= -p $$` (Rule 10 § Asking to stop)
  on this macOS machine printed both the start time and the full command, exit 0, so the
  "both still match" step can be followed. The rest of the Rule 10 block is tool calls and
  counter-examples, not run.
