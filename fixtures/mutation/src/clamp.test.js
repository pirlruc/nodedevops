import assert from "node:assert/strict";
import { test } from "node:test";
import { clamp } from "./clamp.js";

test("clamp keeps a value between the limits", () => {
  assert.equal(clamp(5, 1, 9), 5);
  assert.equal(clamp(0, 1, 9), 1);
  assert.equal(clamp(10, 1, 9), 9);
});
