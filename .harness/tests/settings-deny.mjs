// Self-tests for `.claude/settings.json`: the file parses, holds its deny list under
// `permissions`, and keeps every `.env` entry the harness ships (README § Starting a new
// project, step 1). A project's own extra entries are fine, and so is leaving out the
// `.env.example` exception. It checks the file only; it does not start Claude Code.
// Run from the repository root: `node --test ".harness/tests/*.mjs"`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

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

// Only in the harness's own repository: the settings file must hold exactly REQUIRED and
// OPTIONAL, so a harness entry added to one but not the other fails here. HARNESS-SOURCE.md at the
// root names that repository; the check runs only when the file is present and the last two parts
// of the path of the `origin` remote are that name, ignoring letter case. A project made by copying the whole repository (GitHub's "Use this
// template") has another origin, and a project's merged file holds its own entries, so there the
// test is skipped, and says why.
function harnessSourceSkipReason() {
  const marker = fileURLToPath(new URL("../../HARNESS-SOURCE.md", import.meta.url));
  if (!existsSync(marker)) return "not the harness repository (no HARNESS-SOURCE.md at the root)";
  const name = /^Repository: (\S+)$/m.exec(readFileSync(marker, "utf8"))?.[1];
  if (!name) return "HARNESS-SOURCE.md names no repository";
  let origin = "";
  try {
    origin = execFileSync("git", ["remote", "get-url", "origin"], { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "no origin remote, so not the harness repository";
  }
  // Compare only the last two path parts, without any user name, password or token before "@",
  // ignoring letter case and a trailing "/" or ".git". The address is never printed.
  const path = origin.slice(origin.lastIndexOf("@") + 1).toLowerCase().replace(/\/+$/, "").replace(/\.git$/, "");
  const originName = path.split(/[/:]/).slice(-2).join("/");
  return originName === name.toLowerCase() ? null : `origin is not ${name}, so not the harness repository`;
}

test("in the harness repository, .claude/settings.json holds exactly the expected entries", (t) => {
  const reason = harnessSourceSkipReason();
  if (reason) {
    t.skip(reason);
    return;
  }
  const deny = JSON.parse(readFileSync(fileURLToPath(new URL("../../.claude/settings.json", import.meta.url)), "utf8")).permissions.deny;
  const expected = [...REQUIRED, ...OPTIONAL];
  assert.deepEqual(deny.filter((e) => !expected.includes(e)), [], "entries in .claude/settings.json missing from this test's lists (if this is a project, not the harness, delete HARNESS-SOURCE.md)");
  assert.deepEqual(expected.filter((e) => !deny.includes(e)), [], "entries in this test's lists missing from .claude/settings.json (if this is a project, not the harness, delete HARNESS-SOURCE.md)");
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
