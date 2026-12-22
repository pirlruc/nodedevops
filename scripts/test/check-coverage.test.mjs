import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../check-coverage.mjs", import.meta.url));

function run(content, { name = "coverage-summary.json", statements = "95", branches = "95" } = {}) {
  const path = join(mkdtempSync(join(tmpdir(), "coverage-")), name);
  if (content !== null) {
    writeFileSync(path, content);
  }
  const env = { ...process.env, STATEMENTS: statements, BRANCHES: branches };
  return spawnSync(process.execPath, [script, path], { env, encoding: "utf8" }).status;
}
const summary = (statements, branches, lines = statements) =>
  JSON.stringify({ total: { statements, lines, branches } });
const full = summary({ pct: 100 }, { pct: 100 });
const lcov = { name: "lcov.info" };

test("a report at the floors passes", () => {
  assert.equal(run(summary({ pct: 95 }, { pct: 95 })), 0);
});
test("a report below one floor fails", () => {
  assert.equal(run(summary({ pct: 94.99 }, { pct: 100 })), 1);
  assert.equal(run(summary({ pct: 100 }, { pct: 94.99 })), 1);
});
test("the line percentage of a summary meets the statement floor too (NODE-TEST-002)", () => {
  assert.equal(run(summary({ pct: 96 }, { pct: 100 }, { pct: 90 })), 1);
  assert.equal(run(summary({ pct: 96 }, { pct: 100 }, null)), 1);
  assert.equal(run(summary({ pct: 96 }, { pct: 100 }, { pct: 95 })), 0);
});
test("a missing or non-numeric percentage fails", () => {
  assert.equal(run(summary({ pct: "Unknown" }, { pct: 100 })), 1);
  assert.equal(run(summary({}, {})), 1);
  assert.equal(run("{}"), 1);
  assert.equal(run("null"), 1);
});
test("Istanbul Unknown passes only for code without branches", () => {
  assert.equal(run(summary({ pct: 100 }, { total: 0, pct: "Unknown" })), 0);
  assert.equal(run(summary({ pct: 100 }, { total: 3, pct: "Unknown" })), 1);
});
test("a floor that is not a percentage fails", () => {
  for (const statements of ["", " ", "abc", "-1", "101", "1e1"]) {
    assert.equal(run(full, { statements }), 1, `floor "${statements}"`);
  }
});
test("a missing or broken report fails", () => {
  assert.equal(run(null), 1);
  assert.equal(run("not json"), 1);
});
test("an LCOV report is read", () => {
  const rows = "SF:a.ts\nDA:1,1\nDA:2,4\nBRDA:1,0,0,1\nBRDA:1,0,1,2\nend_of_record\n";
  assert.equal(run(rows, lcov), 0);
  assert.equal(run(rows.replace("DA:2,4", "DA:2,0"), lcov), 1);
  assert.equal(run(rows.replace("BRDA:1,0,1,2", "BRDA:1,0,1,-"), lcov), 1);
});
test("an LCOV report without lines fails, and one without branches passes", () => {
  assert.equal(run("", lcov), 1);
  assert.equal(run("SF:a.ts\nend_of_record\n", lcov), 1);
  assert.equal(run("SF:a.ts\nDA:1,1\nend_of_record\n", lcov), 0);
});
test("LCOV percentages are not rounded down twice", () => {
  const rows = `SF:a.ts\n${Array.from({ length: 100 }, (_, i) => `DA:${i + 1},${i < 57 ? 1 : 0}`).join("\n")}\nend_of_record\n`;
  assert.equal(run(rows, { ...lcov, statements: "57", branches: "0" }), 0);
});
