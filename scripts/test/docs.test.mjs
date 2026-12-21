// The README and the examples pin the newest release in CHANGELOG.md, and pass the
// same value as devops_ref (CI-034, NDO-CMN-003).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const release = /^## \[(\d+\.\d+\.\d+)\]/m.exec(read("CHANGELOG.md"))?.[1];
const files = ["README.md", ...readdirSync(new URL("examples/", root)).map((name) => `examples/${name}`)];

test("the changelog names a release", () => {
  assert.match(release ?? "", /^\d+\.\d+\.\d+$/);
});

for (const file of files) {
  test(`${file} pins the newest release`, () => {
    const text = read(file);
    const pins = [...text.matchAll(/nodedevops\/\.github\/workflows\/[\w.-]+@(\S+)/g)].map((match) => match[1]);
    const refs = [...text.matchAll(/devops_ref: (\S+)/g)].map((match) => match[1]);
    assert.ok(pins.length > 0, `${file} has no pin`);
    assert.deepEqual([...new Set([...pins, ...refs])], [release]);
  });
}
