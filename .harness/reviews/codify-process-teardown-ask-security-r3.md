# Security Review — codify-process-teardown-ask, round 3, lens: security

Reviewer: `security-reviewer` agent (Claude Code subagent), dispatched by the orchestrator.
Reviewed commit: 258b5856af506bd61b47103fa149c4837b144352

Verdict: NOT_CLEAR

Private reference: GHSA-885p-9fgj-7xrq (private draft security advisory)

This repository is public, so only each finding's key, category and severity is recorded here
(`.claude/rules/security.md` § Public Repositories — Security Findings Stay Private).

| Key | Category | Severity |
| --- | --- | --- |
| sec-r3-attached-compose-stops-shared-service | BUG | MEDIUM |
| sec-r3-label-blind-below-row | BUG | LOW |
| sec-r3-accented-repo-silent-miss | BUG | LOW |
| sec-r3-tmpfs-data-lost-on-stop | BUG | LOW |
| sec-r3-cmdline-unanchored-match | BUG | LOW |
| sec-r3-folder-gone-not-removed | INCREMENTAL | LOW |
| sec-r3-row-omits-folder | INCREMENTAL | LOW |
| sec-r3-cwd-inherited-apps | INCREMENTAL | LOW |
| sec-r3-docker-error-silent | INCREMENTAL | LOW |
| sec-r3-noncompose-container-invisible | INCREMENTAL | LOW |
| sec-r3-delegation-never-vs-ask | INCREMENTAL | LOW |
| sec-r3-codex-own-process-unstoppable | INCREMENTAL | LOW |
| sec-r3-task-id-shared-folder | INCREMENTAL | LOW |
| sec-r3-auto-backgrounded-task | INCREMENTAL | LOW |
