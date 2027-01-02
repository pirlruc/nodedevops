// The command that a step uses to accept a guardrail that it does not run (NDO-DES-01).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../deviations.mjs", import.meta.url));

function run(text, ...args) {
  const dir = mkdtempSync(join(tmpdir(), "deviations-"));
  if (text !== null) {
    mkdirSync(join(dir, "docs"));
    writeFileSync(join(dir, "docs", "guardrail-deviations.yml"), text);
  }
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: "utf8" });
}
const entry = (extra = "") =>
  `deviations:\n  - id: NODE-RUN-002\n    why: generated code\n    epic: FMT-001\n    owner: me\n    approved_by: Engineering Lead\n    review: 2999-01-01\n${extra}`;

test("an approved entry of the ID passes", () => {
  assert.equal(run(entry(), "NODE-RUN-002", "format_command").status, 0);
  const keyed = entry("    key: format_command\n    org_default: required\n    repo_value: none\n");
  assert.equal(run(keyed, "NODE-RUN-002", "format_command").status, 0);
});

test("no record, another ID, or another key of the ID fails", () => {
  assert.equal(run(null, "NODE-RUN-002", "format_command").status, 1);
  assert.equal(run(entry(), "NODE-QUAL-003", "run_knip").status, 1);
  const strict = entry("    key: strict\n    org_default: true\n    repo_value: false\n");
  const result = run(strict, "NODE-RUN-002", "format_command");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /NODE-RUN-002.*guardrail-deviations\.yml/);
});
