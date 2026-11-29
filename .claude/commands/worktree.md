---
name: worktree
description: "Create + root a dedicated SIBLING worktree for parallel/isolated development (never nested under .claude/worktrees/), with the PR-to-main loop."
---

# /worktree — dedicated sibling worktree for parallel development

Creates a durable, session-rootable git worktree **OUTSIDE** the repo (a sibling), so a
session can work in parallel with another operator on the same clone WITHOUT (a) colliding on
the shared working tree, (b) duplicating the path-scoped rule corpus, or (c) placing a full nested
checkout INSIDE the repo's own `.claude/**` glob range, where parent-repo recursive tooling (a
`grep -r` / a validator run with `--root .`) descends into it and pulls a duplicate corpus in as
tool output — plus the clutter of a full checkout in the working tree.

On (b): a session rooted at a NESTED worktree was measured (Claude Code 2.1.x, untracked-sentinel
probe) to load **path-scoped** rules from BOTH its own `.claude/rules/` AND the ancestor repo's — the
same rule twice, under two paths — while a SIBLING-rooted session loads each exactly once. That probe
saw no double load of `CLAUDE.md` or of rules with no `paths`, but the Claude Code docs say `CLAUDE.md`
files in parent folders do load (code.claude.com/docs/en/memory), so a nested root may get those
twice as well. Sibling placement is therefore a quota
requirement, not a tidiness preference. For dispatched subagents, see the "Dispatched
subagents" paragraph of Rule 7.
Full rationale: `.claude/rules/worktree-isolation.md` Rule 7.

Durable session worktrees and transient agent-wave worktrees both live outside the repo:
this harness does not use Claude Code's `isolation: "worktree"` (for agent waves) or
`EnterWorktree({name})` (for a session), both of which place the worktree under `.claude/worktrees/` by default
(`.claude/rules/worktree-isolation.md` Rules 1 and 7). They differ in LIFECYCLE, not
placement. Use `/worktree` for a **human/session** worktree you root into and keep across tasks;
for a wave, the orchestrator makes a transient per-shard sibling with `git worktree add` directly,
dispatches with the absolute path pinned AND a mandated STEP-0 cwd assertion, and MUST reap it
at the wave's terminal-lane transition (`.claude/rules/worktree-isolation.md` Rule 8). A session
that roots into its worktree (this command, step 3) gets the cwd guarantee from the launch/
re-root itself, so it needs no such assertion — a DISPATCHED agent does, because nothing sets
its cwd when the `isolation` option is not used.

## Arguments

`$ARGUMENTS`:

- `<name>` (required) — worktree + branch slug (e.g. `parallel-dev`, `feat-auth`). If absent, ask.
- `--branch <branch>` (optional) — branch name; default = `<name>` (add `-b`), or omit `-b` to enter an existing worktree.

## Procedure

### 1. Resolve repo + placement (assert never-nested)

```bash
# main_top = the MAIN repo's top, location-INDEPENDENT even when run from INSIDE a linked worktree.
# (git rev-parse --show-toplevel returns the WORKTREE's own top there → dirname would doubly-nest.)
# --git-common-dir resolves the SHARED .git; its parent is the main repo top.
main_top=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
# slug = CANONICAL repo name from the remote. Fallback: main_top basename (NOT a worktree dir name).
slug=$(basename -s .git "$(git remote get-url origin 2>/dev/null)"); slug=${slug:-$(basename "$main_top")}
origin_head=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@'); origin_head=${origin_head:-main}
wt_parent="$(dirname "$main_top")/.${slug}-wt"   # sibling in the MAIN repo's parent (portable to any clone
                                                 # layout incl. Windows C:\dev\); dot-prefix → hidden + outside
                                                 # the repo AND outside parent-dir repo-enumeration
wt_path="$wt_parent/<name>"
```

**Windows note:** sanitize `<slug>` against Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`) and trailing dots/spaces; run `git config core.longpaths true` for deep worktree paths. The dot-prefix is cosmetic-only on Windows (no functional issue — `.git`/`.github` prove dot-dirs work there).

ASSERT `wt_path` is NOT under `$main_top` (never nest a session worktree inside the repo). If a caller passes a path under `$main_top` or under `.claude/worktrees/`, STOP and refuse — that is the placement trap Rule 7 blocks.

### 2. Create the worktree off FRESH remote default (never a stale local tip)

```bash
git fetch origin "$origin_head" --quiet
mkdir -p "$wt_parent"
git worktree add -b <branch> "$wt_path" "origin/$origin_head"   # or omit -b to enter an existing branch
git worktree list | grep -F "$wt_path"                          # verify it registered
```

### 3. Root the SESSION at the worktree

- **Claude Code, first entry from the launch directory:** `EnterWorktree({path: "<wt_path>"})` re-roots THIS session into the sibling (verified: a sibling `path` on first entry from the launch dir is accepted). Do **NOT** use `EnterWorktree({name})` — it creates under `.claude/worktrees/` by default (the nesting trap), and from within a worktree session "only the `path` form is available and the target must be under `.claude/worktrees/`" (code.claude.com/docs/en/tools-reference), so the session could not move to the sibling afterwards. Entering a path outside `.claude/worktrees/`, such as this sibling, asks for your approval first (code.claude.com/docs/en/worktrees).
- **Any CLI / most robust:** tell the user to launch a fresh session with the worktree as cwd (`cd "<wt_path>" && <cli>`). No first-entry caveat; works on Codex/Gemini (which have no `EnterWorktree`).

### 4. The PR-to-main loop (every task)

- Per task: `git -C "$wt_path" checkout -b <type>/<task-desc> "origin/$origin_head"` → commit → run the project profile's local CI parity command (must exit 0 before the first push) → push → open PR → read CI pinned to the head SHA → merge as a separate command → return to the worktree and re-cut off fresh `origin/$origin_head`. (`<task-desc>` is a per-task descriptor — e.g. `feat/auth-refresh` — NOT the repo `$slug` shell var from step 1; reusing `$slug` would collide across tasks. Harness work uses the branch names in `.harness/guides/task-delivery.md` § Branches, pull requests and merging.)
- The CI read and the merge are two commands, never bundled (`.claude/rules/git.md` § Discipline):

  ```bash
  head=$(gh pr view <N> --json headRefOid -q .headRefOid)
  gh pr checks <N>      # every REQUIRED check SUCCESS, on $head; stop if any is red or pending
  gh pr merge <N> --merge --delete-branch   # after its gate passed; who confirms: .harness/rules/autonomous-execution.md § What needs the user
  ```
- The worktree is **durable** — do NOT delete it between tasks (unlike agent-wave worktrees). "Durable" means not deleted BETWEEN tasks; it never means permanent. When fully done, handle this session's background tasks in it under `.claude/rules/worktree-isolation.md` Rule 10 (no process search for older ones), then `git worktree remove "$wt_path"` — **never `--force`**. A bare `remove` REFUSES a dirty tree, and that refusal is the safety net working; confirming a clean tree and THEN forcing is the check-then-clobber TOCTOU (`.claude/rules/worktree-isolation.md` Rule 8), because the state can change between the check and the removal, and unstaged + untracked-not-ignored work has NO reflog. There's no forest-wide reap tool in this starter yet — `git worktree list` and removing each tree individually is the current process.

## Guardrails

- NEVER create a worktree under `.claude/worktrees/` or anywhere below the repo root — session (Rule 7) or agent-wave (Rule 1) — a nested root duplicates the matching path-scoped rule set, falls inside the repo's `.claude/**` glob range (parent-repo tooling recursion), and clutters the working tree (`.claude/rules/worktree-isolation.md` Rule 7).
- NEVER `EnterWorktree({name})` for durable session work.
- The harness keeps no multi-operator coordination state to preserve across worktrees
  (see `.harness/README.md` § "Not included"). `.claude/learning/` (if it exists) is shared automatically:
  the harness tools resolve it in the main checkout from any worktree
  (`.claude/hooks/lib/state-resolver.js`).
- The main repo's parent dir `.<slug>-wt/` (derived location-independently via `git-common-dir`)
  is the recommended default placement, not a hardcoded requirement.
