// Correct the line coverage of JSX modules that node --test measures through
// source maps (NODE-TEST-002). A transform can map the import of the JSX runtime,
// which it adds, to the first JSX element. Node then starts the module there and
// reports the lines above as missed. This hook maps that import to the start of
// the file, and no other generated code.
//
// Usage: node --enable-source-maps --import <transform> --import <this file> --test
// It goes after the transform of the caller, so that it sees the result.
import { Buffer } from "node:buffer";
import * as module from "node:module";
import { isMainThread } from "node:worker_threads";

const JSX_URL = /\.[jt]sx($|\?)/;
const RUNTIME_IMPORT = /^import\b[^"']*["']([^"']*\/jsx(?:-dev)?-runtime)["']/;
const INLINE_MAP = /(\/\/# sourceMappingURL=data:application\/json[^,]*;base64,)([A-Za-z0-9+/=]+)\s*$/;
const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** The numbers of one Base64 VLQ segment. */
function decode(segment) {
  const values = [];
  let value = 0;
  let shift = 0;
  for (const char of segment) {
    const digit = DIGITS.indexOf(char);
    value += (digit % 32) * 2 ** shift;
    shift += 5;
    if (digit >= 32) continue;
    values.push(value % 2 === 1 ? -Math.floor(value / 2) : value / 2);
    value = 0;
    shift = 0;
  }
  return values;
}

function encodeOne(number) {
  let value = number < 0 ? -number * 2 + 1 : number * 2;
  let text = "";
  do {
    const rest = Math.floor(value / 32);
    text += DIGITS[(value % 32) + (rest > 0 ? 32 : 0)];
    value = rest;
  } while (value > 0);
  return text;
}

/** Lines of segments with absolute fields. Only the column restarts on each line. */
function absolute(mappings) {
  const running = [0, 0, 0, 0, 0];
  return mappings.split(";").map((line) => {
    running[0] = 0;
    return line
      .split(",")
      .filter(Boolean)
      .map((segment) => decode(segment).map((delta, index) => (running[index] += delta)));
  });
}

function relative(lines) {
  const running = [0, 0, 0, 0, 0];
  const encodeSegment = (segment) =>
    segment
      .map((value, index) => {
        const text = encodeOne(value - running[index]);
        running[index] = value;
        return text;
      })
      .join("");
  return lines
    .map((line) => {
      running[0] = 0;
      return line.map(encodeSegment).join(",");
    })
    .join(";");
}

/** The generated lines that import a JSX runtime that the source does not import. */
function generatedImports(code, contents = []) {
  return code.split("\n").flatMap((line, index) => {
    const name = RUNTIME_IMPORT.exec(line)?.[1];
    const written = contents.some((content) => content?.includes(name));
    return name && !written ? [index] : [];
  });
}

/** The module with its generated JSX imports mapped to line 1 of the source. */
export function correct(source) {
  const found = INLINE_MAP.exec(source);
  if (!found) return source;
  const map = JSON.parse(Buffer.from(found[2], "base64").toString("utf8"));
  const imports = generatedImports(source.slice(0, found.index), map.sourcesContent);
  if (imports.length === 0) return source;
  const lines = absolute(map.mappings);
  for (const index of imports) lines[index] = [[0, 0, 0, 0]];
  map.mappings = relative(lines);
  const data = Buffer.from(JSON.stringify(map)).toString("base64");
  return `${source.slice(0, found.index)}${found[1]}${data}\n`;
}

function corrected(url, result) {
  if (!JSX_URL.test(url) || result.source === null || result.source === undefined) return result;
  return { ...result, source: correct(Buffer.from(result.source).toString("utf8")) };
}

/** The load hook for module.register, which Node 22 needs. */
export async function load(url, context, nextLoad) {
  return corrected(url, await nextLoad(url, context));
}

// From Node 24, a synchronous hook sees the result of both kinds of transform.
// Node 22 fails on a synchronous hook next to a CommonJS dependency.
if (isMainThread) {
  if (Number(process.versions.node.split(".")[0]) >= 24) {
    module.registerHooks({ load: (url, context, nextLoad) => corrected(url, nextLoad(url, context)) });
  } else {
    module.register(import.meta.url);
  }
}
