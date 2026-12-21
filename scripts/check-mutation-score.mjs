// Fail under the mutation score floor (NODE-TEST-005).
// Usage: MUTATION_SCORE=70 check-mutation-score.mjs <mutation.json>
// Reads the mutation-testing-elements report that StrykerJS writes with the
// json reporter. score = (killed + timeout) / (killed + timeout + survived + no coverage)
import { appendFileSync, readFileSync } from "node:fs";

const DETECTED = ["Killed", "Timeout"];
const UNDETECTED = ["Survived", "NoCoverage"];
// Mutants that never became a runnable test do not count.
const INVALID = ["CompileError", "RuntimeError", "Ignored"];

function fail(message) {
  console.error(`::error::NODE-TEST-005: ${message}`);
  process.exit(1);
}

const [path] = process.argv.slice(2);
const floorText = process.env.MUTATION_SCORE ?? "";
const floor = Number(floorText);
if (floorText.trim() === "" || !(floor > 0 && floor <= 100)) {
  fail(`the floor is not a percentage: '${floorText}'`);
}

let report;
try {
  report = JSON.parse(readFileSync(path, "utf8"));
} catch (error) {
  fail(`cannot read the report, is the json reporter on? ${error.message}`);
}

const missed = [];
let detected = 0;
for (const [file, { mutants }] of Object.entries(report.files ?? {})) {
  for (const { status, mutatorName, location } of mutants) {
    if (DETECTED.includes(status)) detected += 1;
    else if (UNDETECTED.includes(status)) missed.push(`${file}:${location.start.line} ${mutatorName} ${status}`);
    else if (!INVALID.includes(status)) fail(`the run did not finish: a mutant has the status '${status}'`);
  }
}

const scored = detected + missed.length;
if (scored === 0) fail("no mutant was scored");
const score = (100 * detected) / scored;
const line = `mutation score ${score.toFixed(2)} (floor ${floor}), ${detected} of ${scored} mutants detected`;
for (const entry of missed) console.log(entry);
console.log(line);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
if (score < floor) fail("the mutation score is below the floor");
