// NODE-RUN-002: every named tsconfig compiles with strict.
// Usage: check-strict-tsc.mjs <tsconfig>...   (run in the package directory)
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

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

function tsc(...args) {
  const run = spawnSync("npx", ["--no-install", "tsc", ...args], { encoding: "utf8" });
  if (run.status !== 0) {
    throw new Error(`tsc ${args.join(" ")} failed: ${run.stdout}${run.stderr}`);
  }
  return run.stdout;
}

function main(configs) {
  if (configs.length === 0) {
    throw new Error("no tsconfig was named");
  }
  const major = Number(/(\d+)\./.exec(tsc("--version"))?.[1]);
  for (const config of configs) {
    const shown = JSON.parse(tsc("--showConfig", "-p", config));
    const problems = strictProblems(shown.compilerOptions ?? {}, major);
    if (problems.length > 0) {
      throw new Error(`${config}: ${problems.join(", ")}`);
    }
    console.log(`${config}: strict`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::NODE-RUN-002: ${error.message}`);
    process.exitCode = 1;
  }
}
