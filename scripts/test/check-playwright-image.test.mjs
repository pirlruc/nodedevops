// The browsers of the image match @playwright/test of the lockfile (NDO-DES-01).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../check-playwright-image.mjs", import.meta.url));
const digest = `@sha256:${"0".repeat(64)}`;

function run(image, version = "1.66.0") {
  const dir = mkdtempSync(join(tmpdir(), "playwright-"));
  if (version) {
    const pack = join(dir, "node_modules", "@playwright", "test");
    mkdirSync(pack, { recursive: true });
    writeFileSync(join(pack, "package.json"), JSON.stringify({ name: "@playwright/test", version }));
  }
  return spawnSync(process.execPath, [script, image], { cwd: dir, encoding: "utf8" });
}

test("an image of the installed version passes", () => {
  for (const tag of ["v1.66.0-noble", "v1.66.0", "v1.66.0-jammy"]) {
    const result = run(`mcr.microsoft.com/playwright:${tag}${digest}`);
    assert.equal(result.status, 0, result.stderr);
  }
});

test("another version, no version tag, or no package fails", () => {
  const other = run(`mcr.microsoft.com/playwright:v1.65.0-noble${digest}`);
  assert.equal(other.status, 1);
  assert.match(other.stderr, /playwright_image has 1\.65\.0, and @playwright\/test is 1\.66\.0/);
  assert.match(run(`mcr.microsoft.com/playwright${digest}`).stderr, /no version tag/);
  assert.match(run(`registry:5000/playwright${digest}`).stderr, /no version tag/);
  assert.match(run(`mcr.microsoft.com/playwright:v1.66.0-noble${digest}`, "").stderr, /is not installed/);
});
