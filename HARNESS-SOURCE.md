# Harness source repository

This file marks the repository the harness is developed in. Projects that adopt the harness do
not copy it (`.harness/README.md` § Starting a new project, step 1, copies only `.claude/`,
`.harness/`, the `.gitignore` entries and `AGENTS.md`).

While it is here, `.harness/tests/settings-deny.mjs` also checks that the harness's own
`.claude/settings.json` holds exactly the entries the test expects, so a change to one without the
other fails. If you copied this whole repository to start a project, delete this file.
