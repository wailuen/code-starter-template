# Decision record — codify-cc-hooks-ask, before round 7 (/debug reassessment)

Requested by the user on 2026-11-30 ("use fable for a /debug with a fresh pairs of eye").
Two fresh reviewers on the Fable model, each in its own checkout pinned to
1189796583d98d7efb26e50b2e4e5125fbc7ae7f, read the change before the history, then the history.

## Open findings

Round 6 (head 1189796): correctness-debug CLEAR with no findings; security-debug NOT_CLEAR on
`security-r6-finding-1` (BUG, LOW; details private). The fresh security assessment confirmed it
and added one INVEST-NOW item (details private, `GHSA-fhcc-gjmr-c78x`).

## Mechanism of non-convergence

The settings file is byte-identical since round 2 (blob ba33e20). Every later finding was about
text: each fix wrote new sentences, and the next fresh reader judged them against a list of their
own. No closed list of what this change must make true existed, and the stopping condition ("no
findings in changed text") had no reachable end. Blocking correctness findings went 1, 2, 1, 0
over rounds 3 to 6, so the wording did settle; round 6 found the one remaining design item, how a
project adopts the file.

## Alternatives

1. Keep rewording and re-reviewing everything. Same mechanism.
2. Freeze the cleared text and fix only the adoption step, judged against numbered claims.
3. Ship the deny as a template to merge, not a live file. Protection off by default (a silent
   no-op), all text rewritten; rejected.
4. Shrink or move the prose, or split the branch. Discards text just cleared; rejected.
5. A self-test of the settings file. New check; needs the owner's yes; filed as issue #20.

## Chosen approach

2. Frozen, byte-identical to 1189796: `.claude/settings.json`, `.claude/rules/security.md`
§ Enforcement, `.harness/README.md` § Not included, `.harness/guides/project-profile.md`
§ Mechanical checks, `.harness/backlog/harness-05-git-rule-enforcement.md`, and the 1189796
commit message. The fix is one follow-on commit that changes only README § Starting a new
project, step 1. The wider gap (no update procedure for other files the project edits) and the
self-test are issue #20. The round 6 correctness rulings stand as settled.

## Owned paths

`.harness/README.md` § Starting a new project, step 1.

## Discriminating experiment and stopping condition

Round 7 checks these claims on the new head:
1. `git diff 1189796 <head> --stat` names only `.harness/README.md`, inside step 1.
2. The settings blob is still ba33e20.
3. Following step 1 in a repository with its own settings file keeps the project's entries and
   adds the harness's; the file parses; a Read walk refuses both a `.env` file and the project's
   own denied file. Control: a plain copy loses the project's entries.
4. Following step 1 with no settings file gives the harness file unchanged.
5. The new sentences say nothing about how Claude Code matches files.
6. The new commit message describes no finding and names only commands that were run.
7. `node .harness/bin/check-adapters.mjs` exits 0 and `node --test ".harness/tests/*.mjs"`
   reports 0 fail.

The loop has ended when round 7 has no blocking finding (BUG or INVEST-NOW) against these
claims. If round 7 finds a blocking fault in the new sentences, a new adoption case or the frozen
text, no eighth fix is written: the choice goes to the user.
