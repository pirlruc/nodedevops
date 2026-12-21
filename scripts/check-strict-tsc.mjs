// NODE-RUN-002: every named tsconfig compiles with strict, and so does each
// project that it references.
// Usage: check-strict-tsc.mjs <tsconfig>...   (run in the package directory)
// An argument can hold several files, separated by spaces or line breaks.
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { isMain } from "./is-main.mjs";

const FAMILY = [
  "noImplicitAny",
  "noImplicitThis",
  "strictBindCallApply",
  "strictBuiltinIteratorReturn",
  "strictFunctionTypes",
  "strictNullChecks",
  "strictPropertyInitialization",
  "useUnknownInCatchVariables",
  "alwaysStrict",
];

/** Reasons why the options are not strict. strict is the default from TypeScript 6. */
export function strictProblems(options, major) {
  const strict = options.strict ?? major >= 6;
  return [
    ...(strict ? [] : ["strict is off"]),
    ...FAMILY.filter((name) => options[name] === false).map((name) => `${name} is off`),
  ];
}

/** The file of a project reference, which can name a folder. */
export function referenceFile(config, path) {
  const target = resolve(dirname(config), path);
  return existsSync(target) && statSync(target).isDirectory() ? join(target, "tsconfig.json") : target;
}

function tsc(...args) {
  const run = spawnSync("npx", ["--no-install", "tsc", ...args], { encoding: "utf8" });
  if (run.status !== 0) {
    throw new Error(`tsc ${args.join(" ")} failed: ${run.stdout}${run.stderr}`);
  }
  return run.stdout;
}

function main(args) {
  const queue = args.flatMap((arg) => arg.split(/\s+/)).filter(Boolean);
  if (queue.length === 0) {
    throw new Error("no tsconfig was named");
  }
  const major = Number(/(\d+)\./.exec(tsc("--version"))?.[1]);
  const seen = new Set();
  while (queue.length > 0) {
    const config = queue.shift();
    if (seen.has(resolve(config))) continue;
    seen.add(resolve(config));
    const shown = JSON.parse(tsc("--showConfig", "-p", config));
    const problems = strictProblems(shown.compilerOptions ?? {}, major);
    if (problems.length > 0) {
      throw new Error(`${config}: ${problems.join(", ")}`);
    }
    console.log(`${config}: strict`);
    queue.push(...(shown.references ?? []).map((reference) => referenceFile(config, reference.path)));
  }
}

if (isMain(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::NODE-RUN-002: ${error.message}`);
    process.exitCode = 1;
  }
}
