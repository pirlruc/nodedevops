// A floor below the profile needs a recorded deviation (NDO-BUG-01, NDO-BUG-02).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../read-floor.mjs", import.meta.url));
const PROFILE = "statement_coverage: 95 # NODE-TEST-002\nmax_cyclomatic_complexity: 8\n";

function entry(fields) {
  const all = {
    id: "NODE-TEST-002",
    key: "statement_coverage",
    org_default: 95,
    repo_value: 90,
    why: "legacy module",
    epic: "COV-001",
    owner: "maintainer",
    approved_by: "Engineering Lead",
    review: "2999-01-01",
    ...fields,
  };
  const rows = Object.entries(all).filter(([, value]) => value !== undefined);
  return rows.map(([name, value], index) => `${index === 0 ? "  - " : "    "}${name}: ${value}`).join("\n");
}

function run(key, input, { profile = PROFILE, deviations, fallback = "95" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "floor-"));
  let path = "";
  if (profile !== null) {
    path = join(dir, "profile.yml");
    writeFileSync(path, profile);
  }
  const record = join(dir, "deviations.yml");
  if (deviations !== undefined) writeFileSync(record, deviations);
  return spawnSync(process.execPath, [script, key, input, path, fallback, record], { encoding: "utf8" });
}
const record = (...entries) => ({ deviations: `# record\ndeviations:\n${entries.join("\n")}\n` });

test("an input looser than the profile needs a deviation", () => {
  const result = run("statement_coverage", "90");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /statement_coverage: 90 is looser than 95.*no current entry/);
  assert.equal(run("statement_coverage", "1", { profile: null }).status, 1);
  assert.equal(run("max_cyclomatic_complexity", "99", { fallback: "8" }).status, 1);
});

test("the same and a stricter input need no record", () => {
  for (const [key, input, fallback] of [
    ["statement_coverage", "95", "95"],
    ["statement_coverage", "100", "95"],
    ["max_cyclomatic_complexity", "5", "8"],
  ]) {
    const result = run(key, input, { fallback });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), input);
  }
});

test("a recorded key and repo_value allow the looser input", () => {
  assert.equal(run("statement_coverage", "90", record(entry({}))).status, 0);
  const quoted = entry({ key: '"statement_coverage"', repo_value: "90 # phase 2", why: ">-\n      repo_value: 1" });
  assert.equal(run("statement_coverage", "90", record(entry({ key: "branch_coverage" }), quoted)).status, 0);
});

test("a record that does not cover the input fails", () => {
  for (const fields of [
    { key: "branch_coverage" },
    { repo_value: 91 },
    { org_default: undefined },
    { approved_by: undefined },
    { epic: '""' },
    { review: "2001-01-01" },
    { review: "soon" },
  ]) {
    assert.equal(run("statement_coverage", "90", record(entry(fields))).status, 1, JSON.stringify(fields));
  }
  assert.equal(run("statement_coverage", "90", { deviations: "deviations: []\n" }).status, 1);
  assert.equal(run("statement_coverage", "90", { deviations: `other:\n${entry({})}\n` }).status, 1);
});

test("the complexity limit is a whole count, not a percentage (NDO-BUG-02)", () => {
  const decimal = run("max_cyclomatic_complexity", "8.5", { fallback: "8" });
  assert.equal(decimal.status, 1);
  assert.match(decimal.stderr, /max_cyclomatic_complexity: "8\.5" is not a positive whole number/);
  const large = run("max_cyclomatic_complexity", "120", { fallback: "8" });
  assert.match(large.stderr, /120 is looser than 8/);
});

test("without an input, the profile or the org default applies", () => {
  assert.equal(run("statement_coverage", "0").stdout.trim(), "95");
  assert.equal(run("statement_coverage", "", { profile: null }).stdout.trim(), "95");
  assert.match(run("statement_coverage", "0", { profile: "other: 1\n" }).stderr, /is not in the pinned profile/);
});

test("a bad input and an unknown key fail", () => {
  assert.match(run("statement_coverage", "101").stderr, /not a percentage/);
  assert.match(run("statement_coverage", "-1").stderr, /not a percentage/);
  assert.match(run("unknown_key", "1").stderr, /unknown_key is not a known threshold/);
});

test("a higher timeout ceiling needs a deviation, and an old profile gives the org default", () => {
  const key = "mutation_timeout_max_percent";
  assert.equal(run(key, "0", { fallback: "10" }).stdout.trim(), "10");
  assert.equal(run(key, "0", { profile: "mutation_timeout_max_percent: 5\n", fallback: "10" }).stdout.trim(), "5");
  assert.equal(run(key, "25", { fallback: "10" }).status, 1);
  assert.equal(
    run(key, "25", { fallback: "10", ...record(entry({ key, org_default: 10, repo_value: 25 })) }).status,
    0,
  );
  assert.equal(run(key, "5", { fallback: "10" }).status, 0);
});
