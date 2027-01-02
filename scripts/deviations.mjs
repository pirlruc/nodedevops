// Read docs/guardrail-deviations.yml of the caller (CI-067). Only a recorded and
// current entry lets a run be looser than the guardrail.
// Usage: deviations.mjs <Guardrail ID> <key>   (run at the root of the checkout)
// It passes when an entry of the ID covers the key: an entry without a key, or
// with that key.
import { existsSync, readFileSync } from "node:fs";
import { isMain } from "./is-main.mjs";

export const RECORD = "docs/guardrail-deviations.yml";
const REQUIRED = ["id", "why", "owner", "approved_by", "epic", "review"];
const FIELD = /^([a-z_]+):(?:\s+|$)(.*)$/;

/** A scalar without its quotes or its trailing comment. */
function scalar(text) {
  const quoted = /^(["'])(.*?)\1/.exec(text);
  return quoted ? quoted[2] : text.replace(/(^|\s+)#.*$/, "").trim();
}

/** The lines below "deviations:" up to the next key of the document. */
function block(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("#"));
  const start = lines.findIndex((line) => /^deviations:\s*(#.*)?$/.test(line));
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^[^\s-]/.test(line));
  return end < 0 ? rest : rest.slice(0, end);
}

/**
 * The entries of the record, in the block style of the schema. Deeper lines are
 * text of a value, not fields. Anything else gives no entry, so it allows nothing.
 */
export function entries(text) {
  const found = [];
  let column = -1;
  for (const line of block(text)) {
    const item = /^(\s*-\s+)/.exec(line);
    if (item && (column < 0 || item[1].length === column)) {
      column = item[1].length;
      found.push({});
    } else if (line.search(/\S/) !== column) {
      continue;
    }
    const field = FIELD.exec(line.slice(column));
    if (field) found.at(-1)[field[1]] = scalar(field[2]);
  }
  return found;
}

/** Complete, and its review date has not passed. */
function current(entry, today) {
  if (!REQUIRED.every((name) => entry[name])) return false;
  // A key needs both values (guardrails deviation schema).
  if (entry.key && !(entry.org_default && entry.repo_value)) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(entry.review) && entry.review >= today;
}

/** The current entries of the record at path. */
export function recorded(path = RECORD, today = new Date().toISOString().slice(0, 10)) {
  if (!existsSync(path)) return [];
  return entries(readFileSync(path, "utf8")).filter((entry) => current(entry, today));
}

/** True when a current entry records this value of this key. */
export function allows(path, key, value) {
  return recorded(path).some((entry) => entry.key === key && Number(entry.repo_value) === value);
}

if (isMain(import.meta.url)) {
  const [id, key] = process.argv.slice(2);
  if (!recorded().some((entry) => entry.id === id && (!entry.key || entry.key === key))) {
    console.error(`::error::${id}: no current entry in ${RECORD} covers ${key}`);
    process.exitCode = 1;
  }
}
