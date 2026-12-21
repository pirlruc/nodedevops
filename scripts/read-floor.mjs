// Print one threshold: the workflow input, else the pinned profile of the
// caller, else the org default.
// Usage: read-floor.mjs <key> <input> <profile path or ""> <default>
import { readFileSync } from "node:fs";
import { isMain } from "./is-main.mjs";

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
function inputValue(key, input) {
  const set = Number(input || 0);
  if (!Number.isFinite(set) || set < 0 || set > 100) {
    throw new Error(`${key}: "${input}" is not a percentage`);
  }
  return set;
}

/** Resolve a threshold. An input of 0 means "not set". */
export function resolveFloor(key, input, profile, fallback) {
  const set = inputValue(key, input);
  if (set > 0) {
    return { value: set, source: "input" };
  }
  if (profile === null) {
    return { value: Number(fallback), source: "org default" };
  }
  const value = profileValue(key, profile);
  if (!(value > 0 && value <= 100)) {
    throw new Error(`${key} is not in the pinned profile`);
  }
  return { value, source: "pinned profile" };
}

if (isMain(import.meta.url)) {
  const [key, input, path, fallback] = process.argv.slice(2);
  try {
    const profile = path ? readFileSync(path, "utf8") : null;
    const { value, source } = resolveFloor(key, input, profile, fallback);
    console.error(`${key}: ${value} (${source})`);
    console.log(value);
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
