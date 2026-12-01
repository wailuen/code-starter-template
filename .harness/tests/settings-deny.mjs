// Self-tests for `.claude/settings.json`: the file parses, holds its deny list under
// `permissions`, and keeps every `.env` entry the harness ships (README § Starting a new
// project, step 1). A project's own extra entries are fine, and so is leaving out the
// `.env.example` exception. It checks the file only; it does not start Claude Code.
// Run from the repository root: `node --test ".harness/tests/*.mjs"`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The harness's entries, kept here on purpose: a test that read them from the file it checks
// could never fail. Keep this list in step with `.claude/settings.json` in the harness.
const REQUIRED = [
  "Read(**/.env)",
  "Read(**/.env.*)",
  "Read(**/.envrc)",
  "Read(//**/.env)",
  "Read(//**/.envrc)",
  "Read(//**/.env.local)",
  "Read(//**/.env.*.local)",
  "Read(//**/.env.development)",
  "Read(//**/.env.production)",
  "Read(//**/.env.staging)",
  "Read(//**/.env.test)",
];
const OPTIONAL = ["Read(!**/.env.example)"];

function settingsProblems(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return [`does not parse: ${e.message}`];
  }
  const deny = data?.permissions?.deny;
  if (!Array.isArray(deny)) return ["has no `permissions.deny` list"];
  return REQUIRED.filter((e) => !deny.includes(e)).map((e) => `lacks ${e}`);
}

const harnessFile = JSON.stringify({ permissions: { deny: [...REQUIRED.slice(0, 2), ...OPTIONAL, ...REQUIRED.slice(2)] } }, null, 2);

test("the repository's .claude/settings.json parses and holds the harness deny entries", () => {
  const path = fileURLToPath(new URL("../../.claude/settings.json", import.meta.url));
  assert.deepEqual(settingsProblems(readFileSync(path, "utf8")), []);
});

test("a project's own entries and other keys, with or without the .env.example exception, pass", () => {
  const own = { permissions: { deny: ["Read(./secrets/**)", ...REQUIRED, ...OPTIONAL], allow: ["Bash(npm test)"] }, hooks: {} };
  assert.deepEqual(settingsProblems(JSON.stringify(own)), []);
  const noException = { permissions: { deny: ["Read(**/.env*)", ...REQUIRED] } };
  assert.deepEqual(settingsProblems(JSON.stringify(noException)), []);
});

test("a file that does not parse fails", () => {
  const broken = harnessFile.replace(/"\n {4}\]/, '",\n    ]');
  assert.notEqual(broken, harnessFile);
  const problems = settingsProblems(broken);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^does not parse/);
});

test("a deny list outside `permissions` fails", () => {
  const wrongLevel = JSON.stringify({ deny: REQUIRED, permissions: {} });
  assert.deepEqual(settingsProblems(wrongLevel), ["has no `permissions.deny` list"]);
  assert.deepEqual(settingsProblems(JSON.stringify({ deny: REQUIRED })), ["has no `permissions.deny` list"]);
});

test("a missing harness entry fails and is named", () => {
  const missing = { permissions: { deny: REQUIRED.filter((e) => e !== "Read(**/.env)") } };
  assert.deepEqual(settingsProblems(JSON.stringify(missing)), ["lacks Read(**/.env)"]);
});
