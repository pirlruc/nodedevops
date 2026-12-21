import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { strictProblems } from "../check-strict-tsc.mjs";
import { resolveFloor } from "../read-floor.mjs";

const runner = fileURLToPath(new URL("../run-command.sh", import.meta.url));
const run = (command) =>
  spawnSync("bash", [runner, "lint_command"], { env: { ...process.env, COMMAND: command } }).status;

test("a caller command passes or fails as a whole", () => {
  assert.equal(run("true && true"), 0);
  assert.equal(run("false || true"), 0);
  for (const command of ["", "  \n ", "false", "false; true", "false | cat", "false\ntrue"]) {
    assert.notEqual(run(command), 0, JSON.stringify(command));
  }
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
