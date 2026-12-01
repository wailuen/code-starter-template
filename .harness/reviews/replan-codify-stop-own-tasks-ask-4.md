# Decision record — codify-stop-own-tasks-ask, debug round 4

Branch: `docs/codify-stop-own-tasks-ask`, debug round head f5144469245639a75717801336caf7413fffac6b. Round 3 (a49ce3e) was NOT_CLEAR on both lenses; the
three-round cap is spent, so this is the single debug round (`"debug": true`, lenses
`correctness-debug` and `security-debug`).

## Open findings going in (BUG / INVEST-NOW from round 3)

- test-provisioning-detached-start, sec-own-canonical-list-drift: the dispatch block let agents
  run the profile's test clean-up without case 2's user-confirmation condition; Rule 10 also said
  teardown runs unconditionally and that agents stop nothing.
- case2-confirmation-unrecorded, sec-own-orphan-cleanup-scope: no flow records the confirmation
  case 2 rests on, and the confirmation need not be informed.
- sec-own-indirect-container: the container check did not cover agent-reported tasks or containers
  that start later.
- taskstop-output-claim-unobserved: "TaskStop prints the command" had no recorded observation.

## Mechanism of non-convergence

Every exception this rule tried to own (first the leftover search, then the test-resources case)
drew new findings, because it reached into behaviour other files already govern (task-delivery's
test infrastructure, the profile). Stating the exception once did not help when the exception
itself overlapped another rule.

## Chosen approach: delete the exception

Rule 10 no longer covers the project's test commands or their provisioning, teardown and orphan
clean-up: they run exactly as on `main`, under task-delivery, the profile and § What needs the
user as before. Rule 10 keeps one no-question stop: `TaskStop` by the session holding a background
task id, when no container is involved (checked by effect for its own tasks — `docker ps -q` at
start, once up, and just before the stop — and by reading the command and its scripts for a
reported id). `autonomous-execution.md` keeps `main`'s line "killing processes you did not start"
unchanged and adds one narrow pointer line for background tasks and their containers. The
dispatch block tells agents to stop no background task and search for no process, says test
commands are not affected, and asks for commands with secrets replaced. Codex: ask the
coordinator or the user to start and stop servers.

## Observations behind the wording (2026-11-29, this machine)

1. `TaskStop` on a coordinator task running a `sh -c` wrapper and a web server stopped both and
   freed the port.
2. A dispatched general-purpose agent's background server outlived the agent; the coordinator's
   `TaskStop` on the reported id stopped it and freed the port.
3. A dispatched `todo-manager` agent had no `TaskStop`, even after it was added to its `tools:`
   line in-session (the edit was reverted).
4. Every `TaskStop` result returned a JSON object with the stopped task's `command` field, for
   example `"command":"cd …/scratchpad && python3 -m http.server 47955"`.
5. `nc -z localhost 47955` exited 0 while that server ran and 1 after `TaskStop`.

## Owned paths

`.claude/rules/worktree-isolation.md`, `.harness/rules/autonomous-execution.md`,
`.harness/rules/agent-delegation.md`, `.claude/commands/wrapup.md`, `.claude/commands/ws.md`,
`.claude/commands/worktree.md`, `.claude/commands/sweep.md`, `.harness/phases/prototype.md`,
`docs/build_tutorial.py` and its generated files.

## Discriminating check

Drift check with a wider word list, now including `docs/tutorial.md`:
`git ls-files .claude .harness AGENTS.md docs/tutorial.md | grep -v -e 'worktree-isolation.md$' -e '/skills/' -e '/tests/' -e '/bin/' | xargs perl -00 -ne 'print "$ARGV\n" if /TaskStop|background task|stop\w* (?:a |the |your |this )?(?:process|server|container)/i && /\b(container|teardown|test resources|test steps?|clean-?up|reported|unless|except|outside|own|else)\b/i'`
On round 3's head it would have caught the dispatch block ("test steps", "else"). On this version
it prints two files, both read: `.claude/commands/ws.md` (false hit — the § 1 bullet list is one
paragraph and "own" is from "the harness's own review") and `.harness/rules/autonomous-execution.md`
(the intended pointer line, which names Rule 10 and states no case of its own).
