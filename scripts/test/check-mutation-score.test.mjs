import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

process.env.MUTATION_TIMEOUT_MAX_PERCENT = "10";
const SCRIPT = new URL("../check-mutation-score.mjs", import.meta.url).pathname;
const path = join(mkdtempSync(join(tmpdir(), "mutation-")), "mutation.json");

function run(statuses, floor = "70", ceiling = "10") {
  const mutants = statuses.map((status) => ({ status, mutatorName: "Block", location: { start: { line: 3 } } }));
  writeFileSync(path, JSON.stringify({ files: { "src/a.js": { mutants } } }));
  const env = {
    ...process.env,
    MUTATION_SCORE: floor,
    MUTATION_TIMEOUT_MAX_PERCENT: ceiling,
    GITHUB_STEP_SUMMARY: "",
  };
  return spawnSync(process.execPath, [SCRIPT, path], { env, encoding: "utf8" });
}
const times = (count, status) => Array(count).fill(status);

test("the score counts killed and timed-out mutants", () => {
  const result = run([...times(6, "Killed"), "Timeout", ...times(2, "Survived"), "NoCoverage"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /mutation score 70\.00/);
  assert.match(result.stdout, /src\/a\.js:3 Block Survived/);
});

test("a score under the floor fails", () => {
  assert.equal(run([...times(6, "Killed"), ...times(3, "Survived")]).status, 1);
});

test("invalid mutants do not count, and a run without a scored mutant fails", () => {
  assert.equal(run(["Killed", "Ignored", "CompileError", "RuntimeError"]).status, 0);
  assert.equal(run(["Ignored", "CompileError"]).status, 1);
  assert.equal(run([]).status, 1);
});

test("an unfinished run, a broken report, and a bad floor fail", () => {
  assert.equal(run(["Killed", "Pending"]).status, 1);
  for (const floor of ["", "0", "x", "101"]) assert.equal(run(["Killed"], floor).status, 1, floor);
  writeFileSync(path, "{");
  const env = { ...process.env, MUTATION_SCORE: "70" };
  assert.equal(spawnSync(process.execPath, [SCRIPT, path], { env }).status, 1);
  assert.equal(spawnSync(process.execPath, [SCRIPT, `${path}.none`], { env }).status, 1);
});

test("the score is in the job summary", () => {
  const summary = `${path}.md`;
  writeFileSync(path, JSON.stringify({ files: { "a.js": { mutants: [{ status: "Killed" }] } } }));
  const env = { ...process.env, MUTATION_SCORE: "70", GITHUB_STEP_SUMMARY: summary };
  assert.equal(spawnSync(process.execPath, [SCRIPT, path], { env }).status, 0);
  assert.match(readFileSync(summary, "utf8"), /mutation score 100\.00/);
});

test("a report without files and a floor that is not set fail", () => {
  writeFileSync(path, "{}");
  const env = { ...process.env, MUTATION_SCORE: "70" };
  assert.match(spawnSync(process.execPath, [SCRIPT, path], { env, encoding: "utf8" }).stderr, /no mutant was scored/);
  delete env.MUTATION_SCORE;
  assert.match(spawnSync(process.execPath, [SCRIPT, path], { env, encoding: "utf8" }).stderr, /not a percentage/);
});

test("a run that rests on timeouts fails, whatever its score (NODE-TEST-005)", () => {
  for (const statuses of [
    [...times(128, "Timeout"), ...times(9, "Killed")],
    times(5, "Timeout"),
  ]) {
    const result = run(statuses);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, /timed out.*mutation_timeout_max_percent.*concurrency.*timeoutMS/);
  }
});

test("the share of timeouts may reach the ceiling, and the ceiling is the input", () => {
  const statuses = [...times(2, "Timeout"), ...times(8, "Killed")];
  assert.equal(run(statuses).status, 1);
  assert.equal(run(statuses, "70", "20").status, 0);
  assert.equal(run(times(3, "Killed"), "70", "0").status, 0);
  for (const ceiling of ["", "x", "101", "-1"]) assert.equal(run(["Killed"], "70", ceiling).status, 1, ceiling);
});

test("the summary counts each outcome", () => {
  const statuses = [...times(16, "Killed"), "Timeout", ...times(2, "Survived"), "NoCoverage", "Ignored"];
  assert.match(
    run(statuses).stdout,
    /17 of 20 mutants detected: 16 killed, 1 timed out \(5\.00%, ceiling 10\), 2 survived, 1 no coverage/,
  );
});
