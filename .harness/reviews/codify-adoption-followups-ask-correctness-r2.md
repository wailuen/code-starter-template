# Correctness review — docs/codify-adoption-followups-ask round 2 — reviewed f67ea50defb4aec0b1aa4f58f26fa3398f5a457d

Verdict: CLEAR

The review copy was at `f67ea50defb4aec0b1aa4f58f26fa3398f5a457d` at the start and at the end. Both times, `git status --porcelain` printed nothing. I ran every test in throwaway copies under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/fu-r2-correctness/`. Each copy is the full tree from `git archive f67ea50`, plus `git init` and the `origin` remote set for that case. I ran no Claude Code sessions.

### Findings

1. Some copies that really are the harness repository skip the strict test.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `harness-origin-match-narrow`
   - Acceptance: NEW
   - Trigger: the `origin` remote points at the harness, but in a form other than `<owner>/<name>` at the end of the address. Examples are a local-path clone, an address ending in `/`, or a different letter case.
   - Evidence: the test is skipped, it is not a failure, and the run still exits 0. The printed reason says "so not the harness repository", which is wrong in these cases.
     - Local path `/Users/wailuen/Development/code-starter-template`: `# origin is Development/code-starter-template, not wailuen/code-starter-template, so not the harness repository`, `skipped 1`.
     - Address ending in `/`: `# origin is code-starter-template/, not ...`, `skipped 1`.
     - `Wailuen/Code-Starter-Template.git`: `# origin is Wailuen/Code-Starter-Template, not ...`, `skipped 1`.
     - None of the reviewed text promises the check runs in every harness copy. They say "only when", which is a condition the check needs, not a promise. So this does not block. Round 1's method (a fresh local clone, with no change to the remote) would now show `skipped 1`, not `skipped 0`.
   - Location: `harnessSourceSkipReason` in `.harness/tests/settings-deny.mjs`.
   - Suggested fix: optional. Remove a trailing `/` and compare without regard to letter case.

2. A plain `git clone` of the harness that keeps its `origin` still runs the strict test on the project's own entries.
   - Category: INCREMENTAL
   - Severity: LOW
   - Root-cause key: `harness-clone-keeps-origin`
   - Acceptance: NEW
   - Trigger: someone starts a project with `git clone` of the harness, does not change `origin`, and adds a deny entry of their own.
   - Evidence:
     - Copy `h-https-addone` fails with `entries in .claude/settings.json missing from this test's lists`, `+ 'Read(//**/.env.extra)'`, `fail 1`.
     - `HARNESS-SOURCE.md` says a whole-repository copy's "`origin` is then another repository". That holds for the template button. It does not hold for this clone.
     - No document offers a plain clone as a way to start a project. `git grep -n -i clone` on the root `README.md`, `docs/tutorial.md` and `.harness/README.md` finds only text about cloning the project's own repository. That is why this is INCREMENTAL and not a repeat of round 1's bug.
     - Round 1's suggested hint in the failure message was not added. Neither assertion message tells the reader to delete `HARNESS-SOURCE.md` or check `origin`.
   - Location: `HARNESS-SOURCE.md`, the last two sentences, and the two assertion messages in `.harness/tests/settings-deny.mjs`.
   - Suggested fix: optional. Add "(if this is a project, delete HARNESS-SOURCE.md)" to both assertion messages.

### Checked and clean

- **Claim 1: round 1's bug is fixed.** The table lists each copy, what I changed, and the result.

  | Copy | Change | Result |
  | --- | --- | --- |
  | `origin` = harness, https with `.git` | none | `pass 6, fail 0, skipped 0` |
  | `origin` = harness, https without `.git` | none | `pass 6, fail 0, skipped 0` |
  | `origin` = harness, `git@github.com:wailuen/code-starter-template.git` | none | `pass 6, fail 0, skipped 0` |
  | `origin` = harness, https | one entry added | `fail 1`, naming `'Read(//**/.env.extra)'` |
  | `origin` = harness, ssh | one entry added | `fail 1`, naming `'Read(//**/.env.extra)'` |
  | `origin` = harness, https | `Read(!**/.env.example)` removed | `fail 1`, naming that entry |
  | template copy `someone/my-project` | add `Read(./secrets/**)`, leave out `Read(!**/.env.example)` | `pass 5, fail 0, skipped 1` |
  | same-named fork `someone/code-starter-template`, https and ssh | same | `pass 5, fail 0, skipped 1` |
  | same owner, another name `wailuen/my-app` | same | `pass 5, fail 0, skipped 1` |
  | no `origin` remote | same | `pass 5, fail 0, skipped 1` |
  | no git at all | same | `pass 5, fail 0, skipped 1` |

  - Each skip printed its reason, for example `# origin is someone/my-project, not wailuen/code-starter-template, so not the harness repository` or `# no origin remote, so not the harness repository`.
  - I read the changed settings file to confirm the change was really applied.
  - Two more marker cases:
    - Marker deleted: skipped with `# not the harness repository (no HARNESS-SOURCE.md at the root)`.
    - Marker with no `Repository:` line: skipped with `# HARNESS-SOURCE.md names no repository`.
  - An `origin` address with a username and password in it prints only the owner and name (`someone/proj`), so the reason message cannot leak them.
- **Claim 2: the other tests still catch problems.** I used copies where the strict test is skipped: one with another repository as `origin`, one with no `origin`, and one with the marker deleted.
  - A missing harness entry fails `the repository's .claude/settings.json parses and holds the harness deny entries` with `'lacks Read(**/.envrc)'`.
  - A deny list outside `permissions` fails the same test with `'has no \`permissions.deny\` list'`.
  - A file that cannot be read as JSON fails the same test with `"does not parse: ..."`.
  - Each run showed `pass 4, fail 1, skipped 1` and exit 1.
- **Claim 3: every statement is true.**
  - `HARNESS-SOURCE.md`: matching ignores the host and compares the last two parts of the address. "Only when present and origin is the one named" matches that, and so does "A project may delete this file" (the deleted-marker probe above).
  - The test comment matches the code.
  - The README sentence "When you cannot tell, remove a `!` entry the newer harness dropped, and keep a plain deny entry" agrees with step 1. Step 1 says a `!` entry can make a file readable again, so removing a doubtful one is the safe default.
  - The profile row's new clause ("or, in the harness repository, the settings file and the test's lists differ") matches the strict test.
  - Nothing contradicts the root `README.md` "Use it" step 1 (the template button, or copying `.claude/`, `.harness/`, `AGENTS.md` and the `.gitignore` entries).
  - Nothing contradicts `.harness/README.md` step 1, which copies the same folders and not the marker, or step 3 ("`Read(!**/.env.example)` is optional"). In a project the strict test is skipped, so that entry stays optional there.
  - `git grep -n -i skipped` found no harness document that requires `skipped 0`.
- **Claim 4: commit messages and checks.**
  - f67ea50's first paragraph describes the defect: "GitHub's 'Use this template' copies every root file, so a project made that way got HARNESS-SOURCE.md and the strict check failed on its own entries". It names no review, round, finding or root-cause key. Its "Correction to 540d5d7's message" fixes 540d5d7's "projects do not copy it". That follows the `git.md` rule to correct a wrong message with a new commit instead of rewriting the old one.
  - Read together, the two messages match `git diff origin/main f67ea50`. Every check listed in f67ea50's message was reproduced above.
  - I made a fresh clone at f67ea50 and set `origin` to `https://github.com/wailuen/code-starter-template` by hand. There, `node .harness/bin/check-adapters.mjs` printed "Shared harness adapters match the manifest" and exited 0.
  - In that clone, `node --test ".harness/tests/*.mjs"` showed `tests 126, pass 126, fail 0, cancelled 0, skipped 0` and exited 0.
  - The review copy's real `origin` is `https://github.com/wailuen/code-starter-template`. `git config --get-regexp 'url\..*'` found no address rewrites. So the same result applies in this repository.
- **Claim 5: only the listed files change.**
  - `git diff --stat origin/main f67ea50` lists four files: `.harness/README.md`, `.harness/guides/project-profile.md` (round 1's suggested row fix), `.harness/tests/settings-deny.mjs` and `HARNESS-SOURCE.md`.
  - Issue #25's last comment has five open items, each addressed:
    - The test list is checked against the settings file: the new strict test, now limited by `origin`.
    - "Did not load" fails the check: the new sentence in step 3.
    - The harness commit is recorded at adoption: step 3 now says to record it in the Notes column of `VALIDATION.md`. That file is unchanged, and its Notes column still exists.
    - How to tell a project's own entries: the settings row, plus the new rule for "when you cannot tell".
    - Name both copies: "Where the project's copy and the older harness's differ".

### Code Example Validation (documentation reviews)
- Tested: 2 (the two commands in `.harness/README.md` step 3), passing: 2, failing: 0.
