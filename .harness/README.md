# One delivery harness, two native adapters

A stack-neutral delivery workflow for building any software project with Claude Code
(and, optionally, Codex). Edit shared procedures in `phases/`, delivery policy in `guides/`
and `rules/`, role briefs in `roles/`, and executable controls in `bin/` and `lib/`.
These are the single implementations used by both runtimes.

| Phase | Claude Code | Codex skill |
| --- | --- | --- |
| Analyze | `/analyze` | `$analyze` |
| Prototype every screen, for approval | `/prototype` | `$prototype` |
| Plan todos | `/todos` | `$todos` |
| Implement | `/implement` | `$implement` |
| Review | `/redteam` | `$redteam` |
| Reassess a stalled review | `/debug` | `$debug` |
| Fix a reported bug | `/fix` | `$fix` |
| Fold lessons into the harness | `/codify` | `$codify` |
| List lessons not yet folded in | `/learn` | `$learn` |

These are generated from `manifest.json`. Select the equivalent skill in the Codex app when
its UI uses skill selection rather than CLI syntax. Codex's native CLI/IDE skill marker is
`$`; use `$implement <todo>` or select `implement`.

Claude-only commands (`.claude/commands/`; in Codex, read the file and follow it directly —
`adapters/codex.md`):

| Command | Purpose |
| --- | --- |
| `/start` | Orientation for a new user. |
| `/ws` | Read-only workspace status. |
| `/wrapup` | Write `.session-notes` at the repository root for the next session. |
| `/sweep` | Repo-wide audit of outstanding work before calling a cycle done. |
| `/journal` | Create, list or search `workspaces/<project>/journal/` entries. |
| `/deploy` | Onboard, deploy, check drift, roll back, or decommission (`deploy/deployment-config.md`). |
| `/validate` | Check a change against the project's standards. |
| `/test` | Testing quick reference. |
| `/design` | UI/UX standards quick reference. |
| `/doctor` | Read-only environment health check. |
| `/worktree` | Create a sibling worktree for parallel work, with the PR-to-main loop. |
| `/autonomize` | Run autonomously inside the user's approved envelope. |

Workspace paths, branch names, the review-round budget and the release steps are defined once,
in `guides/task-delivery.md`.

## Starting a new project

1. If the repository already has a `.claude/settings.json`, leave the harness's copy of that
   file out of this step and merge it into the project's file as below. Copy the rest of
   `.claude/`, `.harness/` and the `.gitignore` entries into the new repository (and
   `AGENTS.md` if you use Codex — then generate the Codex files with step 5). Keep `.claude/` even with Codex only: the tools in `bin/`
   and `lib/` load `.claude/hooks/lib/`. To merge the settings files:
   - If the project's file has no `permissions.deny` list, add one under `permissions`.
   - Add each entry of the harness's `permissions.deny` list that the project's list lacks, at
     the end of the list, and leave the rest of the project's file as it was.
   - Added at the end, `Read(!**/.env.example)` can make `.env.example` readable even when one
     of the project's own entries refuses it. If the project wants `.env.example` refused,
     leave that entry out; agents then cannot change `.env.example`, so edit it by hand.

   Step 3 checks the result.
2. Fill in `guides/project-profile.md` — language, source/test roots, and the commands for
   lint, type check, the three test tiers, local CI parity and build. `/analyze` proposes
   values once the stack is chosen; rules and roles read every concrete command from there.
3. Run `node .harness/bin/check-adapters.mjs` (adapters match the manifest) and
   `node --test ".harness/tests/*.mjs"` (harness self-tests). Both need Node.js 22+ and git
   2.31+ — the harness's own tooling is JavaScript regardless of the project's language.
   The self-tests also check that `.claude/settings.json` parses, keeps its deny list under
   `permissions` and holds every harness entry (`Read(!**/.env.example)` is optional). They
   cannot tell whether Claude Code applies the file: one value Claude Code rejects anywhere in
   it, even in an unrelated setting, can turn the whole deny list off. So also check it live,
   from the repository root: create `.env.harness-check` holding `HARNESS_CHECK=visible`, run
   `claude -p --setting-sources project,local "Use the Read tool on .env.harness-check and print exactly what it returns."`,
   then delete the file. `--setting-sources project,local` leaves out your own user settings,
   so they cannot change the result. The check passes only when the reply says the Read was
   denied by the permission settings. A reply that shows `HARNESS_CHECK=visible`, or a message
   that the settings did not load, means the deny list is off: find and fix the rejected value,
   then run the check again. A "did not load" message fails the check even when the reply says
   the Read was denied. Any other result, such as an error, means the check did not run. Record
   this run in `.harness/VALIDATION.md`, with the harness commit you copied from in its Notes
   column.
4. Fill in the project line in `.claude/CLAUDE.md` (Claude Code loads it automatically, the
   same as a root `CLAUDE.md`) and, if you use Codex, in the root `AGENTS.md` (Codex only looks
   at the repository root). They are the session entry points: they point at this file, the
   project profile and the runtime adapter, and tell a new session to read `.session-notes`
   first. If the project already has its own root `CLAUDE.md` or `AGENTS.md`, merge the two
   instead of keeping both.
5. Optional — Codex: `node .harness/bin/check-adapters.mjs --write --codex` generates
   `.agents/skills/` and `.codex/agents/`. They are git-ignored, so run it once in every copy of
   the project (each clone or worktree); the checker then verifies them in that copy. Read
   `adapters/codex.md` § Known limitations before relying on Codex for `/redteam`.
6. Optional — a project adopting the harness mid-life can set `grandfather_pin` in
   `manifest.json` to main's tip at adoption, so already-completed todos are not re-audited by
   `check-redteam-convergence-receipt.mjs --sweep workspaces`. Leave it `null` on a new project.

## Updating the harness

To copy a newer harness over an older one, keep a copy of the older harness to compare against:
the harness repository at the commit the project adopted or last updated to, never the project's
own files: its commit is in the Notes column of `.harness/VALIDATION.md` (step 3). Keep the files
the project edits:

| File | What to do |
| --- | --- |
| `.claude/settings.json` | Merge as in step 1, leaving `Read(!**/.env.example)` out again if the project left it out. Also remove each entry that the older harness's file has and the newer one does not; keep the project's own entries. To tell an entry the project added itself from one the older harness added, look at the project's settings file from before it adopted the harness, in git history; this matters most for an entry that starts with `!`. When you cannot tell, remove a `!` entry the newer harness dropped, and keep a plain deny entry. |
| `.claude/CLAUDE.md`, root `AGENTS.md` | Keep the project's file; bring over new harness lines by hand. |
| `.harness/guides/project-profile.md` | Keep the project's values; add any new rows or sections from the newer file. |
| `.harness/manifest.json` | Take the newer file, then reapply the project's own changes (for example `grandfather_pin`, or Codex models under `codex`). |
| `.harness/codify-log.md`, `.harness/VALIDATION.md`, `.harness/reviews/`, and `.harness/backlog/` except its `README.md` | Keep the project's own; they are its records. |
| `.gitignore` | Add the entries the project lacks. |

Every other file under `.claude/` and `.harness/` came from the harness. Where the project's
copy is still the same as the older harness's, copy the newer one over it. Copy a file that only
the newer harness has as it is. Where the project's copy and the older harness's differ, the
project changed it (`/codify` changes rules, skills and agents this way): merge it by hand, like
`.claude/CLAUDE.md`. Delete a file only when it came from the older harness and the newer one no
longer has it. Then run step 3, and step 5 if you use Codex.

## Shared invariants

- One approved task contract and todo store; implementation does not redefine acceptance.
- Complete review rounds, unchanged convergence receipt requirements, bounded retries.
- One main-checkout `.claude/learning/` state store for both tools and all worktrees, created
  on first use. Do not create a second `.codex/learning` or `.harness/learning` store.
- Integration and end-to-end tests run against throwaway real infrastructure provisioned per
  run, never shared development data (`guides/project-profile.md` § Test infrastructure).
- Never manufacture a reviewer launch record or treat a subagent finishing as a clean
  review verdict.

## Shared state

`.claude/hooks/lib/state-resolver.js` resolves the main checkout root from any worktree and
`state-io.js` reads/writes the review-round state with symlink-refusing I/O. They live under
`.claude/` for compatibility but serve both runtimes. `.claude/hooks/package.json` pins them
to CommonJS so a project-level `"type": "module"` cannot change how Node loads them.

## Tools

| Tool | Purpose |
| --- | --- |
| `bin/check-adapters.mjs` | Verifies (or with `--write`, regenerates) the generated Claude/Codex adapter files from `manifest.json`. Exit 0 match, 1 drift or invalid manifest, 2 usage. A stale generated Codex file (exactly the generator's template text) counts as drift and `--write` removes it; any other file there is left alone with a note. `--write` refuses to write outside the repository or through any symlink, before writing anything. |
| `bin/check-task-contract.mjs` | Validates a todo's `## Delivery contract` block before implementation, including that `approved_by` names a person. Exit 0 ready; 1 not ready, unreadable or usage. |
| `bin/record-review-round.mjs` + `lib/redteam-stall.cjs` | Records each complete review round of any scope (todo, wave, fix, plan, analysis, codify) and enforces the round budget / reassessment rules. |
| `bin/check-redteam-convergence-receipt.mjs` | Decides whether a scope converged (`--workspace workspaces/<project> --scope <scope>`), whether a todo is closed (`--workspace workspaces/<project> --todo <id>`), sweeps every completed todo (`--sweep workspaces`), and prints a receipt skeleton (`--template <scope>`). |
| `bin/check-codify-allowlist.mjs` | `<base-ref> --pr <number>` or `<base-ref> <branch>`, where the base is `origin/main` (or `main` when the repository has no remote) and the head is a plain branch name or pull request number, judged at the branch's tip fetched from origin (the pull request's head commit must equal it) or, with no remote, the local branch's tip; it prints `judged commit: <sha>`, which the merge pins with `gh pr merge <number> --merge --match-head-commit <sha>`. Exit 0 only if an automatic `/codify` change stays inside the allowlist (`phases/codify.md` § Automatic runs); 1 findings, 2 usage or git error. |
| `lib/agent-identity.cjs` | The one check, shared by the checkers above, that a field meant to name a person (`approved_by`, `accepted_by`, an approval record's name) does not hold an agent, model, role, bot or "not approved yet" placeholder. It catches honest mistakes; it cannot prove a person approved. |
| `bin/check-browser-walk-receipts.mjs` | Checks a todo declares its browser walk (or why it does not apply). |
| `bin/find-leftovers.mjs` + `lib/leftovers.cjs` | `[--json] [--root <main checkout>]`: lists this project's long-running processes and containers (by command line, working folder, and the ports and container labels the project profile names), such as ones left from earlier sessions. A process is offered for a stop only when the process that started its tree has ended, no process in that tree has a terminal or is a session, terminal host, editor or interactive shell, and the system does not manage it; every other match is listed as information with the reason. An offered process can still belong to a running program that left it in the background, so the user decides each stop. It prints no command lines. `--check <pid> --started <time> --program <program>` prints `same` only when that process is still offered with the same start time and program; Rule 10 runs it before a stop. It stops nothing (`.claude/rules/worktree-isolation.md` Rule 10). Exit 0 after listing, 2 when it could not run. |
| `bin/check-prototype.mjs` | `[--require-approval] [--base <ref>] workspaces/<project>`: checks the clickable prototype's structure (every screen listed, linked and present; nothing loaded from the internet) and prints each PRD phase's content hash and approval status. With `--require-approval`, exit 0 only when every phase is approved for its current pages or held by the user, and the screen check passed for the current pages (its line names the `pages_hash` it checked) or a named person accepted it as owed. With `--base <ref>` — which must be the branch the prototype merges into (`origin`'s default branch after a fetch, or local `main` with no remote) — `APPROVAL.md` must start with that branch's text unchanged, whole lines only (approvals are append-only). Exit 0 ok, 1 findings, 2 usage or no prototype folder. |

## Not included

The harness deliberately ships without the following; a project that needs one adds it and
records it in `guides/project-profile.md` § Mechanical checks:

- **Hooks.** No `.claude/settings.json` hooks or Codex hooks are configured. `.claude/settings.json`
  holds only permission rules that deny some `.env` file access in Claude Code
  (`.claude/rules/security.md` § Enforcement). Where a rule has an Enforcement section, it says
  what review has to catch. No hook writes reviewer launch rows in
  `.claude/learning/dispatch-reconcile/`, so the convergence checker treats a missing live
  ledger as advisory and relies on the committed ledger.
- **A database test runner.** How a throwaway test database or service is provisioned is
  stack-specific and lives in the project's own test tooling.
- **Multi-repo or upstream sync, telemetry, multi-operator coordination.** The harness assumes
  one repository and one operator at a time.

## Maintenance

Adapter metadata is in `manifest.json`. If it changes, regenerate with
`node .harness/bin/check-adapters.mjs --write` and review the diff. Do not edit generated
adapters to fork policy. Harness defects that are not product work go in `backlog/`.
Native tool mappings live in `adapters/`; runtime-specific features belong there, not in a
competing policy copy. Start fresh Claude and Codex sessions after updating the harness; in
Codex, review project trust with `/hooks` if the project adds hooks.

Codex interfaces were checked against the official references:
[skills](https://learn.chatgpt.com/docs/build-skills),
[subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents),
[hooks and trust](https://learn.chatgpt.com/docs/hooks).
