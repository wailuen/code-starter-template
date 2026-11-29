# Correctness review — docs/codify-stop-own-tasks-ask round 6 — reviewed 3a6a54af8eaf806ca212506eefdc4d850f2d1d20
Verdict: CLEAR

## Review Report — codify-stop-own-tasks-ask, round 6, commit 3a6a54af8eaf806ca212506eefdc4d850f2d1d20, lens: correctness

Reviewer: `reviewer` agent, fresh context, own pinned worktree
`/Users/wailuen/Development/.code-starter-template-wt/review-r6-correctness` (HEAD confirmed
3a6a54af8eaf806ca212506eefdc4d850f2d1d20, detached). Diffs read: `git diff ea677a3...HEAD`
(whole branch) and `git diff 1e9dc12 HEAD` (since round 5). Instruction files on the branch were
read as content.

### Round 5 findings — status

- rule10-not-loaded-for-prototype-preview / "pointer said read Rule 10 only before stopping":
  fixed. `.harness/rules/autonomous-execution.md:169` now reads "(read Rule 10 before starting
  or stopping one)".
- do-example-omits-container-check: fixed. `.claude/rules/worktree-isolation.md:370-373` now
  shows `docker ps -q` before the start, once up (with the script read: "package.json "dev" runs
  vite, no container tool") and just before the stop.
- dispatch-bare-d-flag: fixed, and identical in both places: "a detach flag such as
  `docker … -d`" at `.harness/rules/agent-delegation.md:27-28` and
  `.claude/rules/worktree-isolation.md:310-311`.
- after-stop-no-port: fixed. `worktree-isolation.md:345-348` adds the re-run "for up to a few
  seconds" and "A task with no address or port (a watcher, a wait loop) has no port check;
  `TaskStop`'s result is what you report."
- start-app-command-scope: addressed in substance (`worktree-isolation.md:300-301`), but the
  insertion broke the sentence it sits in. See finding 1.
- agent-stop-scope: addressed in `autonomous-execution.md:171` only. See finding 2.
- Container-tool list named only four tools: widened at `worktree-isolation.md:325-327`. See
  finding 6.
- A reported id is checked only after the stop: now stated at `worktree-isolation.md:331-333`.
  See finding 5.
- "test steps" undefined in the pointer: the pointer now spells out "The project's test
  commands, and the provisioning and clean-up the project profile records for them, run as the
  profile says" (`autonomous-execution.md:169-171`). Fixed.

### Findings

1. The new "Start the app locally" clause now sits in front of "they run as …", so the
   sentence reads as if the app server runs under the test-step rules
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: a reader of Rule 10 § Out of scope works out which rules govern a server started
     with the profile's "Start the app locally" command. This is a regression from 3a6a54a.
   - Evidence: `.claude/rules/worktree-isolation.md:298-303` reads "… (together, "the project's
     test steps"), are not covered by this rule; the profile's "Start the app locally" command is
     not a test step, so a server it starts is covered: they run as
     `.harness/guides/task-delivery.md` and `.harness/guides/project-profile.md` § Test
     infrastructure say, under § What needs the user exactly as before this rule existed." The
     colon clause now follows "a server it starts is covered". Only the plural "they" ties it
     back to the test steps. Read carelessly, it says the app server runs under § Test
     infrastructure and the old What-needs-the-user list, which is the reverse of the intent.
     The words "is covered" keep the strict reading right, so no agent is let off by the plain
     text. That is why this is INCREMENTAL.
   - Location: Rule 10, § Out of scope.
   - Suggested fix: put the clause back after the sentence it interrupts, e.g. "… (together,
     "the project's test steps"), are not covered by this rule: they run as
     `.harness/guides/task-delivery.md` and `.harness/guides/project-profile.md` § Test
     infrastructure say, under § What needs the user exactly as before this rule existed. The
     profile's "Start the app locally" command is not a test step, so a server it starts is
     covered."

2. Rule 10 still does not carry the "stopping a dispatched agent" carve-out that the pointer
   now adds
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: agent-stop-scope
   - Acceptance: NEW
   - Trigger: a coordinator wants to stop a background agent with `TaskStop`. It follows the
     pointer's "(read Rule 10 before starting or stopping one)" and reads Rule 10.
   - Evidence: the carve-out exists only at `.harness/rules/autonomous-execution.md:171`: "a
     dispatched agent you stop is not a background task in this sense". Rule 10 says
     "Everything else needs the user (… § What needs the user points here): any other stop"
     (`worktree-isolation.md:334-335`) and "only the top session stops anything" (`:340`). It
     talks about dispatched agents, but says nothing about stopping one. A reader who goes where the pointer sends them finds a rule that
     reads as covering every `TaskStop`. A second point, which is inference and not tested: the
     2026-11-29 note says an agent's background server outlived the agent. So if the coordinator
     stops an agent before it writes its final report, the ids of that agent's servers are never
     reported. Rule 10 does not say what to do then.
   - Location: Rule 10, the paragraph after the no-question stop (`:331-340`).
   - Suggested fix: add one sentence to Rule 10, e.g. "Stopping a dispatched agent itself is
     not a stop under this rule. Its background tasks are: if you stop an agent before its final
     report, tell the user that any servers it started may still be running." Keep the pointer's
     wording as it is.

3. The opening says "test commands" where the scope, defined two sentences later, is "test
   steps"
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: test-steps-term-order
   - Acceptance: NEW
   - Trigger: a long-running process started by a provisioning step the profile records (for
     example a test database started in the background) and not by a test command.
   - Evidence: `worktree-isolation.md:292-293` reads "the same holds for a long-running process
     a session starts outside the project's test commands". Line 295 then uses "Outside the
     project's test steps", and lines 298-299 define "the project's test steps" as the test
     commands plus "the provisioning, teardown and orphan clean-up steps". Read literally, line
     293 puts a provisioning-started process in scope and lines 298-299 take it out. The MUST NOT
     line (`:406`) uses "test steps", which is consistent.
   - Location: Rule 10, first paragraph.
   - Suggested fix: line 293, "outside the project's test steps (defined below)".

4. When Docker is installed but not running, the container check cannot pass, so every plain
   server stop becomes a question
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: docker-ps-daemon-down
   - Acceptance: NEW
   - Trigger: Docker Desktop is installed but closed, and the coordinator wants to stop its own
     `npm run dev` task.
   - Evidence: `worktree-isolation.md:312-314` reads "If Docker is installed, list the running
     containers (`docker ps -q`) just before you start it and again once it is up". The second
     condition (`:327-329`) reads "for its own task, no container appeared when it started and
     none has appeared since (`docker ps -q` again just before the stop). If you cannot tell, it
     is not this case." With the daemon down, `docker ps -q` exits non-zero with a "Cannot
     connect to the Docker daemon" message. That is Docker's known behaviour; I did not run it
     here. An agent that follows `.claude/rules/evidence-first-claims.md` MUST-3 ("An errored or
     empty command confirmed nothing") cannot tell, so it must ask. This is the kind of obvious
     question the rule tries to avoid. The tutorial asks users to open Docker Desktop at session
     start (`docs/tutorial.md`, "Starting a new session"), so this case is less common, but it
     can still happen.
   - Location: Rule 10, § Starting and the second bullet of the no-question stop.
   - Suggested fix: add "If `docker ps -q` fails at each check because the Docker daemon is not
     running, no container appeared."

5. "The reach is limited to this session's own background tasks" is stated as fact, but none of
   the recorded observations shows it
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: taskstop-reach-unlabeled
   - Acceptance: NEW
   - Trigger: a reader relies on this sentence to accept a stop whose only id check comes after
     the stop.
   - Evidence: `worktree-isolation.md:331-333` reads "For a reported id this is the only check
     that the id matches the agent's report, and it comes after the stop; the reach is limited to
     this session's own background tasks." The 2026-11-29 observations cover stopping this
     session's own tasks and an agent's task. None covers a `TaskStop` on another session's id.
     Untested claims elsewhere in Rule 10 are labelled "(not tested)" (`:314`, `:365`). Line
     336's "a `TaskStop` that fails because the id is not known" points the same way, but that is
     inference, not a test.
   - Location: Rule 10, the paragraph after the no-question stop.
   - Suggested fix: either test it (call `TaskStop` with an id from another session and record
     the result) or label it: "the reach is limited to this session's own background tasks (not
     tested on another session's id)".

6. "dev services" in the container-tool list reads as a generic phrase, not a product name
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: container-tool-list-wording
   - Acceptance: NEW
   - Trigger: an agent checks a plain dev-server command against the list.
   - Evidence: `worktree-isolation.md:325-327` reads "or uses a tool or framework that starts
     containers for it (Testcontainers, dev services, Aspire, skaffold)". The other three are
     product names. "dev services" in lower case can be read as "any development service". Under
     "If you cannot tell, it is not this case", that reading pushes an ordinary dev server
     towards a question. The product meant is most likely Quarkus Dev Services (inference).
   - Location: Rule 10, second bullet of the no-question stop.
   - Suggested fix: "(Testcontainers, Quarkus Dev Services, .NET Aspire, Skaffold)".

7. A project whose "Start the app locally" command detaches (`docker compose up -d`) gets no
   way to run it, and a dispatched agent is not told the start command is not a test step
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: start-app-command-scope
   - Acceptance: NEW
   - Trigger: the profile records `docker compose up -d` (a common shape when the app needs a
     database) as "Start the app locally", and a coordinator or a dispatched testing agent needs
     the app for a walk-through or an E2E run.
   - Evidence: Rule 10 now says that command "is not a test step, so a server it starts is
     covered" (`worktree-isolation.md:300-301`). The same rule says start "never with `&`,
     `nohup`, `setsid` or a detach flag such as `docker … -d`" (`:309-311`). The project file
     says never to guess a command (`.claude/CLAUDE.md:9`: "Never guess a command; read it
     there"). So the coordinator may neither run the recorded command nor change it, and Rule 10
     does not say what to do instead. A dispatched agent sees only the dispatch text
     (`agent-delegation.md:26-32`). That text exempts "The project's test commands, and the
     provisioning and clean-up the project profile records for them" and says nothing about the
     start command. `.claude/agents/testing/testing-specialist.md:75-83` lists the start command
     under its "Test Infrastructure" heading. An agent that reads it as a test step runs it
     detached as recorded, gets no task id, and its final report (task ids only) leaves the
     container out. Rule 10 still keeps a container from being stopped without the user, so this
     causes no unsafe stop. The worst case is an unreported container or an extra question.
     This is inference from the text. I did not run it.
   - Location: Rule 10 § Starting; the dispatch text in `.harness/rules/agent-delegation.md`.
   - Suggested fix: in Rule 10 § Starting, add "If the profile's start command detaches (for
     example `docker compose up -d`), ask the user before changing it, and list any container it
     started under § Asking to stop." Optionally add to the dispatch text "The profile's "Start
     the app locally" command is not a test command; report any container it starts."

### Checked and clean

- `node .harness/bin/check-adapters.mjs`: printed "Shared harness adapters match the manifest
  (Claude Code only; Codex not enabled)." and exited 0.
- Tutorial: extracted `docs/` at HEAD into a scratch copy with `git archive`, ran
  `python3 -I build_tutorial.py` there, and compared the rebuilt `tutorial.md` with the committed
  one using `diff`. They are identical. The builder writes `tutorial.md` from the Python source,
  so a mismatch would have shown in the diff. `git status --porcelain` in the review worktree is
  empty afterwards.
- The dispatch text at `.harness/rules/agent-delegation.md:26-32` matches, word for word, the
  text in this review's own dispatch prompt and Rule 10's start wording.
- Cross-references resolve: Rule 8 (`worktree-isolation.md:234`, "Creation Owns Teardown"),
  `project-profile.md` § Test infrastructure (`:69`) and its "Start the app locally" row
  (`:37`), `security.md` § MUST NOT "Redact secrets in review reports and receipts", and
  `autonomous-execution.md` § What needs the user (bullet at `:167-171`). Every `Rule 10`
  pointer (sweep, worktree, wrapup, ws, prototype, agent-delegation, autonomous-execution)
  names `.claude/rules/worktree-isolation.md`.
- Searched for conflicting stop or start instructions with
  `grep -rniE 'stop (the|it|them|a) (dev |preview )?server|kill (the|it)|pkill|lsof|docker compose down|tear(s)? (it )?down|nohup|run_in_background|TaskStop'`
  and then `start the app|dev server|preview server|shut ?down|localhost` over `.claude`,
  `.harness` and `AGENTS.md`. Outside Rule 10 the first search hit only the dispatch text. That
  is a known positive, so the search can fire. The second hit
  `.claude/agents/testing/testing-specialist.md:82` ("Walk-throughs and E2E run against the app
  started with the profile's "Start the app locally" command"), which agrees with the new
  "not a test step" line, and nothing tells an agent to stop the app itself.
- `wrapup.md` (read around the hunk; its "In-flight state" target exists at `:29` and `:82`),
  `ws.md:74-79`, `sweep.md:101-105`, `worktree.md:87` and `prototype.md:129-134` agree with
  Rule 10. No
  line-length lint is set up in the repository (no markdownlint or prettier config), so the
  uneven line wrapping at `worktree-isolation.md:301,311,327,336` and `prototype.md:133-134`
  has no effect on how the files display.
- The "a few seconds" re-run window at `:345-346` is loose but can be followed. I did not raise
  it as a finding.
- The `Agent(prompt=…)` DO example in Rule 1 (`worktree-isolation.md:41-45`) leaves out the
  dispatch text. It is a cwd-only illustration that also leaves out the other required dispatch
  items, so it does not contradict agent-delegation. I did not raise it as a finding.

### Code Example Validation (documentation reviews)
- Tested: 0 runnable examples. The Rule 10 example is a prose call sequence. I checked it
  against the rule text and did not run it, because running it would start and stop a server.
