# Decision record — codify-cc-mechanical-ask, before recorded round 4 (debug round)

## Open findings

None blocking. Recorded rounds 1, 2 and 3 were all CLEAR. Each carried INCREMENTAL wording notes,
and the user asked for review to continue until a round has no findings at all (see
`accept-codify-cc-mechanical-ask-4.md`). A further review of commit
eec672143a4d33882c7a65e5c48b9323bf975d20 (report `codify-cc-mechanical-ask-correctness-r4.md`, kept as evidence and not
recorded as a round) was CLEAR with four wording notes, answered by commit 7640898.

## Mechanism of non-convergence

The branch corrects text about Claude Code's own behavior. Each fix restates a claim, and each
restated claim can be checked against a different sentence of the official docs, so every round
finds the next imprecise phrase near the last one. The notes shrink in weight (none changes what an
agent is told to do or when a rule loads) but not in number.

## Alternatives

1. Keep fixing round by round. Cost: more rounds, the same pattern.
2. Remove the disputed claims instead of restating them. Cost: less explanation in the rule.
3. Change verification: the reviewer quotes the docs sentence behind every claim this branch
   changes, and the coordinator restates a claim only in words the docs support.

## Chosen approach

3, with 2 where a claim cannot be quoted. Stopping condition: a round with no findings in text
this branch changed. Notes on untouched text go under "Outside this change" and do not count.

## Owned paths

`.claude/rules/*.md`, `.claude/commands/worktree.md`, `.harness/rules/*.md`,
`.harness/phases/codify.md`, `.claude/skills/12-testing-strategies/`,
`.claude/skills/10-deployment-git/application-deployment.md`.

## Discriminating experiment

The round-4 debug review at 7640898 by a fresh reviewer. Zero findings in changed text ends the
loop; any finding is answered by approach 3 or 2 above.

Note on numbering: the review dispatched as "round 5" in its brief is the fresh review of
7640898 and is recorded as round 4, the branch's debug round, under the id `correctness-debug`.
