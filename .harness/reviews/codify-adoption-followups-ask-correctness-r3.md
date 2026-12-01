# Correctness review — docs/codify-adoption-followups-ask round 3 — reviewed 39258fb56f8a45f22eb55aff26906e02a9f6b611

Verdict: CLEAR

The review copy was at `39258fb56f8a45f22eb55aff26906e02a9f6b611` at the start and at the end, and `git status --porcelain` printed nothing both times. `git log f67ea50..39258fb` shows one commit. I ran every probe in throwaway copies under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/fu-r3-correctness/`. Each copy is a full tree from `git archive`, plus `git init` and the `origin` remote set for that case. I ran no Claude Code sessions. Below, `<token>` stands for a made-up 13-character value that starts `TKNz`.

### Findings

1. The phrase "ends in" in the docs is a bit looser than the code.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `harness-origin-ends-in-wording`
   - Acceptance: NEW
   - Evidence:
     - `https://github.com/notwailuen/code-starter-template` skips, with "origin is not wailuen/code-starter-template". As plain text, that address does end in the name. The code compares whole path parts, so it does not match.
     - The code also ignores letter case. The docs do not say so.
     - Both gaps lean the safe way, and neither one changes what someone should do.
   - Location: `HARNESS-SOURCE.md`, and the comment above `harnessSourceSkipReason` in `.harness/tests/settings-deny.mjs`.
   - Suggested fix: optional. Say "ends in the path parts `<owner>/<name>`, ignoring letter case".

### Checked and clean

**Claim 1: the leak repair, the address forms, the skips and the messages.**

I first checked that the leak probe can tell the old code from the new. I ran five address shapes on a copy of `f67ea50` and on a copy of `39258fb`:
- `https://user:<token>@github.com/repo.git`
- `https://<token>@github.com/repo`
- `https://user:<token>@github.com`
- `https://user:<token>@github.com/`
- `user:<token>@host:repo.git`

On `f67ea50`, all five printed the token. One example: `# origin is <token>@github.com/repo, not wailuen/code-starter-template, ...`. The token search matched once per file.

On `39258fb`, all five printed only `# origin is not wailuen/code-starter-template, so not the harness repository`. The token search matched nothing. I tested the search on a control file that holds the token, and it matched there.

Five more token addresses (with a user, with `x-access-token`, a bare token, a token holding `/` and `@`, and a host with a port) also skip. None of them printed a fragment of the token, `user:`, `x-access` or `@`.

By construction, the skip reason now prints only the name from `HARNESS-SOURCE.md`. It never prints any part of the address.

I ran seven forms of the harness address:
- a trailing `/`
- `Wailuen/Code-Starter-Template.git`
- `.git/`
- `git@github.com:...`
- `ssh://git@github.com/...`
- `x-access-token:<token>@...`
- the plain https address

Results for all seven:
- Unchanged file: `pass 6, fail 0, skipped 0`.
- One extra entry: `fail 1` in the strict test, with `+ 'Read(//**/.env.extra)'`.
- `Read(!**/.env.example)` removed: `fail 1`, naming that entry.

Both failure messages end with "(if this is a project, not the harness, delete HARNESS-SOURCE.md)". I found that text in all 14 failing outputs.

These cases skip with a reason, `pass 5, fail 0, skipped 1`:
- template origin `someone/my-project`
- same-named fork, https and ssh
- no origin: "no origin remote, so not the harness repository"
- harness origin with an extra entry but the marker deleted: "not the harness repository (no HARNESS-SOURCE.md at the root)"

**Claim 2: the other tests still catch problems when the strict test skips.**

I used a template origin and a no-origin copy. Each gave `pass 4, fail 1, skipped 1`, exit 1, and the base test named the problem:
- a missing entry: `'lacks Read(**/.envrc)'`
- a misplaced deny list: `'has no \`permissions.deny\` list'`
- an unparseable file: `'does not parse: ...'`

**Claim 3: the docs match the code.**

`HARNESS-SOURCE.md` and the test comment both say "ends in", apart from the INCREMENTAL wording note above. `https://github.com/x/wailuen/code-starter-template` runs the check, which fits "ends in". A local-path clone skips, which also fits. The new last sentence of `HARNESS-SOURCE.md` matches the new failure hint. No other harness file mentions `HARNESS-SOURCE.md` (`git grep`).

**Claim 4: the commit message and the check results.**

Every statement in the message matches the diff: two files, the comparison change, the two failure messages, and the wording changes. A search of the message for review, round, finding, security, lens and root-cause keys found nothing.

The listed probe results reproduce, as shown above.

In the review checkout:
- The real `origin` is `https://github.com/wailuen/code-starter-template`, and no address rewrites are set.
- `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest" and exited 0.
- `node --test ".harness/tests/*.mjs"` reported `tests 126, pass 126, fail 0, cancelled 0, skipped 0` and exited 0.

**Round 2's notes:**
- `harness-origin-match-narrow`: fixed. The trailing `/`, letter case and `.git/` forms now run the check.
- `harness-clone-keeps-origin`: answered. Both failure messages and `HARNESS-SOURCE.md` now tell a directly cloned project to delete the marker.

### Code Example Validation (documentation reviews)
- Tested: 0, passing: 0, failing: 0. The diff has no runnable doc examples.
