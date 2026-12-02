# Correctness review (debug) — docs/codify-rule10-notes-ask round 6 — reviewed bb670d0b2cc4b99d1313d5672687ab07447572eb

Verdict: NOT_CLEAR

I reviewed the checkout at bb670d0b2cc4b99d1313d5672687ab07447572eb. `git status --porcelain` printed nothing at the start and at the end. Every copy, mutation and probe is under `/private/tmp/claude-501/-Users-wailuen-Development-code-starter-template/19663cd5-7a48-4856-99eb-ead3c1c33a0c/scratchpad/r10n-r6-correctness/`. I ran everything on macOS 27.2.1 with Node v25.6.1. I did not run anything on Linux.

## Findings

1. A project folder whose name has a backslash, a tab or a line break still gives "None running", and nothing appears under "Not checked"
   - Category: BUG. Severity: LOW. Root-cause key: `lsof-name-escapes-unmatched`. Acceptance: decision-record claim 3 ("nothing that matches is hidden"). The script header also says "What it could not check is printed under 'Not checked', never skipped silently". The commit says "a folder name still printed as escape codes is reported under 'Not checked'".
   - Trigger: the project folder, or a folder above it, has a backslash, a tab or a line break in its name. macOS allows all three. The locale fix cannot close this, because `lsof` escapes these characters in every language setting. So this is a new key, not `c-locale-hides-non-ascii-paths`.
   - Evidence (live, my own processes only). In each folder I ran `git init`, started one Node process there, and ran the script from inside the folder with no `--root`. The probe is at `probes/bs-tab-probe.mjs` under the scratch folder.
     - bb670d0, backslash: `listed=false mainOk=true summary="None running." notChecked=[]`
     - bb670d0, tab: `listed=false … summary="None running." notChecked=[]`
     - bb670d0, line break: `listed=false … summary="None running." notChecked=[]`
     - bb670d0, plain name (control): `listed=true … summary="Nothing to offer for a stop."`
     - 388b2fa gives the same results, so this is older than this commit. The script is new on this branch, so the branch introduced it.
     - Cause, observed: `lsof` prints the backslash folder as `proj\\back` and the tab folder as `proj\ttab`. The escape-code note only looks for `\xNN` (`/\\x[0-9a-f]{2}/i`), so it does not fire for these forms.
   - The note also has no test. I deleted line 118 (mutation m5), and the whole leftovers file still passed: `tests 17, pass 17, fail 0`. The note does fire when it should. I put a fake `lsof` that forces `LC_ALL=C` on `PATH`. bb670d0 then printed `listed=false notChecked=["working folders: some folder names were printed as escape codes, …"]`. The m5 copy printed `listed=false notChecked=[]`. So if the note were removed, the round 5 failure would come back silently wherever a UTF-8 setting is missing.
   - Location: `.harness/bin/find-leftovers.mjs`, top level, the `cwds` read and the note on line 118. `parseLsofFields` in `.harness/lib/leftovers.cjs` keeps names exactly as `lsof` escaped them.
   - Suggested fix: decode the escapes `lsof -F` uses in names (`\\`, `\t`, `\n`, `\r`, `\b`, `\f`, `\xNN`, and `^X` for control characters) in `parseLsofFields` before comparing. Then make the note fire for any escape that is still left. Add one fixture test that feeds escaped `n` lines to the parser. Add one live test that uses a fake `lsof` on `PATH`, the way the container test fakes its tools, and asserts the note.

## Round 5 findings

- **`c-locale-hides-non-ascii-paths`: fixed on macOS.**
  - Each part of the fix has a test that fails when that part is removed. I mutated one part at a time and ran the two language-setting tests:
    - m1, keep `LC_ALL`: `not listed with LANG=C`, plus `434 line(s) of the process list could not be read`.
    - m2, drop `LC_CTYPE`: `not listed with LANG=C`.
    - m3, drop `LC_TIME`: `434 line(s) … could not be read`.
  - Live, without `--root`. I made a real `git init` project in `café-プロジェクト`. One process ran inside it, and one ran elsewhere with the café path as an argument. Both were listed under 11 settings: my own `en_SG.UTF-8`; no setting at all (`env -u LANG -u LC_ALL -u LC_CTYPE -u LC_TIME`); `LANG=C LC_ALL=C`; `LANG=C` alone; `LC_ALL=ko_KR.UTF-8`; `LANG=ja_JP.UTF-8`; `LANG=zh_CN.UTF-8`; `LC_TIME=ja` with `LANG=ko`; `LC_ALL=ja_JP.eucJP`; `LANG=ko_KR.eucKR`; `LC_ALL=en_SG.UTF-8`. In every case the second process showed `where=its command names the main checkout`.
  - `ps -o command=` also escapes under C, which confirms round 5's untested guess. Under `LC_ALL=C` the argument prints as `cafM-CM-)-M-cM^CM^W`. Under `LANG=C LC_CTYPE=UTF-8` it prints `café-プ`.
- **`tree-top-command-leg-untested`: fixed.** I restored the old rule (m4: `&& !commandRoot(commands.get(top) || "", roots)`). The new test "an orphaned top that only names the project in its command…" fails: `tests 11, pass 10, fail 1`.

## The eight claims at bb670d0

The library file changed only in comments between 388b2fa and bb670d0 (`git diff 388b2fa bb670d0 -- .harness/lib/leftovers.cjs`). So the offer rules are the ones round 5 checked.

1. **A living top or a terminal is never offered: holds.** The fixture and random-tree tests pass. The per-protection mutation results are from round 5. I did not re-run them because the code is unchanged.
2. **A real orphan is offered: holds.** The live test passes.
3. **Nothing that matches is hidden: broken** by Finding 1 (backslash, tab or line break in a folder name). It now holds for non-English letters on macOS (see above).
4. **Round 3 shapes stay information with the name list empty: holds.** The tests pass, and the classification code is unchanged.
5. **No arguments printed: holds.** The live marker test passes.
6. **`--check` gives `same` and `changed` correctly: holds.** The live test passes. I listed a process under `LC_ALL=ja_JP.UTF-8` and checked it under `LC_ALL=ko_KR.UTF-8`. The result was `changed: it is no longer offered (…)`, not a start-time or program mismatch, so the values match across settings.
7. **Each protection has a failing test: holds for the protections listed.** This round I confirmed m1 to m4. The escape-code note has no test (Finding 1), but the claim does not list it.
8. **Docs, adapters and self-tests: hold.**
   - The README changed only in its `--check` wording, which matches the script.
   - `/ws`, `/wrapup` and Rule 10 did not change in this commit.
   - `node .harness/bin/check-adapters.mjs` exits 0: "Shared harness adapters match the manifest".
   - `node --test ".harness/tests/*.mjs"` in the checkout reports `tests 143, pass 143, fail 0, skipped 0`.

Start times: on the real project, my own setting, `LC_ALL=ja_JP`, `LC_ALL=ko_KR` and `LANG=zh_CN` each gave 6 information items, 0 offered and `badStartFormat=0`. All 6 had the same start time and program as in my own setting: `same 6, different 0`. No escape-code note appeared, so it does not fire for no reason here.

## INCREMENTAL notes

- **Composed versus decomposed letters.** I made a folder stored with a decomposed é, the form Finder uses, and passed `--root` with a composed é. The process was hidden with no note (`listed=false escapeNote=false`). Without `--root`, `git` returns the form stored on disk, and the process was listed whether I entered the folder by the composed or the decomposed spelling. `/ws` and `/wrapup` do not pass `--root`, so only a hand-typed `--root` hits this. Possible fix: normalize both sides before comparing.
- **The note fires for a folder literally named `\x41`**, and its text blames non-English letters. It still discloses a real miss, so the harm is only the wording.
- **Test and commit wording.** The commit says the live test runs "with no language set", but the test's first case inherits the caller's `LANG`. My `env -u` run covered the true no-setting case.
- **Linux was not run.** That means `C.UTF-8` (it may be missing on some systems) and how Linux `ps` and `lsof` escape text. Inference, not tested: if `C.UTF-8` is missing, Linux `ps` may print `?` in command lines, and the note would not catch it. The header should say the Linux language handling is untested, as it already does for the `.service` check.
- **The language test still only checks for unreadable lines.** It does not compare start times or program names. m3 is still caught through Japanese.

## Processes I started

- Probe processes. Each was an idle Node process in a scratch folder, started and stopped by my probe scripts. At most 2 ran at once.
  - pids 92247 and 92248: the locale probe.
  - pids 1306, 1427, 1537, 1655, 1765, 1878, 3566, 4768, 4875, 5006 and 5132: the folder-name probes.
  - pid 7724: the decomposed-folder probe.
  - pids 11376 and 11587: the fake `lsof` probe.
  - pids 5278, 5386, 5487, 5600, 5757, 5952, 6106 and 6275: the backslash and tab probe.
  - A final check found none of these pids still running.
- Two short `sh` and `ps` runs (pids 72159 and 72166) that exited at once.
- Test runs, which started their own processes and stopped them. Each run had at most about 3 of its own processes at once. A final `pgrep -f 'ORPHANMARKER|CHILDMARKER'` found nothing.
- One earlier `pgrep` matched pid 28528, a `zsh` under a Claude Code session. It is not mine. I printed only its program name.
