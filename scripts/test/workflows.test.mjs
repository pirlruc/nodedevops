// What the reusable workflows must hold, read as text.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (name) => readFileSync(new URL(`../../.github/workflows/${name}`, import.meta.url), "utf8");

test("the mutation report is uploaded, also after a failure (NDO-IMP-01)", () => {
  const text = read("node-mutation.yml");
  const step = text.slice(text.indexOf("- name: Upload the report"));
  assert.match(step, /if: always\(\) && steps\.mutate\.outcome != 'skipped'/);
  assert.match(step, /uses: actions\/upload-artifact@[0-9a-f]{40}/);
  assert.match(step, /reports\/mutation\n/);
  assert.match(step, /retention-days: 1\n/);
});

// The script of the step that resolves the floors, up to the next step.
function resolveStep() {
  const text = read("node-quality.yml");
  const from = text.indexOf("- name: Resolve the coverage floors");
  const step = text.slice(text.indexOf("run: |\n", from) + 7, text.indexOf("- name:", from + 1));
  return step.replace(/^ {10}/gm, "");
}

function resolve(format, deviations) {
  const dir = mkdtempSync(join(tmpdir(), "step-"));
  if (deviations) {
    mkdirSync(join(dir, "docs"));
    writeFileSync(join(dir, "docs", "guardrail-deviations.yml"), deviations);
  }
  const env = {
    ...process.env,
    GATES: fileURLToPath(new URL("..", import.meta.url)),
    GITHUB_ENV: join(dir, "env"),
    HAS_GUARDRAILS_TOKEN: "false",
    STATEMENTS_INPUT: "0",
    BRANCHES_INPUT: "0",
    COMPLEXITY_INPUT: "0",
    FORMAT: format,
    KNIP: "true",
  };
  return spawnSync("bash", ["-c", resolveStep()], { cwd: dir, env, encoding: "utf8" });
}

test("an empty format_command fails without a NODE-RUN-002 deviation (NDO-DES-01)", () => {
  assert.equal(resolve("npm run format").status, 0);
  const empty = resolve(" ");
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /NODE-RUN-002: format_command is empty/);
  const record =
    "deviations:\n  - id: NODE-RUN-002\n    why: x\n    epic: X-001\n    owner: me\n" +
    "    approved_by: Engineering Lead\n    review: 2999-01-01\n";
  const recorded = resolve("", record);
  assert.equal(recorded.status, 0, recorded.stderr);
});

test("each browser job compares the image with the lockfile before it uses it (NDO-DES-01)", () => {
  for (const name of ["node-e2e.yml", "node-ui-property.yml"]) {
    const text = read(name);
    const check = text.indexOf('check-playwright-image.mjs" "${PLAYWRIGHT_IMAGE}"');
    assert.ok(check > text.indexOf("run: npm ci\n"), name);
    assert.ok(check < text.indexOf("- name: Start the stack"), name);
  }
});

test("node-quality offers the JSX coverage hook after the install (NDO-JSXCOV-001)", () => {
  const text = read("node-quality.yml");
  const offer = text.indexOf("JSX_COVERAGE_HOOK=${PWD}/node_modules/.nodedevops/jsx-coverage.mjs");
  assert.ok(offer > text.indexOf("run: npm ci\n"));
  assert.ok(offer < text.indexOf("- name: Test"));
});

test("each reusable job takes its runner from runs_on (NDO-NJORD-001)", () => {
  const names = readdirSync(new URL("../../.github/workflows/", import.meta.url));
  const reusables = names.filter((name) => name.startsWith("node-"));
  assert.equal(reusables.length, 5);
  for (const name of reusables) {
    const text = read(name);
    const input = /^ {6}runs_on:\n(?: {8}.*\n)+/m.exec(text)?.[0] ?? "";
    assert.match(input, /type: string\n/, name);
    assert.match(input, /default: '"ubuntu-24\.04"'\n/, name);
    const labels = [...text.matchAll(/^ {4}runs-on: (.*)$/gm)].map((match) => match[1]);
    assert.deepEqual([...new Set(labels)], [`\${{ fromJSON(inputs.runs_on || '"ubuntu-24.04"') }}`], name);
  }
});

// The glob of common-scan-upload.yml, which neither caller overrides.
const UPLOADED = /^common-.*-results/;

// The job upload-scans of a caller, up to the next job.
const uploadJob = (name) => /^ {2}upload-scans:\n(?: {4}.*\n|\n)+/m.exec(read(name))?.[0] ?? "";

test("the scan upload runs on a default branch run with the server set (CI-071)", () => {
  for (const name of ["ci.yml", "security.yml"]) {
    const job = uploadJob(name);
    assert.match(job, /vars\.DEFECTDOJO_URL != ''/, name);
    assert.match(job, /common-scan-upload\.yml@[0-9a-f]{40} /, name);
    assert.match(job, /id-token: write/, name);
    assert.doesNotMatch(job, /pattern:/, name);
  }
  assert.doesNotMatch(uploadJob("ci.yml"), /pull_request/);
});

test("the artifacts of the fixture calls stay out of the scan upload (CI-071)", () => {
  // The names that ci.yml and weekly.yml pass, and the defaults of the reusables.
  const passed = ["ci.yml", "weekly.yml"].flatMap((name) =>
    [...read(name).matchAll(/^ {6}artifact_name: (\S+)$/gm)].map((match) => match[1]),
  );
  const defaults = ["node-dist.yml", "node-e2e.yml", "node-ui-property.yml"].map(
    (name) => /^ {6}artifact_name:\n(?: {8}.*\n)*? {8}default: (\S+)\n/m.exec(read(name))?.[1],
  );
  const mutation = /NAME="(mutation-report-)/.exec(read("node-mutation.yml"))?.[1];
  assert.deepEqual(passed, ["fixture-dist"]);
  for (const artifact of [...passed, ...defaults, mutation]) {
    assert.ok(artifact, "an artifact name was not read");
    assert.doesNotMatch(artifact, UPLOADED);
  }
  assert.match("common-secrets-sast-results", UPLOADED);
  assert.match("common-infra-lint-results", UPLOADED);
});

test("the required check of ci.yml needs every other job (CI-044)", () => {
  const text = read("ci.yml");
  const jobs = [...text.slice(text.indexOf("\njobs:\n")).matchAll(/^ {2}([a-z0-9-]+):$/gm)].map((match) => match[1]);
  const needs = /^ {2}required:\n[\s\S]*? {4}needs:\n((?: {6}- .*\n)+)/m.exec(text)?.[1] ?? "";
  const listed = [...needs.matchAll(/- (\S+)/g)].map((match) => match[1]);
  assert.deepEqual(listed.sort(), jobs.filter((job) => job !== "required").sort());
});
