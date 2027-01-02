// Fail under the mutation score floor, or over the timeout ceiling (NODE-TEST-005).
// Usage: MUTATION_SCORE=70 MUTATION_TIMEOUT_MAX_PERCENT=10 check-mutation-score.mjs <mutation.json>
// Reads the mutation-testing-elements report that StrykerJS writes with the
// json reporter. score = (killed + timeout) / (killed + timeout + survived + no coverage)
// A timeout counts as detected, as StrykerJS does, because a mutant can make a
// loop infinite. A slow runner also times out, so their share has a ceiling.
import { appendFileSync, readFileSync } from "node:fs";

const SCORED = ["Killed", "Timeout", "Survived", "NoCoverage"];
const UNDETECTED = ["Survived", "NoCoverage"];
// Mutants that never became a runnable test do not count.
const INVALID = ["CompileError", "RuntimeError", "Ignored"];

function fail(message) {
  console.error(`::error::NODE-TEST-005: ${message}`);
  process.exit(1);
}

/** A percentage from the environment. Number("") is 0, so test the text. */
function percentage(name, allowed) {
  const text = process.env[name] ?? "";
  const value = Number(text);
  if (text.trim() === "" || !(value <= 100 && allowed(value))) {
    fail(`${name} is not a percentage: '${text}'`);
  }
  return value;
}

const [path] = process.argv.slice(2);
const floor = percentage("MUTATION_SCORE", (value) => value > 0);
const ceiling = percentage("MUTATION_TIMEOUT_MAX_PERCENT", (value) => value >= 0);

let report;
try {
  report = JSON.parse(readFileSync(path, "utf8"));
} catch (error) {
  fail(`cannot read the report, is the json reporter on? ${error.message}`);
}

const count = Object.fromEntries(SCORED.map((status) => [status, 0]));
const missed = [];
for (const [file, { mutants }] of Object.entries(report.files ?? {})) {
  for (const { status, mutatorName, location } of mutants) {
    if (SCORED.includes(status)) count[status] += 1;
    else if (!INVALID.includes(status)) fail(`the run did not finish: a mutant has the status '${status}'`);
    if (UNDETECTED.includes(status)) missed.push(`${file}:${location.start.line} ${mutatorName} ${status}`);
  }
}

const detected = count.Killed + count.Timeout;
const scored = detected + missed.length;
if (scored === 0) fail("no mutant was scored");
const score = (100 * detected) / scored;
const timedOut = (100 * count.Timeout) / scored;
const line =
  `mutation score ${score.toFixed(2)} (floor ${floor}), ${detected} of ${scored} mutants detected: ` +
  `${count.Killed} killed, ${count.Timeout} timed out (${timedOut.toFixed(2)}%, ceiling ${ceiling}), ` +
  `${count.Survived} survived, ${count.NoCoverage} no coverage`;
for (const entry of missed) console.log(entry);
console.log(line);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
if (timedOut > ceiling) {
  fail(
    `${timedOut.toFixed(2)}% of the mutants timed out, over mutation_timeout_max_percent ${ceiling}. ` +
      "Lower the concurrency of Stryker, or raise timeoutMS",
  );
}
if (score < floor) fail("the mutation score is below the floor");
