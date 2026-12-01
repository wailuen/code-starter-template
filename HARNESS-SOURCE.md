# Harness source repository

Repository: wailuen/code-starter-template

This file marks the repository the harness is developed in. `.harness/tests/settings-deny.mjs`
checks that the harness's own `.claude/settings.json` holds exactly the entries the test expects,
so a change to one without the other fails. It runs that check only when this file is present and
the repository's `origin` remote is the one named above. A project copies this file only when it
copies the whole repository, for example with GitHub's "Use this template" button; its `origin`
is then another repository, so the check is skipped there. A project may delete this file.
