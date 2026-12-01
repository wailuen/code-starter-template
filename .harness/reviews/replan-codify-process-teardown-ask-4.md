# Decision record — codify-process-teardown-ask, debug round 4

Branch: `docs/codify-process-teardown-ask`, debug round head f9c3c07f913f535548dc657379dc0971b9c7c4b2. Round 3 (258b585, the design chosen in
`replan-codify-process-teardown-ask-3.md`) was NOT_CLEAR on both lenses; the three-round cap is
spent, so this is the single debug round (`"debug": true`, lenses `correctness-debug` and
`security-debug`).

## Open findings going in (BUG / INVEST-NOW from round 3)

- agent-taskstop-unavailable: dispatched agents have no `TaskStop`, so "an agent stops its own
  task" could not be followed.
- worktree-folder-name-mismatch: the search named the worktree folder after the local folder;
  `/worktree` uses the remote name.
- test-infra-teardown-conflict: Rule 10 did not say how the profile's test provisioning and
  clean-up relate to it.
- sec-r3-attached-compose-stops-shared-service: the "attached compose" instruction could stop a
  shared service another session started.
- sec-r3-label-blind-below-row, sec-r3-accented-repo-silent-miss, sec-r3-tmpfs-data-lost-on-stop,
  sec-r3-cmdline-unanchored-match.

## Mechanism of non-convergence

Fix by addition. Each round added labels, branches and claims to the search and the rule, and
each addition drew new findings: findings went 15, 14, 23 as Rule 10 grew. Two of round 3's
worst findings were instructions nobody had exercised (an agent's own task stop, attached
compose). The search had become a program whose test suite was the review.

## Chosen approach: fix by deletion, and build only on observed tool behaviour

Observed on 2026-11-29 in this session before editing:

1. A dispatched general-purpose agent started `python3 -m http.server 47933` as a background
   task (task `bx8rp4yqk`, PID 37404). After the agent finished, the server was still running.
2. The coordinator called `TaskStop bx8rp4yqk`: PID 37404 gone, port 47933 free.
3. A dispatched `todo-manager` agent, after `TaskStop` was added to its `tools:` line in this
   session, still reported only Read, Bash and advisor — the frontmatter change did not take
   effect, so agents are not relied on to stop their own tasks. The test edit was reverted. The
   coordinator stopped that agent's task (`b9o3motmt`) with `TaskStop`: success.
4. Earlier: a coordinator task running a wrapper plus a web server, stopped with `TaskStop`,
   took both down and freed the port.

So: agents report their task ids; the coordinator stops them with `TaskStop`. Deleted: the
attached-compose instruction (containers are never stopped without a question, except the
project's own test command's throwaway containers); the command-line search pass (unanchored);
the labels that implied a recommendation (`folder gone`, `no parent`, `under`, `folder
unknown`); the "keeps its data" claims; the "Tested" paragraph (moved here). The search is
stated to be a list of leads that can miss things; safety rests on the tool handle, the user's
yes and the re-check. It now stops loudly for a non-ASCII or backslash path and says when
Docker did not answer; it reads `git worktree list` and both possible `/worktree` folder names.

## Owned paths

`.claude/rules/worktree-isolation.md` (Rule 10, Enforcement, MUST NOT),
`.claude/commands/wrapup.md`, `.claude/commands/ws.md`, `.harness/rules/agent-delegation.md`,
`.harness/guides/project-profile.md`, `docs/build_tutorial.py`, `docs/tutorial.md`,
`docs/tutorial.pdf`.

## Boundary assumptions

Without the user, an agent or coordinator stops only a task id the tool returned to its own
call or that an agent it dispatched reported. Every other stop, any container stop or removal
outside the project's own test command, and any data deletion needs the user's yes. Sessions,
terminal hosts and other projects are never offered. `.harness/rules/autonomous-execution.md`
is unchanged.

## How the search block was tested (macOS, 2026-11-29)

In zsh and bash, from the main checkout and the linked worktree, with planted processes and a
container (each stopped afterwards by PID or id): loops in the repository and in the worktree
listed as `lead`; a loop in the look-alike folder `../code-starter-template-old` not listed; a
tmux server `terminal host` and its window `in terminal host <pid>`; this session's helpers
`session 83773`; a running container labelled with the worktree folder listed with its uptime;
with `DOCKER_HOST` pointing at a missing socket, `containers: NOT CHECKED — docker did not
answer: …`; from a repository at a path with `é`, from one with a backslash, and from outside
any repository, the block stopped with its message (exit 1). Not tested: Linux, a real npm
install of Claude Code, a real Codex session, `TaskStop` after a session resume.

## Discriminating experiment

Dispatch an agent with the literal dispatch sentence from `.harness/rules/agent-delegation.md`;
it starts a server as a background task and reports the id. Pass: the coordinator's `TaskStop`
on that id frees the port, and no step of Rule 10 tells anyone to stop that server by PID.
Run on 2026-11-29 (items 1-3 above): passed.
