import assert from "node:assert/strict";
import { test } from "node:test";
import { grade } from "./grade.ts";

void test("a score has a band", () => {
  assert.equal(grade(50), "high");
  assert.equal(grade(49), "low");
});
