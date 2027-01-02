import assert from "node:assert/strict";
import { test } from "node:test";
import { Card } from "../src/Card.jsx";

test("every branch runs", () => {
  assert.equal(Card({ title: "a" }).type, "section");
  assert.equal(Card({ title: "a", rows: [1, 2] }).type, "section");
});
