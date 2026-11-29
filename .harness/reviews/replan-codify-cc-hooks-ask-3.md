# Decision record — codify-cc-hooks-ask, before round 3

## Open findings

Round 2 (head b81e933): `security-finding-2` recurred. The rule text said the `.env` deny refuses
Bash commands that name the file directly; a walk showed several such commands still read it.
Other round 2 findings: a session started in a subfolder does not load the project settings
(`correctness-env-deny-gap-1`); the outside-folder coverage reads as complete
(`deny-limits-wording`, `security-r2-finding-3`); the deny also covers Write and Edit, unstated
(`security-r2-finding-4`); the README Hooks line contradicts itself
(`readme-not-included-contradiction`, `security-r2-finding-5`); the backlog item overstates a
`pre-push` hook and describes the removed hook's misses (`backlog-fix-claims`,
`security-r2-finding-6`); the profile row has no runnable command (`profile-row-not-a-command`);
the commit-body walk could not tell the two rule groups apart (`walk-receipt-discrimination`).

## Mechanism of non-convergence

The text described the deny by what it seemed to stop, generalized from a few tried commands.
Claude Code's Bash matching is not documented as complete, so any general Bash claim invites a
counterexample. Round 1 had the same mechanism.

## Alternatives

1. List more Bash commands that are refused. Same mechanism; every list has a missing command.
2. State only what Claude Code documents and a walk shows: the Read, Write and Edit tools, for a
   session started at the project root, for the listed names. Say plainly that Bash is not
   covered, without listing which commands get through.

## Chosen approach

2. Every sentence about coverage names a tool or a file name, and each is walked with a marker
   file and a control (no settings file) before it is written.

## Owned paths

`.claude/settings.json`, `.claude/rules/security.md` § Enforcement, `.harness/README.md`
§ Not included, `.harness/guides/project-profile.md` § Mechanical checks,
`.harness/backlog/harness-05-git-rule-enforcement.md`.

## Discriminating experiment

A marker walk of the shipped settings: Read, Write and Edit on a file only the in-project rule
names and on one only the any-folder rule names; `.env.example` readable; the same calls with no
settings file all succeed. Round 3 reviewers re-check every coverage sentence against it.
