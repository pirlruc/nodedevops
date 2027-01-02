// What the reusable workflows must hold, read as text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (name) => readFileSync(new URL(`../../.github/workflows/${name}`, import.meta.url), "utf8");

test("the mutation report is uploaded, also after a failure (NDO-IMP-01)", () => {
  const text = read("node-mutation.yml");
  const step = text.slice(text.indexOf("- name: Upload the report"));
  assert.match(step, /if: always\(\) && steps\.mutate\.outcome != 'skipped'/);
  assert.match(step, /uses: actions\/upload-artifact@[0-9a-f]{40}/);
  assert.match(step, /reports\/mutation\n/);
  assert.match(step, /retention-days: 1\n/);
});
