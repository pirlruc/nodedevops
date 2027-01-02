// NODE-CPLX-001: no function is more complex than the limit, whatever the
// caller's ESLint config says. The rule goes on top of that config (CI-051),
// and only its findings and files ESLint cannot parse are reported.
// Usage: check-complexity.mjs <limit> [path]...   (run in the package directory)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isMain } from "./is-main.mjs";

// Languages without functions, where an ESLint plugin does not know the rule.
const DATA = "**/*.{json,jsonc,json5,md,css,html,yml,yaml}";

// An inline config comment can raise the limit without a disable marker.
const INLINE = /\/\*\s*eslint\s[^*]*\bcomplexity\b/;

/** The limit as a positive whole number. */
export function limit(raw) {
  const value = /^\d+$/.test(raw ?? "") ? Number(raw) : Number.NaN;
  if (!(value >= 1)) {
    throw new Error(`the limit is not a positive whole number: "${raw ?? ""}"`);
  }
  return value;
}

/** Complexity findings, parse errors, and inline comments that set the rule. */
export function problems(results, read = (path) => readFileSync(path, "utf8")) {
  return results.flatMap(({ filePath, messages }) => [
    ...messages
      .filter((message) => message.ruleId === "complexity" || message.fatal)
      .map((message) => `${filePath}:${message.line} ${message.message}`),
    ...(INLINE.test(read(filePath)) ? [`${filePath}: an inline eslint comment sets complexity`] : []),
  ]);
}

/** The ESLint class of the caller's lockfile. */
export async function loadESLint(directory) {
  let path;
  try {
    path = createRequire(join(directory, "package.json")).resolve("eslint");
  } catch (error) {
    throw new Error(`eslint is not installed in ${directory}: ${error.message}`);
  }
  return (await import(pathToFileURL(path).href)).ESLint;
}

async function main([raw, ...paths]) {
  const max = limit(raw);
  const ESLint = await loadESLint(process.cwd());
  const eslint = new ESLint({ overrideConfig: { ignores: [DATA], rules: { complexity: ["error", max] } } });
  const results = await eslint.lintFiles(paths.length > 0 ? paths : ["."]);
  if (results.length === 0) {
    throw new Error("ESLint checked no file");
  }
  const found = problems(results);
  if (found.length > 0) {
    throw new Error(`${found.length} problems with the limit ${max}\n${found.join("\n")}`);
  }
  console.log(`complexity: no function over ${max} in ${results.length} files`);
}

if (isMain(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`::error::NODE-CPLX-001: ${error.message}`);
    process.exitCode = 1;
  });
}
