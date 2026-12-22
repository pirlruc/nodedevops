// Start the scripts as a job does. A call through a symbolic link must also check.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isMain } from "../is-main.mjs";

const scripts = fileURLToPath(new URL("..", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "cli-"));
const linked = join(work, "linked");
symlinkSync(scripts, linked);

// npx is replaced: it prints the version, or the options of the named tsconfig.
const bin = join(work, "bin");
mkdirSync(bin);
writeFileSync(
  join(bin, "npx"),
  `#!/bin/sh
case "$*" in
*--version) echo "Version \${TSC_VERSION:-6.0.3}" ;;
*broken.json) echo "error TS5083"; exit 1 ;;
*loose.json) echo '{"compilerOptions":{"strict":false}}' ;;
*solution.json) echo '{"compilerOptions":{},"references":[{"path":"./strict.json"},{"path":"./loose.json"}]}' ;;
*cycle.json) echo '{"compilerOptions":{},"references":[{"path":"./cycle.json"},{"path":"./strict.json"}]}' ;;
*) echo '{}' ;;
esac
`,
);
chmodSync(join(bin, "npx"), 0o755);

function run(folder, script, args, env = {}) {
  const path = `${bin}:${process.env.PATH}`;
  const options = { env: { ...process.env, PATH: path, ...env }, encoding: "utf8" };
  return spawnSync(process.execPath, [join(folder, script), ...args], options);
}

for (const folder of [scripts, linked]) {
  const name = folder === linked ? "through a link" : "directly";

  test(`the coverage check fails under the floor ${name}`, () => {
    const report = join(work, "coverage-summary.json");
    writeFileSync(
      report,
      JSON.stringify({ total: { statements: { pct: 1 }, lines: { pct: 1 }, branches: { pct: 1 } } }),
    );
    const result = run(folder, "check-coverage.mjs", [report], { STATEMENTS: "95", BRANCHES: "95" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /statements 1 is below the floor 95/);
  });

  test(`the strict check reads every tsconfig ${name}`, () => {
    const check = (...configs) => run(folder, "check-strict-tsc.mjs", configs);
    assert.match(check("a.json", "b.json").stdout, /a\.json: strict\nb\.json: strict/);
    assert.match(check("a.json", "loose.json").stderr, /loose\.json: strict is off/);
    assert.match(check("broken.json").stderr, /failed: error TS5083/);
    assert.match(check().stderr, /no tsconfig was named/);
    // A list on several lines, as a YAML block gives it, keeps each entry.
    assert.match(check("a.json\nloose.json\n").stderr, /loose\.json: strict is off/);
    // A solution file has only references. Each one is checked, and once.
    assert.match(check("solution.json").stderr, /loose\.json: strict is off/);
    assert.equal((check("cycle.json").stdout.match(/strict\.json: strict/g) ?? []).length, 1);
    assert.equal(check().status, 1);
    assert.equal(run(folder, "check-strict-tsc.mjs", ["a.json"], { TSC_VERSION: "5.9.2" }).status, 1);
  });

  test(`the floor is printed ${name}`, () => {
    const profile = join(work, "profile.yml");
    writeFileSync(profile, "branch_coverage: 91\n");
    const read = (...args) => run(folder, "read-floor.mjs", args);
    assert.equal(read("branch_coverage", "0", profile, "95").stdout, "91\n");
    assert.equal(read("branch_coverage", "0", "", "95").stdout, "95\n");
    const missing = read("branch_coverage", "0", join(work, "none.yml"), "95");
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /::error::/);
  });
}

test("a module that node did not start is not the program", () => {
  assert.equal(isMain(new URL("../is-main.mjs", import.meta.url).href), false);
  assert.equal(isMain(new URL("../is-main.mjs", import.meta.url).href, join(linked, "is-main.mjs")), true);
});

test("without an argument or a floor, the coverage check reads the default report and fails", () => {
  const start = (env) =>
    spawnSync(process.execPath, [join(scripts, "check-coverage.mjs")], { cwd: work, env, encoding: "utf8" });
  assert.match(
    start({ STATEMENTS: "95", BRANCHES: "95" }).stderr,
    /no coverage report at coverage\/coverage-summary\.json/,
  );
  assert.match(start({}).stderr, /the statements floor is not a percentage/);
});
