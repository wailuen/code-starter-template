# Harness source repository

Repository: wailuen/code-starter-template

This file marks the repository the harness is developed in. `.harness/tests/settings-deny.mjs`
checks that the harness's own `.claude/settings.json` holds exactly the entries the test expects,
so a change to one without the other fails. It runs that check only when this file is present and
the last two parts of the path of the repository's `origin` remote are the name above, ignoring
letter case. A project made with GitHub's
"Use this template" button gets this file, but its `origin` is another repository, so the check
is skipped there. If you cloned this repository directly to start a project, delete this file.
