import assert from "node:assert/strict";
import { test } from "node:test";
import { Card } from "../src/Card.jsx";

// The "items" branch of label does not run: lines 8 and 9 stay missed.
test("one branch does not run", () => {
  assert.equal(Card({ title: "a" }).type, "section");
});
