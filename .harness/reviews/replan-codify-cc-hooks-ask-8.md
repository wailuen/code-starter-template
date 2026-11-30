# Decision record — codify-cc-hooks-ask, before round 8

Approved by the user on 2026-11-30 (`accept-codify-cc-hooks-ask-8.md`).

## Open findings

Round 7 (head 6416298): both reviewers NOT_CLEAR on one BUG (LOW), keys
`merge-exemption-overrides-project-deny` and `security-r7-finding-1` (details private,
`GHSA-fhcc-gjmr-c78x`). All seven round 7 claims otherwise held. The INCREMENTAL notes are logged
on issue #20.

## Chosen approach

Everything frozen in `replan-codify-cc-hooks-ask-7.md` stays frozen, and so does the 6416298
text. One follow-on commit adds one sentence to README § Starting a new project, step 1: when the
project's own list already refuses `.env.example`, leave out `Read(!**/.env.example)`.

## Owned paths

`.harness/README.md` § Starting a new project, step 1, the added sentence only.

## Stopping condition

Round 8 checks, on head 31c0920:
1. `git diff 6416298 <head> --stat` names only `.harness/README.md`, and the change is the one
   added sentence.
2. The settings blob is still ba33e20.
3. Following step 1 in a project whose own deny list refuses `.env.example` (by a direct entry
   and by a broad `.env*` entry) leaves `.env.example` and `.env` refused. Control: keeping
   `Read(!**/.env.example)` makes `.env.example` readable.
4. Round 7 claims 3 and 4 still hold: a project without such an entry keeps its own entries,
   `.env` is refused and `.env.example` is readable; with no settings file the harness file is
   unchanged.
5. The commit message describes no finding id and names only commands that were run.
6. `node .harness/bin/check-adapters.mjs` exits 0 and `node --test ".harness/tests/*.mjs"`
   reports 0 fail.

"Zero critique" means no BUG or INVEST-NOW finding (user, 2026-11-30). The loop has ended when
round 8 has none. If round 8 finds another new case, no ninth fix is written: it is logged on
issue #20 and the branch goes to the user for merge with that note.
