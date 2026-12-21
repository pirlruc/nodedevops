import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { referenceFile, strictProblems } from "../check-strict-tsc.mjs";
import { resolveFloor } from "../read-floor.mjs";

const runner = fileURLToPath(new URL("../run-command.sh", import.meta.url));
const run = (command, env = {}) =>
  spawnSync("bash", [runner, "lint_command"], { env: { ...process.env, COMMAND: command, ...env } }).status;

test("a caller command passes or fails as a whole", () => {
  assert.equal(run("true && true"), 0);
  assert.equal(run("false || true"), 0);
  for (const command of ["", "  \n ", "false", "false; true", "false | cat", "false\ntrue"]) {
    assert.notEqual(run(command), 0, JSON.stringify(command));
  }
});

test("a report from before the command does not count", () => {
  const report = join(mkdtempSync(join(tmpdir(), "report-")), "lcov.info");
  writeFileSync(report, "old");
  assert.equal(run("true", { FRESH_REPORT: report }), 0);
  assert.equal(existsSync(report), false);
  assert.equal(run(`echo new >${report}`, { FRESH_REPORT: report }), 0);
  assert.equal(readFileSync(report, "utf8"), "new\n");
});

test("a reference to a folder names its tsconfig.json", () => {
  const folder = mkdtempSync(join(tmpdir(), "ref-"));
  assert.equal(referenceFile(join(folder, "tsconfig.json"), "."), join(folder, "tsconfig.json"));
  assert.equal(referenceFile(join(folder, "a.json"), "./b.json"), join(folder, "b.json"));
});

const profile = "statement_coverage: 90   # NODE-TEST-002\nbranch_coverage: 85\nempty:\n";

test("a floor comes from the input, then the profile, then the default", () => {
  assert.equal(resolveFloor("statement_coverage", "97.5", profile, "95").value, 97.5);
  assert.equal(resolveFloor("statement_coverage", "0", profile, "95").value, 90);
  assert.equal(resolveFloor("branch_coverage", "", profile, "95").value, 85);
  assert.equal(resolveFloor("statement_coverage", "0", null, "95").value, 95);
});
test("a floor that cannot be read fails", () => {
  assert.throws(() => resolveFloor("missing", "0", profile, "95"));
  assert.throws(() => resolveFloor("empty", "0", profile, "95"));
  assert.throws(() => resolveFloor("statement_coverage", "101", profile, "95"));
  assert.throws(() => resolveFloor("statement_coverage", "abc", profile, "95"));
});

test("strict must be on, and no part of it may be off", () => {
  assert.deepEqual(strictProblems({ strict: true }, 5), []);
  assert.deepEqual(strictProblems({}, 6), []);
  assert.equal(strictProblems({}, 5).length, 1);
  assert.equal(strictProblems({ strict: false }, 6).length, 1);
  assert.equal(strictProblems({ strict: true, strictNullChecks: false }, 6).length, 1);
});
