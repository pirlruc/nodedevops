// Print one threshold: the workflow input, else the pinned profile of the
// caller, else the org default. An input that is looser than the profile needs
// an entry with its key and repo_value in the deviation record (CI-067).
// Usage: read-floor.mjs <key> <input> <profile path or ""> <default> [record]
import { readFileSync } from "node:fs";
import { allows, RECORD } from "./deviations.mjs";
import { isMain } from "./is-main.mjs";

const percentage = {
  valid: (value) => value >= 0 && value <= 100,
  name: "a percentage",
};
const count = { valid: (value) => Number.isInteger(value) && value >= 0, name: "a positive whole number" };

// A floor is looser when it is lower, and a ceiling when it is higher. An older
// profile does not have an optional key.
const KEYS = {
  statement_coverage: { kind: percentage, looser: (set, org) => set < org },
  branch_coverage: { kind: percentage, looser: (set, org) => set < org },
  mutation_score_min: { kind: percentage, looser: (set, org) => set < org },
  mutation_timeout_max_percent: { kind: percentage, looser: (set, org) => set > org, optional: true },
  max_cyclomatic_complexity: { kind: count, looser: (set, org) => set > org },
};

/** The value of one key of the profile, or NaN. */
function profileValue(key, profile) {
  const line = profile.split("\n").find((entry) => entry.startsWith(`${key}:`)) ?? "";
  const text = line
    .slice(key.length + 1)
    .split("#")[0]
    .trim();
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
}

/** The workflow input as a number. 0 means "not set". */
function inputValue(key, input, kind) {
  const set = Number(input || 0);
  if (!kind.valid(set)) {
    throw new Error(`${key}: "${input}" is not ${kind.name}`);
  }
  return set;
}

/** The value that the org requires: of the pinned profile, or the org default. */
function orgValue(key, profile, fallback) {
  const value = profile === null ? NaN : profileValue(key, profile);
  if (value > 0 && KEYS[key].kind.valid(value)) {
    return { value, source: "pinned profile" };
  }
  return { value: Number(fallback), source: "org default" };
}

/** The value without an input. A pinned profile must have each key that is not optional. */
function unset(key, org, profile) {
  if (profile !== null && org.source !== "pinned profile" && !KEYS[key].optional) {
    throw new Error(`${key} is not in the pinned profile`);
  }
  return org;
}

/** Resolve a threshold. An input of 0 means "not set". */
export function resolveFloor(key, input, profile, fallback, record = RECORD) {
  const rule = KEYS[key];
  if (!rule) {
    throw new Error(`${key} is not a known threshold`);
  }
  const set = inputValue(key, input, rule.kind);
  const org = orgValue(key, profile, fallback);
  if (set === 0) return unset(key, org, profile);
  if (!rule.looser(set, org.value)) {
    return { value: set, source: "input" };
  }
  if (!allows(record, key, set)) {
    throw new Error(
      `${key}: ${set} is looser than ${org.value} (${org.source}), and ${record} has no current entry ` +
        `with key: ${key} and repo_value: ${set}`,
    );
  }
  return { value: set, source: "input, recorded deviation" };
}

if (isMain(import.meta.url)) {
  const [key, input, path, fallback, record] = process.argv.slice(2);
  try {
    const profile = path ? readFileSync(path, "utf8") : null;
    const { value, source } = resolveFloor(key, input, profile, fallback, record);
    console.error(`${key}: ${value} (${source})`);
    console.log(value);
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
