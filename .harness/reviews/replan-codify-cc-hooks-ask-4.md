# Decision record — codify-cc-hooks-ask, before round 4 (debug round)

## Open findings

Round 3 (head ff0fee0): correctness NOT_CLEAR, security CLEAR with notes.
- `deny-limits-wording` (r2, r3): the text described what the deny leaves open, file by file, and
  the deny also matches folder names, so two "not covered" / "only" sentences were wrong (in the
  safe direction).
- `codex-setting-claim`: "Codex has no such setting" is not verified; current Codex appears to
  have a read-deny setting.
- `readme-tool-call-scope`, `profile-inventory-wording`: "the only check" and the profile's
  "anything not listed is review only" conflict with the deny note.
- `security-finding-2`, `security-r2-finding-6` (r3, low): commit b81e933's body states a Bash
  coverage claim later found wrong, and lists what the removed hook missed.
- `security-r3-finding-1`: the backlog item names `--no-verify` as the only way to skip a
  `pre-push` hook; there is another.

## Mechanism of non-convergence

Each round the text tried to describe the edge of the deny precisely: which commands, which
names, which folders. Claude Code's matching is broader and less documented than any such list,
so every precise sentence had a counterexample. The commit history also keeps every earlier
wrong sentence, so fixing the files does not remove them from what would merge.

## Alternatives

1. Walk and describe the folder cases too. Same mechanism; the next edge is one more case.
2. Describe the deny by intent and point to `.claude/settings.json` as the exact list. State only
   the limits that matter to a reader and that walks have shown more than once: session started
   at the project root only, Bash not covered, other secret files not covered, guardrail not
   boundary. Drop "only", the folder clause and the Codex claim. Fix the README and profile
   wording so they make no "only" or inventory claim the note contradicts.
3. As 2, and rebuild the branch as one commit on current `main` with a neutral message, so no
   earlier wrong or finding-describing commit body merges. Keep the old commits on a local
   backup branch, never pushed.

## Chosen approach

3. The user's earlier decision for this repository was to keep finding details out of public
   commit messages and use neutral messages (the issue #11 change was rebuilt the same way); the
   user's instruction for this work is to go with the recommendation and fix everything. The
   rebuild changes only history, not the reviewed text; the debug round reviews the rebuilt head.

## Owned paths

`.claude/settings.json`, `.claude/rules/security.md` § Enforcement, `.harness/README.md`
§ Not included, `.harness/guides/project-profile.md` § Mechanical checks,
`.harness/backlog/harness-05-git-rule-enforcement.md`.

## Discriminating experiment

The debug reviewers check that every remaining sentence about the deny is true for the shipped
settings (a marker walk with a control folder), that no sentence claims a precise edge, and that
the single commit's message describes no finding. Stopping condition: a debug round with no
findings in changed text.
