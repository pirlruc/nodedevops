// The complexity check with a stand-in ESLint. quality-faults.sh runs it with the real one.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { limit, loadESLint, problems } from "../check-complexity.mjs";

const script = fileURLToPath(new URL("../check-complexity.mjs", import.meta.url));

// A package whose ESLint returns the results in RESULTS and records its options.
function caller(results) {
  const dir = mkdtempSync(join(tmpdir(), "complexity-"));
  mkdirSync(join(dir, "node_modules", "eslint"), { recursive: true });
  writeFileSync(join(dir, "package.json"), "{}");
  writeFileSync(join(dir, "node_modules", "eslint", "package.json"), '{"name":"eslint","main":"index.js"}');
  writeFileSync(
    join(dir, "node_modules", "eslint", "index.js"),
    `exports.ESLint = class {
  constructor(options) { require("node:fs").writeFileSync("options.json", JSON.stringify(options)); }
  async lintFiles() { return ${JSON.stringify(results)}; }
};`,
  );
  writeFileSync(join(dir, "a.ts"), "export const a = 1;\n");
  return dir;
}

function run(dir, ...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: "utf8" });
}

const finding = { ruleId: "complexity", line: 3, message: "Function 'f' has a complexity of 9. Maximum allowed is 8." };

test("the limit is a positive whole number", () => {
  assert.equal(limit("8"), 8);
  for (const raw of [undefined, "", "0", "-1", "8.5", "abc"]) {
    assert.throws(() => limit(raw), /not a positive whole number/, `limit "${raw}"`);
  }
});

test("only complexity findings, parse errors, and inline settings count", () => {
  const read = (path) => (path === "inline.ts" ? '/* eslint complexity: ["error", 20] */\n' : "");
  const found = problems(
    [
      { filePath: "a.ts", messages: [finding, { ruleId: "no-console", line: 1, message: "console" }] },
      { filePath: "b.ts", messages: [{ ruleId: null, fatal: true, line: 2, message: "Parsing error" }] },
      { filePath: "inline.ts", messages: [] },
      { filePath: "clean.ts", messages: [] },
    ],
    read,
  );
  assert.deepEqual(found, [
    "a.ts:3 Function 'f' has a complexity of 9. Maximum allowed is 8.",
    "b.ts:2 Parsing error",
    "inline.ts: an inline eslint comment sets complexity",
  ]);
  assert.deepEqual(
    problems([{ filePath: "d.ts", messages: [] }], () => '/* eslint no-console: "off" */'),
    [],
  );
});

test("a package without eslint fails", async () => {
  await assert.rejects(loadESLint(mkdtempSync(join(tmpdir(), "none-"))), /eslint is not installed/);
});

test("the rule goes on top of the caller config, with the given limit", () => {
  const dir = caller([{ filePath: "a.ts", messages: [] }]);
  const result = run(dir, "8");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /no function over 8 in 1 files/);
  const options = JSON.parse(readFileSync(join(dir, "options.json"), "utf8"));
  // Not on data and style files, and without `files`, which would add files to the lint.
  assert.deepEqual(options, {
    overrideConfig: { ignores: ["**/*.{json,jsonc,json5,md,css,html,yml,yaml}"], rules: { complexity: ["error", 8] } },
  });
});

test("a finding, no file, or a bad limit fails", () => {
  const found = run(caller([{ filePath: "a.ts", messages: [finding] }]), "8", "src");
  assert.equal(found.status, 1);
  assert.match(found.stderr, /::error::NODE-CPLX-001: 1 problems with the limit 8/);
  assert.match(run(caller([]), "8").stderr, /ESLint checked no file/);
  assert.match(run(caller([]), "x").stderr, /not a positive whole number/);
});
