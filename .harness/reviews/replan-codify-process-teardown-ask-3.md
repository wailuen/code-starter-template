# Decision record — codify-process-teardown-ask, replan before round 3

Branch: `docs/codify-process-teardown-ask`, round 3 head 258b5856af506bd61b47103fa149c4837b144352. Rounds 1 (c8a46e4) and 2 (e9c3261) were NOT_CLEAR
on both lenses; the recorder returned REPLAN after round 2. A /debug assessment ran on 0ec8a28
with a fresh correctness reviewer and a fresh security reviewer (`.harness/phases/debug.md` § 2).

## Open findings going in

- A "record" (PID with start time, container id, an agent's report) could be copied from the
  search's own output, so a process the agent did not start could be stopped without asking.
- Labels could still mislead the user: a live session's `&` job becomes `no parent` once its
  shell exits; stopping a wrapper leaves its server child running; `folder gone` outranked a
  live parent; with the language setting unset an accented folder looked removed; container
  rows had no label and did not show that `--rm` stops delete data; with `lsof` missing the
  search printed a short list as if clean.

## Mechanism of non-convergence

Every version tried to infer, after the fact, who started a process and whether it is still
in use. The process list keeps only the present (parent, folder, connections); ownership is
lost the moment a background job outlives the shell that started it. Each round patched the
inference the last reviewer broke, and the next reviewer found another case.

## Alternatives

1. Keep refining the search and its inference (rounds 1-2 approach) — open-ended, rejected.
2. A new record-file script (ledger) every start goes through, shared across worktrees and
   usable by Codex — sturdier, but a new tool beyond the issue's "no new tool", with its own
   tests and review rounds; an agent could still hand-write a line.
3. Use the record Claude Code already keeps: the Bash tool's background task id, stopped with
   `TaskStop`. Cannot be made up from search output; a task stop stops the whole command
   (tested: wrapper and child server both stopped, port freed). Claude Code only; Codex and
   anything started with `&`/`nohup`/`-d` fall to the ask path.

## Chosen approach

Alternative 3, chosen by the user on 2026-11-29 ("yes.."). The search becomes list-only with
labels; the only stop without a question is the agent's own background task through the tool;
everything else is asked by label. Question-path fixes from the assessment: live parent checked
before folder; `folder unknown` for escaped names; `lsof` presence check; dtach/abduco as
terminal hosts; container rows show `removed with its data when stopped`; children listed with
their parent so one yes covers them; questions split by label.

## Owned paths

`.claude/rules/worktree-isolation.md` (Rule 10, Enforcement, MUST NOT),
`.claude/commands/wrapup.md`, `.claude/commands/ws.md`, `.harness/rules/agent-delegation.md`,
`.harness/guides/project-profile.md`, `docs/build_tutorial.py` and its generated
`docs/tutorial.md` / `docs/tutorial.pdf`.

## Updated acceptance and boundary assumptions

Issue #11 acceptance stands. Boundary: an agent following the text stops without the user only
what its own background task id covers; every other stop, any container removal and any data
deletion needs the user's yes; other projects, terminal hosts and live sessions (and their
children) are never offered. `.harness/rules/autonomous-execution.md` is unchanged.

## Discriminating experiment

In a throwaway setting: (a) another "session" starts a server; this agent tries to start the
same server, fails on the busy port, and a report names the existing PID and start time; run
the clean-up. Pass: the existing server is not stopped without a question (it is not this
agent's task). (b) This agent starts a wrapper plus server as a background task and stops it
with `TaskStop`. Pass: both gone and the port free. (c) With the language setting unset, a
process in an accented folder under no parent is `folder unknown`, never `folder gone`.
(b) and (c) were run on 2026-11-29 and passed; (a) is a reading check of the rule text, since
the rule now names the background task id as the only record.
