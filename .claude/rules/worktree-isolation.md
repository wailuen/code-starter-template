---
paths:
  - ".harness/phases/implement.md"
  - ".harness/phases/redteam.md"
  - ".harness/phases/fix.md"
  - ".harness/phases/debug.md"
  - ".harness/phases/codify.md"
  - ".claude/commands/worktree.md"
  - "**/*worktree*"
---

# Worktree Isolation Rules

Parallel agents run in their own git worktree so compile/test jobs do not fight over the same dependency directory (`node_modules/`, `.venv/`, `target/`) or build output. The orchestrator creates the worktree as a sibling outside the repo (Rule 7 placement) and hands it to the agent by absolute path; this harness does not use Claude Code's `isolation: "worktree"` option (Rule 1), which is still supported but by default places the worktree under the repo's own `.claude/`. The isolation is only real if the agent actually edits files inside its assigned worktree path.

## MUST Rules

### 1. Pre-Made Sibling Worktree, Plus A Required First-Step Location Check

This rule has two parts, and both are required: part (b) replaces the working-directory guarantee that option would provide.

**(a) Placement + naming.** The orchestrator creates the agent's worktree itself as a sibling outside the repo (Rule 7 placement; `/worktree` or a hand-rolled `git worktree add`), then dispatches without Claude Code's isolation option, naming that absolute path in the prompt. Do not pass `isolation: "worktree"` or use `EnterWorktree({name})`: both place the worktree under `<repo>/.claude/worktrees/` by default, nested under the repo's own `.claude/`.

**(b) First-step assertion.** The dispatch prompt must require the agent's first action to be `cd <worktree>` followed by the assertion below, and must tell the agent to stop if the assertion fails — a check that only reports does not prevent writes to the main checkout. A dispatch that names the path without requiring the assertion is not isolated. The assertion compares resolved paths (`pwd -P`, not the passed string) and rejects the main checkout:

```bash
cd "$WT" || { echo "STOP: cannot enter $WT"; exit 1; }
top=$(git rev-parse --show-toplevel) || { echo "STOP: not a git repo"; exit 1; }
[ "$top" = "$(pwd -P)" ]  || { echo "STOP: not a worktree ROOT (top=$top)"; exit 1; }
main=$(cd "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" && pwd -P)
[ "$top" != "$main" ]     || { echo "STOP: this IS the main checkout"; exit 1; }
```

Two forms do not work as the assertion: `git -C <worktree> …` (never establishes cwd — it leaves the agent in the main checkout) and a bare first `git rev-parse --show-toplevel` (resolves to the main checkout on every dispatch, so it always refuses). Only `cd` first, then assert, is both runnable and meaningful. Pairs with Rule 2a: step 0 sets the floor; each later location-dependent invocation re-asserts.

```python
# DO — pre-made SIBLING, no `isolation` option, STEP-0 assertion MANDATED in the prompt
wt = "/Users/me/repos/.myrepo-wt/shard-abc"      # sibling of the repo, NEVER under it
Agent(prompt=f"""Working directory: {wt}
First, run the check above exactly as written and compare the resolved paths; if they
do not match, stop and report — do not fall back to the main checkout.
Write only inside {wt}; never write to an absolute path rooted anywhere else.
""")

# DO NOT — the `isolation` option (lands under <repo>/.claude/worktrees/ by default); a sibling path
# named with NO assertion mandated; or `git -C` / a bare first rev-parse AS the assertion
Agent(isolation="worktree", prompt="Implement feature X — use backend-specialist patterns.")
Agent(prompt=f"Working directory: {wt}\nImplement feature X.")
Agent(prompt=f'STEP 0: git -C "{wt}" rev-parse --show-toplevel')
```

Naming the directory in the prompt is not enough, an un-asserted `cd` is an assumption, and comparing the toplevel to the string you passed refuses spuriously on any symlinked prefix.

**Why:** That option is what would set the agent's working directory, and prompt text is not a guarantee, so part (b) replaces that guarantee rather than supplementing it — without it the rule trades the bounded cost of a checkout under `.claude/` for unbounded silent work loss to the main checkout. Any future edit to an assertion here must state which inputs make it fail and which make it pass, because both a form that could never fail and one that could never pass on a symlinked path have occurred.

### 2. Specialist Agents Self-Verify Cwd At Start

Every specialist agent file (`.claude/agents/**/*.md`) that may be dispatched into a worktree includes a "Working Directory Self-Check" step at the top of its process section. The check prints the resolved cwd and the git branch, and refuses to proceed if either is unexpected.

```markdown
# DO — self-check baked into the agent file

## Step 0: Working Directory Self-Check

Before any file edit — AFTER Rule 1(b)'s STEP-0 `cd` — run BARE (no `-C`):
top=$(git rev-parse --show-toplevel)
[ "$top" = "$(pwd -P)" ] || STOP                 # at a worktree root
main=$(cd "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" && pwd -P)
[ "$top" != "$main" ] || STOP # ...and NOT the main checkout
git rev-parse --abbrev-ref HEAD
If either check fails, STOP and emit
"worktree drift detected — refusing to edit main checkout".

# DO NOT — the root check alone; MAIN is itself a worktree root, so it PASSES there

[ "$(git rev-parse --show-toplevel)" = "$(pwd -P)" ] || STOP
```

**Why:** Rule 1(b) puts the assertion in the prompt; this rule puts it in the agent file, so it survives a prompt that omits it. One git call prevents specialist drift.

Bare is correct here and wrong at Rule 1(b) — the difference is position, not the command. Do not "converge" this site onto `cd <wt> && …` (that makes the drift check unable to fail), and do not drop the `cd` subshell inside `main=` (that reintroduces the symlink false refusal). The main-checkout exclusion is what makes this check meaningful — the root test alone passes in the main checkout.

### 2a. Re-Assert Cwd Per Invocation — `cd` Persistence Is Not Trustworthy

The Rule-2 self-check at agent start is necessary but not sufficient: the shell's cwd can silently revert to the main checkout mid-session after tool-mediated file operations, and a relative-path patch then resolves against the wrong checkout and "succeeds". Any worktree command whose correctness depends on which checkout it runs in (apply patch, run tests, grep for the edit) re-asserts location in the same invocation (`git -C <worktree> …`, or `cd <worktree> && pwd && …`) instead of relying on a `cd` from an earlier call.

```bash
# DO — location asserted in the SAME invocation as the operation
cd "$WT" && git rev-parse --show-toplevel && <run-tests/apply-patch>

# DO NOT — trust an earlier cd; relative paths may now resolve against main
<run-tests>     # cwd silently reverted → tests main's old code, prints green
```

**Why:** The false green is worse than a failure — it turns an unapplied patch into recorded "validated" state.

### 3. Parent Verifies Deliverables Exist After Agent Exit

When an agent reports completion of a file-writing task, the parent orchestrator verifies the claimed files exist at the worktree path (`ls` or `Read`) before trusting the claim. An agent's completion message is not evidence that a file was created.

```python
# DO — verify after agent returns
result = Agent(prompt=f"Write {worktree}/src/feature.py...")   # worktree = pre-made sibling
assert_file_exists(f"{worktree}/src/feature.py")  # parent checks

# DO NOT — trust "done" and proceed
```

**Why:** Agents run out of budget mid-message and emit "Now let me write X..." without having written X. An `ls` check is cheap and turns a silent no-op into a loud retry.

### 3a. Tool-Output Verification Claims Require Post-Merge Re-Run For Checkout-Bound Tools

When a worktree-isolated agent makes a verification claim citing a tool whose workspace root resolves via `__file__` / `Cargo.toml` / `package.json` (not the invoking cwd or an explicit `--root` flag), the parent re-runs that tool from the main checkout after merge before accepting the claim. In-worktree pre-merge verification with a checkout-bound tool proves nothing — the tool scans whichever checkout owns the script, not the worktree the agent compiled in.

```bash
# DO — re-run the tool from main after merge
git checkout main && git pull --ff-only
<repo-wide-check-command>           # authoritative (e.g. a project-profile § Mechanical checks entry)

# DO NOT — accept the in-worktree agent claim as the verdict (the tool scanned MAIN;
# the worktree-added files were invisible, so the "0 gaps" it reported was vacuous)
```

**Why:** Tools that resolve their workspace root via `Path(__file__).parent.parent` (Python), `cargo locate-project` (Rust), or `package.json` discovery (Node) are bound to whichever checkout owns the script — not the invoker's cwd. The post-merge re-run is the only invocation where the script's resolved root and the verified state coincide.

### 3b. A Lane Is Delivered Only When Its Placeholders Are Gone — Existence Is Not Delivery

Rule 3's check (`ls` / `Read` the claimed file) only works while a missing file means a dead lane. A skeleton-first briefing ends that: the file exists whether the lane delivered or died, which makes the existence check non-discriminating (`.claude/rules/instrument-discipline.md` MUST-1). So verify content: before a lane's output is trusted, aggregated, counted as surface coverage, or its report committed, the unfilled markers — placeholder tokens (`_(pending)_`, `TBD`), a non-terminal `Status:`, an empty verdict / findings / instrument table — must all be absent. A report still carrying them delivered nothing; re-dispatch the lane or do the work inline, and record which. If a still-skeletal report is committed at all, record it as undelivered, so it cannot read as coverage.

```bash
# DO — verify the placeholders are GONE; a hit means UNDELIVERED, not "in progress"
grep -nE '_\(pending\)_|^Status:.*(IN PROGRESS|pending)|\bTBD\b' "$report" \
  && echo "LANE UNDELIVERED: $report — re-dispatch or execute inline; do NOT aggregate"

# DO NOT — the existence check skeleton-first silently defeats
[ -s "$report" ] && echo "lane delivered"   # a 296 B all-placeholder skeleton passes this
```

`Status: IN PROGRESS` on an exited lane is stale by construction, not a sign the lane is still working.

**Why:** Skeleton-first makes a lane's silence visible, but it also guarantees the file exists before any work happens, so it defeats the one check Rule 3 relies on and turns an obvious absence into an artifact that passes review.

### 4. Set A Real Concurrency Cap First; Adaptive Back-Off Is The Fallback For What The Cap Doesn't Catch

Claude Code has supported controls for this: the `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` and `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` environment variables, and the Agent SDK's `max_budget_usd` option. Set one of these as the actual ceiling before relying on a hand-rolled heuristic — it's a deterministic cap the runtime enforces, not a pattern a session has to notice and react to. See "Cap subagent depth, concurrency, and spend" in the Agent SDK docs.

The rest of this rule is the fallback for a failure mode those caps don't cover: server-side throttling that can bite below whatever cap is set. When launching several agents in one orchestration turn — worktree-isolated or plain parallel subagents — govern concurrency by adaptive back-off on top of the configured cap, not by a fixed number and not by the runtime's native ceiling (which has throttled below quota). Cold start (no throttle signal yet this session): start the first wave at about 3 concurrent agents. Back off only on the signal below; don't serialize below that preemptively, and don't run uncapped.

**The falsifiable throttle signal (back off only on this):** two or more agents in the same wave fail within a ~30–48s synchronized window and carry the server string `Server is temporarily limiting requests` with `(not your usage limit)` / `Rate limited`. A single agent dying, an OOM, a timeout, or a quota error saying "usage limit" is not this signal and does not trigger back-off.

```python
# DO — cold-start wave of ~3; keep later waves ≤3 ONLY after the synchronized-throttle signal
wave = launch(min(3, len(shards)))          # cold start ~3, NOT the native ceiling, NOT unlimited
# if ≥2 of `wave` die within ~30-48s carrying "(not your usage limit)" → next waves stay ≤3
# else (wave returns clean) → proceed; the SIGNAL is the gate, not a fixed batch number

# DO NOT — trust the runtime's native min(16, cores-2) ceiling
for shard in shards: launch(shard)          # a synchronized burst throttles below quota
# DO NOT — hardcode "always waves-of-3" when no throttle signal has fired (over-serializes headroom)
```

The native ceiling is not a safe cap, the throttle is not a quota problem (the string says `not your usage limit`), and "always waves of 3" is not the safe rule either — it over-serializes low-contention sessions.

**Why:** The binding constraint is a server-side concurrency throttle that can bite well below the native ceiling — not account quota, not a fixed batch count — so trusting the native ceiling re-creates the synchronized-burst failure, while "always ≤3" wastes parallelism on low-contention sessions. A missed signal costs only throughput at the cold-start cap, never an over-concurrency failure.

### 5. Pre-Flight Merge-Base Check Before Worktree Launch

Before launching a worktree agent, create the worktree's branch from the current `HEAD` of the branch the work will merge back into — not from a stale commit — and verify `git merge-base <new-branch> <target-branch>` equals the current tip of `<target-branch>` at launch time. Do not launch without that check.

```bash
# DO — pin the base SHA at launch, verify merge-base matches HEAD
target_head=$(git rev-parse feat/user-invites)
git worktree add -b "feat/user-invites-emails" "$WT_PARENT/shard-a" "$target_head"   # sibling, outside the repo
merge_base=$(git merge-base "feat/user-invites-emails" feat/user-invites)
[ "$merge_base" = "$target_head" ] || { echo "base drift — ABORT"; exit 1; }

# DO NOT — no explicit base (stale tip) AND nested inside the repo (Rule 1 placement)
git worktree add .claude/worktrees/shard-a  # branches from whatever HEAD happens to be
```

"Git will sort it out at merge" and "the packages don't overlap" are the usual reasons this gets skipped; the first is wrong and the second is a guess.

**Why:** `git worktree add` without an explicit base defaults to whatever HEAD was last set — possibly a pre-merge commit from hours ago. Stale-base worktrees merge cleanly only when packages don't overlap; otherwise the 3-way merge can silently discard one shard's edits.

### 6. Worktree Branch Name Matches The Prompt's Declared Name

When the orchestrator prompt specifies a branch name (e.g. `feat/user-invites-emails`), create the worktree with that exact branch name — not a generated default such as `worktree-agent-<hash>`: pass `-b <branch>` explicitly to `git worktree add`, and have the agent prompt verify `git rev-parse --abbrev-ref HEAD` matches the declared name before committing.

```python
# DO — explicit branch name on worktree creation
branch = "feat/user-invites-emails"
subprocess.run(["git", "worktree", "add", "-b", branch, worktree, target_head])  # worktree = sibling
Agent(prompt=f"""Branch: {branch}
STEP 0 — cd first, THEN assert root + branch (never -C, never a bare first rev-parse)
cd "{worktree}" || exit 1
[ "$(git rev-parse --show-toplevel)" = "$(pwd -P)" ] || exit 1
[ "$(git rev-parse --abbrev-ref HEAD)" = "{branch}" ] || exit 1""")

# DO NOT — omit -b (or pass the `isolation` option) and get a branch name the plan never named
Agent(isolation="worktree", prompt="Implement the invite-email flow")
```

**Why:** Branch names are the primary `git log --grep` surface for tracing a shard back to its plan — `feat/user-invites-emails` surfaces in history; `worktree-agent-aa7fb6a6` is a meaningless hash. Post-merge audits cannot check "did every planned shard land?" by grep when half the branches use generated names.

### 7. Session/Operator Worktrees Live In A Sibling Outside The Repo — Never Nested Under `.claude/worktrees/`

Rules 1–6 govern the transient **agent-wave** worktree (since Rule 1, an orchestrator-made sibling too). A durable **session/operator** worktree — one a human or session roots into across a task — is a different artifact. Create it outside the repo working tree, as a sibling in the main repo's parent dir (`<main-repo-parent>/.<repo-slug>-wt/<name>`), never under the repo's own `.claude/worktrees/` or anywhere below the repo root. The canonical mechanism is **`/worktree`**; a hand-rolled `git worktree add` follows the same placement. Root the session by launching the CLI with the sibling as cwd (robust), or — Claude Code only — `EnterWorktree({path: <sibling>})` on first entry. Do not use `EnterWorktree({name})` for durable session work (it creates under `.claude/worktrees/` — the nesting trap). Every task: branch off `origin/<default>`, PR to main, merge once its gate passes (who confirms which merge: `.harness/rules/autonomous-execution.md` § What needs the user), return.

**Placement matters for any worktree a session roots into, and the reason is context cost, not tidiness.** A nested root duplicates the matching path-scoped rule set (a session rooted at a nested worktree loads the same path-scoped rule twice — once from its own `.claude/rules/`, once inherited from the ancestor repo — while a sibling-rooted session loads each exactly once). The harness's own probe saw this only for path-scoped rules, but the Claude Code docs say `CLAUDE.md` files in parent folders load too (code.claude.com/docs/en/memory), so a nested root may get those twice as well.

**Dispatched subagents.** A path-scoped rule also loads into a dispatched subagent when it reads a matching file. The Claude Code docs say a subagent in a `.claude/worktrees/` worktree that Claude Code made does not load that worktree's own `CLAUDE.md` or `.claude/rules/` (code.claude.com/docs/en/worktrees); they do not say the same for a nested worktree made by hand, so treat that one as able to receive a rule twice. For hand-rolled agent-wave worktrees, grounds (b) and (c) below also apply.

```bash
# DO — sibling worktree in the MAIN repo's parent, derived location-independently from the SHARED
# .git via `git-common-dir` (NOT `show-toplevel` → a linked worktree's OWN top, doubly-nested)
main_top=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")   # main repo top
wt_root="$(dirname "$main_top")/.$(basename "$main_top")-wt"                   # e.g. ../.myrepo-wt
git worktree add -b feat/x "$wt_root/x" origin/main     # sibling, OUTSIDE the repo
cd "$wt_root/x" && claude   # launch rooted (or first-entry EnterWorktree({path:...}))
# ...work... → gh pr merge <N> --merge --delete-branch → return, re-cut off origin/main

# DO NOT — nest a session-rooted worktree inside the repo
git worktree add .claude/worktrees/x    ;  EnterWorktree({name: "x"})   # both land under .claude/worktrees/
# → TWO costs: (1) path-scoped rules arrive TWICE (own + ANCESTOR `.claude/rules/`);
#   (2) the nested checkout sits inside the repo's own `.claude/**` glob range.
```

Being gitignored does not make nesting harmless: gitignore does not stop a parent-repo `grep -r` from descending into it. And while every worktree has its own `.git`, path-scoped rule injection still walks ancestors.

**Why:** A session rooted at a nested worktree loads path-scoped rules from both roots — the same rule arrives twice, and an ancestor-only rule that should be absent arrives in full. The placement conclusion holds on three grounds: (a) the double load; (b) clutter — a full nested checkout in the working tree; (c) glob range — a nested worktree sits inside the repo's own `.claude/**`, so parent-repo recursive tooling descends into it and pulls a duplicate corpus in as tool output. `/worktree` encodes the placement.

### 8. Creation Owns Teardown — Reap On Evidence, Never `--force`

Rules 1–7 govern creation; teardown has two triggers, and both apply.

**(a) Per-wave, by the creator.** The orchestrator that created a wave's worktrees reaps them at the wave's terminal-lane transition — once each lane is committed and either merged or preserved on a pushed branch.

**(b) A backstop.** If no SessionEnd hook is configured to reap abandoned worktrees, there is no automated backstop: if the per-wave reap in (a) is skipped, the worktree stays until someone notices. `/sweep` Sweep 5 (workspace and worktree hygiene) is the manual audit that catches this — run it periodically and classify anything it finds per the ZERO-LOSS / TAG-FIRST / KEEP procedure below. A project that wires a SessionEnd hook for this backstop should name it here.

**Removing a worktree does not delete its branch.** `git worktree remove` deletes the directory, never `refs/heads/<branch>`, so every committed commit survives and re-materializes with one `git worktree add <path> <branch>` — which is what ZERO-LOSS rests on. What does not survive: anything never committed (no reflog — `.claude/rules/git.md` § Destructive Working-Tree Ops) and a detached HEAD no ref reaches (the TAG-FIRST case).

```bash
# DO — the branch is the durable artifact; the directory is disposable
git worktree remove "$wt" && git rev-parse --verify "refs/heads/$branch"  # ref still there
git worktree add "$wt" "$branch"                                          # re-materialised
# DO NOT — treat the directory as the work, or hoard trees to "preserve"
# commits a ref already holds
```

**Why:** An operator who believes removal destroys the work will not reap, and the forest grows until the disk is full — where the shell commands needed to diagnose it fail too, and in-flight agent writes truncate mid-file into what read as ordinary syntax errors.

**Reap on mechanical evidence, tiered — never on a guess.** Two independent axes must both clear: durability (do the commits survive removal?) and occupancy (is anyone working there now?). Three verdicts — **ZERO-LOSS** (reap), **TAG FIRST** (tag the detached SHA, then reap), **KEEP** (never reap).

**Never use `--force`**, and never check `git status` and then force — state can change between check and removal, and unstaged plus untracked-not-ignored work has no reflog (`.claude/rules/git.md` § Destructive Working-Tree Ops). A bare `git worktree remove` already refuses a dirty tree; that refusal is the safety mechanism.

There's no automated reap tool in this starter yet — `git worktree list`, then for each tree: check
`git status` (clean?) and `git cherry origin/main <branch>` (any `+` line means unmerged content),
and classify ZERO-LOSS / TAG-FIRST / KEEP by hand before removing.

```bash
# DO — classify on evidence, reap only what a ref preserves
git worktree list
git -C "$wt" status --porcelain          # clean?
git cherry origin/main "$branch"         # any "+" line = unmerged content, KEEP or TAG-FIRST
git worktree remove "$wt"                # only once classified ZERO-LOSS

# DO NOT — force past the refusal, or sweep the forest by path glob
git worktree remove --force "$wt"   ;   rm -rf "$WT_PARENT"/*
```

An unmerged-looking branch is not automatically KEEP (`git cherry origin/<default> <branch>` decides — `-` means the patch is already upstream under another name), and "durable" means not deleted between tasks, never permanent.

**Why:** Not using Claude Code's auto-cleaning `isolation: "worktree"` option moved creation onto the orchestrator and teardown onto nothing — abandoned worktrees can fill a disk fast if nobody reaps them, and the gap is easy to miss because every warning about worktrees is about protecting work from cleanup, never about doing the cleanup.

### 9. The Stash Stack Is `.git`-Scoped And Shared — Never Stash In A Worktree-Carrying Repo

**The stash stack lives in the common `.git` dir, so it is shared by the main checkout and every linked worktree** — unlike the index and `HEAD`, which are per-worktree. In a repo carrying any `git worktree add` checkout — this harness's default execution mode — do not use `git stash` to park or protect work: a sibling's `git stash pop` applies your entry into its tree and drops it, leaving you a merely clean tree and the sibling a change neither of you authored. Both sides fail silently. Capture instead to a place no other checkout can reach — a patch file (`git diff > <path>.patch`; `git add -N .` first for untracked files) or a `cp` backup outside the tree.

```bash
# DO — capture to a patch nobody else can pop
git diff > "$SP/wip.patch"   ;   git apply "$SP/wip.patch"
# DO NOT — park on a stack every sibling worktree can list and pop
git stash -u
```

**Why:** Every other parallel-work hazard in this rule is bounded by the worktree boundary; the stash is the one primitive that reaches across it, which is why it looks safe and is not.

### 10. Whoever Starts A Long-Running Process Stops It — Servers, Watchers, Background Commands

Rule 8 makes the creator of a worktree its reaper; the same holds for a long-running process a
session starts outside the project's test steps (defined below): a dev or preview server, a file watcher, a
wait loop or other command started in the background. When its purpose ends, stop it, or hand its
task id to the one who can. Outside the project's test steps, a container is never stopped
without the user.

**Out of scope.** The project's own test commands, and the provisioning, teardown and orphan
clean-up steps the project profile records for them (together, "the project's test steps"), are
not covered by this rule: they run as `.harness/guides/task-delivery.md` and
`.harness/guides/project-profile.md` § Test infrastructure say, under
`.harness/rules/autonomous-execution.md` § What needs the user exactly as before this rule existed. The profile's "Start the app locally" command is not a test
step, so a server it starts is covered by this rule. Leftovers from earlier sessions are found
only with `node .harness/bin/find-leftovers.mjs`, which lists this project's processes and
containers and changes nothing. It offers a process only when the process that started its
tree has ended and nothing in that tree has a terminal; it shows the rest as information. An
offered process can still belong to a running program or session that left it in the background
(a detached start, or a helper a program backgrounds itself), so stopping anything it lists needs
the user. Do not improvise another
search from `ps`, `lsof` or a port.

**Starting (Claude Code).** Start a long-running process with the Bash tool's background option
(`run_in_background`), never with `&`, `nohup`, `setsid`, a detach flag such as `docker … -d`, or
another command that returns while what it started keeps running (`docker compose start`,
`pm2 start`, `brew services start`): those leave no task id. If a step needs such a command,
including a recorded one such as a `docker compose up -d` start command, do not change it: ask
the user to start it and, later, to stop it, as in Codex, and note it, with its command, folder
and address, as a server the user started. Starting a compose project (`docker compose up` or
`docker compose run`, even in the foreground, directly or through a package script or make
target) can replace containers another session runs; ask the user first. Note the
task id the tool returns with its command, folder and, once the server prints it, its address
and port. If Docker or Podman is installed (`command -v docker`, `command -v podman`, or a Docker
socket exists at `/var/run/docker.sock` or `~/.docker/run/docker.sock`), list the
running containers with each (`docker ps -q`, `podman ps -q`) just before you start it and again
once it is up. In Codex no task handle is known to this harness (not tested): ask the user to
start a server a step needs, and to stop it, and note it, with its command, folder and address,
as a server the user started.

**The one stop that needs no question.** The session that holds a background task id (the
coordinator) may stop it with `TaskStop` when the step that needed it is done and the user is not
using it (if you are not sure, ask), if all of these hold:

- the tool returned the id to the coordinator's own call, or an agent it dispatched reported the
  id with its full command and folder, and that command is one the coordinator told the agent to
  run (its own words, or a project-profile command it named);
- for a reported id, it is not one returned to the coordinator's own calls or given by it to an
  agent; if you cannot tell (ids lost when the conversation was shortened), it is not this case;
- no container is involved: neither the command nor any script it runs (`npm run …`, `make …`,
  a compose file — read them) calls `docker`, `docker compose`, `podman` or `kubectl`, or uses a
  tool or framework that starts containers for it (Testcontainers, Quarkus Dev Services, Spring
  Boot's Docker Compose support, .NET Aspire, skaffold); and, for its own task, each container
  list from Starting printed the same list at the start, once it was up and just before the stop
  (if neither Docker nor Podman is installed, this check does not apply; if a list failed because
  the tool is not running, it failed the same way all three times). With any other container
  tool installed (for example nerdctl or Finch), it is not this case. If you cannot tell, it is
  not this case.

`TaskStop` returns the command of the task it stopped. For a reported id this is the only check
that the id matches the agent's report, and it comes after the stop; that `TaskStop` reaches
only this session's own background tasks is assumed, not tested. If the command is not the one
you expected, tell the user at once. Everything else needs the user (`.harness/rules/autonomous-execution.md`
§ What needs the user points here): any other stop, including `kill`, `pkill` or
`docker compose down` on something this session started, stopping a dispatched agent (say that
any server it started but had not reported may keep running), a `TaskStop` that fails because the id is not
known, a PID or container id from memory or a report, and deleting data a process or container
holds. A dispatched agent stops no background task and searches for no process; it lists each
background task id still running in its final report. An agent that dispatched agents of its own
passes their ids up the same way; only the top session stops anything.

**After a stop.** `TaskStop` was seen to stop a `sh -c` wrapper together with the server it
started; it has not been tested on a container or on a process that detaches itself. Check the
server's port with `nc -z <address> <port>`, using the address it printed: it must exit 0 just
before the stop and 1 after it (re-run the second check for up to a few seconds while the server
closes). Any other pattern, or no `nc`, means you do not know: tell the user the address and
folder. A task with no address or port (a watcher, a wait loop) has no port check; `TaskStop`'s
result is what you report. If a start fails because the port is taken, tell the user too.
Never look for the process yourself (`ps`, `lsof`, a port search); `node .harness/bin/find-leftovers.mjs`
may list it, for the user to decide.

**Asking to stop.** Number each item and stop only the ones the user names. For a task, give its
task id, command and folder. For a container, its id, name and folder; say another session may
be using it, that stopping can delete data in it, and that removing it (`docker compose down`,
`docker rm`) deletes everything stored inside it. A PID comes only from the user, or from a
search the user asked for after you explained it: give its start time, folder and full command
and say it may belong to another session still running. A process
`node .harness/bin/find-leftovers.mjs` listed under "Offered" counts as such a search once the
user asks about it: give its start time, program and matched folder instead of a full command
(the script prints no command lines). Right before stopping it, run
`node .harness/bin/find-leftovers.mjs --check <pid> --started "<start time>" --program <program>`
and stop only when it prints `same`; for any other PID, re-read `ps -o lstart=,command= -p <pid>`
and stop only when both still match. Stop with the plain signal to that one PID (`kill <pid>`), never `kill -9`, a process group or a name. In Codex, ask the user to
stop it themselves. Never remove volumes (`docker compose down -v`, `docker rm -v`, a project's
data-reset command) without the user's explicit yes to deleting that data. Never offer another
project's process, a live Claude Code or Codex session, a terminal host such as tmux or
screen (stopping it closes every window inside it), an editor, or an interactive shell. Wherever
a command is listed — in a report, a question or `.session-notes` — replace any secret in it as `.claude/rules/security.md`
§ MUST NOT, "Redact secrets in review reports and receipts", describes. Task ids lost when the
conversation was shortened or resumed are treated as unrecoverable (not tested); what they
covered is a leftover from an earlier session.

```text
# DO — start as a background task, keep the id with its command, stop it through the tool
docker ps -q          # before the start: note the list
Bash(run_in_background: true, command: "npm run dev")   → task id b1x2… (npm run dev, ./web, localhost:5173)
docker ps -q          # once up: same list; package.json "dev" runs vite, no container tool
docker ps -q          # just before the stop: still the same list
nc -z localhost 5173   # exits 0: it answers
TaskStop(task_id: "b1x2…")
nc -z localhost 5173   # exits 1: the port is free
# DO NOT — start detached, search for a PID, stop by name, force-kill, stop a terminal host
npm run dev &
nohup npm run dev &
docker compose up -d
lsof -i :5173
pkill -f vite
kill -9 <pid>
tmux kill-server
```

**Why:** A finished agent with a live background command keeps showing as "waiting"; an idle
server keeps its port, so the next start command refuses to run; a server from a deleted
worktree serves code that no longer exists. Nothing reaps them unless the one who started them
does, and by the next session nobody remembers who that was.

## Enforcement

No hook checks this automatically — no PreToolUse check flags a `git stash` in a repo carrying
linked worktrees, no SessionEnd process reaps abandoned worktrees, and nothing stops a process
its starter left running (Rule 10). Catching a violation of
any rule above depends on the agent applying it and on review. A project that adds a hook for
any of them should name it here.

## MUST NOT

- Leave a wave's worktrees on disk once the wave has closed, or reap one by `--force` / `rm -rf` instead of a bare `git worktree remove`

**Why:** Accumulation is unbounded and ends at a full volume; `--force` and `rm -rf` defeat the one refusal that protects unstaged and untracked-not-ignored work, which has no reflog.

- Outside the project's test steps, leave a server, watcher or background command running after its purpose ended without stopping it or handing its task id to the one who can, stop a container without the user, or stop another project's process

**Why:** Leftovers hold ports and serve stale code, and nothing else reaps them (Rule 10); another project's process is not yours to stop.

- Launch an agent with `isolation: "worktree"` or `EnterWorktree({name})` at all — or dispatch into a pre-made worktree without both pinning its absolute path and requiring the step-0 cwd assertion

**Why:** Both place the worktree under the repo's own `.claude/` by default (Rule 7: a full checkout inside the repo's `.claude/**` glob range, plus clutter). Not using them also gives up the cwd guarantee they provide, so a dispatch that names the path but does not require the assertion leaves nothing pinning the agent — and its writes can land in the main checkout.

- Use `git -C <worktree> …`, or a bare `git rev-parse --show-toplevel`, as the step-0 assertion

**Why:** `-C` never establishes cwd — it answers a question about the worktree and leaves the agent in the main checkout, so everything after it still resolves there. A bare `rev-parse` as the first action resolves to the main checkout on every dispatch and always refuses; only `cd` first, then assert, is both runnable and meaningful.

- Assert by string-comparing `git rev-parse --show-toplevel` against the path the orchestrator passed

**Why:** `--show-toplevel` returns the symlink-resolved path, so any symlinked prefix (`/tmp` → `/private/tmp` on macOS, symlinked homes, Windows junctions) refuses spuriously on a correct worktree — and an always-refusing check gets deleted. Compare `pwd -P` against `--show-toplevel`, both resolved.

- Park or protect work with `git stash` in a repo carrying any `git worktree add` checkout

**Why:** The stash stack is `.git`-scoped and shared across every linked worktree, so a sibling can list and pop your entry — taking the work silently and leaving your tree merely "clean" (Rule 9).

- Trust an agent's "completion" message when it says "Now let me write…" followed by no tool call

**Why:** Budget exhaustion truncates the write. The completion message is misleading; the filesystem is the source of truth.

- Use `process.cwd()` / `os.getcwd()` or relative paths inside specialist agent files that may run in a worktree

**Why:** `process.cwd()` resolves to whatever the CLI process was launched with (the main checkout), not the worktree; relative paths inherit the same problem.

Origin: specialist agents drifting to the main checkout lost real work, and Claude Code's isolation option nested worktrees under the repo's own `.claude/`; each rule above closes one of those failure paths.
