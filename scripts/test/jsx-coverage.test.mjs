// The generated import of a JSX runtime points at the start of the file, and
// nothing else changes (NDO-JSXCOV-001).
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { SourceMap } from "node:module";
import { test } from "node:test";
import { correct, load } from "../jsx-coverage.mjs";

const PREFIX = "//# sourceMappingURL=data:application/json;base64,";
// Line 0 maps to source line 4, column 4. Line 1 to line 0, and line 2 to line 1.
const MAPPINGS = "AAII;AAJJ;AACA";

function module(first, { mappings = MAPPINGS, content = "const a = 1;\nconst b = <p />;\n" } = {}) {
  const map = { version: 3, sources: ["a.jsx"], sourcesContent: [content], names: [], mappings };
  const data = Buffer.from(JSON.stringify(map)).toString("base64");
  return `${first}\nconst a = 1;\nconst b = jsx("p", {});\n${PREFIX}${data}\n`;
}

function entries(source) {
  const map = new SourceMap(JSON.parse(Buffer.from(source.split(PREFIX)[1], "base64")));
  return [0, 1, 2].map((line) => {
    const { originalLine, originalColumn } = map.findEntry(line, 0);
    return [originalLine, originalColumn];
  });
}

test("the mapping of the generated import moves to the start, and the others stay", () => {
  for (const runtime of ["react/jsx-runtime", "react/jsx-dev-runtime", "preact/jsx-runtime"]) {
    const source = module(`import { jsx } from "${runtime}";`);
    assert.deepEqual(entries(source)[0], [4, 4]);
    assert.deepEqual(entries(correct(source)), [
      [0, 0],
      [0, 0],
      [1, 0],
    ]);
  }
});

test("another import, a written import, and a module without a map stay as they are", () => {
  const other = module('import { x } from "./jsx-runtime-notes.js";');
  assert.equal(correct(other), other);
  const written = 'import { jsx } from "react/jsx-runtime";';
  const own = module(written, { content: `${written}\n` });
  assert.equal(correct(own), own);
  assert.equal(correct(`${written}\n`), `${written}\n`);
});

test("only JSX modules are changed", async () => {
  const source = module('import { jsx } from "react/jsx-runtime";');
  const next = (value) => async () => ({ format: "module", source: value });
  const jsx = await load("file:///a.tsx?x=1", {}, next(Buffer.from(source)));
  assert.notEqual(jsx.source, source);
  assert.equal((await load("file:///a.js", {}, next(source))).source, source);
  assert.equal((await load("file:///a.jsx", {}, next(null))).source, null);
});
