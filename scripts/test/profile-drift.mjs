// CI-022: a caller without guardrails_token gets the fallback numbers of the
// workflows. Each one must equal its key in the pinned node profile.
// Usage: node scripts/test/profile-drift.mjs   (from the root, with docs/guardrails checked out)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PROFILE = "docs/guardrails/node/profile.thresholds.yml";
const WORKFLOWS = ".github/workflows";
// read-floor.mjs <key> "<input>" "<profile>" <fallback>
const CALL = /read-floor\.mjs"? (\w+) "[^"]*" "[^"]*" (\d+(?:\.\d+)?)/g;

const profile = new Map(
  [...readFileSync(PROFILE, "utf8").matchAll(/^(\w+):\s*(\d+(?:\.\d+)?)/gm)].map(([, key, value]) => [key, value]),
);
const problems = [];
let checked = 0;
for (const name of readdirSync(WORKFLOWS)) {
  for (const [, key, fallback] of readFileSync(join(WORKFLOWS, name), "utf8").matchAll(CALL)) {
    checked += 1;
    if (profile.get(key) !== fallback) {
      problems.push(`${name}: ${key} falls back to ${fallback}, the profile says ${profile.get(key) ?? "nothing"}`);
    }
  }
}
if (checked === 0) problems.push("no fallback was found, so nothing was compared");
for (const problem of problems) console.error(`::error::CI-022: ${problem}`);
if (problems.length > 0) process.exit(1);
console.log(`profile drift: ${checked} fallbacks equal ${PROFILE}`);
