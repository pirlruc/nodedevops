// Compare a coverage report with the floors (NODE-TEST-002).
// Reads the Istanbul JSON summary, or an LCOV report when the path ends in
// .info. A result or a floor that is not a number fails (CI-035).
import { existsSync, readFileSync } from "node:fs";
import { isMain } from "./is-main.mjs";

/** Percentage of hits, or null when there is nothing to measure. */
function percent(hit, found) {
  // Integer division first: (57 / 100) * 10000 is 5699.999... in floating point.
  return found === 0 ? null : Math.floor((hit * 10000) / found) / 100;
}

/** Line and branch percentages of an LCOV report. */
export function fromLcov(text) {
  const lines = { hit: 0, found: 0 };
  const branches = { hit: 0, found: 0 };
  for (const row of text.split(/\r?\n/)) {
    const [kind, rest] = [row.slice(0, row.indexOf(":")), row.slice(row.indexOf(":") + 1)];
    if (kind === "DA") {
      lines.found += 1;
      lines.hit += Number(rest.split(",")[1]) > 0 ? 1 : 0;
    } else if (kind === "BRDA") {
      branches.found += 1;
      branches.hit += Number(rest.split(",")[3]) > 0 ? 1 : 0;
    }
  }
  if (lines.found === 0) {
    throw new Error("the LCOV report has no line data");
  }
  // Code without a branch is fully covered. Code without a line is no report.
  const linePercent = percent(lines.hit, lines.found);
  return { statements: linePercent, lines: linePercent, branches: percent(branches.hit, branches.found) ?? 100 };
}

/** Istanbul writes "Unknown" for a total of 0. Only branches may be absent. */
function branchPercent(branches) {
  return branches?.pct === "Unknown" && branches?.total === 0 ? 100 : branches?.pct;
}

/** Statement, line, and branch percentages of an Istanbul JSON summary. */
export function fromSummary(text) {
  const total = JSON.parse(text)?.total;
  return { statements: total?.statements?.pct, lines: total?.lines?.pct, branches: branchPercent(total?.branches) };
}

function isPercent(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

/** Read a floor from the environment. Number("") is 0, so test the text. */
export function floor(name, raw) {
  const value = /^\d+(\.\d+)?$/.test(raw ?? "") ? Number(raw) : Number.NaN;
  if (!isPercent(value)) {
    throw new Error(`the ${name} floor is not a percentage: "${raw ?? ""}"`);
  }
  return value;
}

/** Return the reasons why the report does not meet the floors. */
export function failures(report, floors) {
  return Object.entries(floors).flatMap(([name, min]) => {
    const value = report[name];
    if (!isPercent(value)) {
      return [`the report has no ${name} percentage (found ${JSON.stringify(value)})`];
    }
    return value < min ? [`${name} ${value} is below the floor ${min}`] : [];
  });
}

function main(path) {
  // statement_coverage is the line percentage (NODE-TEST-002). A summary has both.
  const statements = floor("statements", process.env.STATEMENTS);
  const floors = { statements, lines: statements, branches: floor("branches", process.env.BRANCHES) };
  if (!existsSync(path)) {
    throw new Error(`no coverage report at ${path}. The test command must write it`);
  }
  const text = readFileSync(path, "utf8");
  const report = path.endsWith(".info") ? fromLcov(text) : fromSummary(text);
  console.log(
    `statements ${report.statements}, lines ${report.lines} (floor ${floors.statements}), ` +
      `branches ${report.branches} (floor ${floors.branches})`,
  );
  const found = failures(report, floors);
  if (found.length > 0) {
    throw new Error(found.join("; "));
  }
}

if (isMain(import.meta.url)) {
  try {
    main(process.argv[2] ?? "coverage/coverage-summary.json");
  } catch (error) {
    console.error(`::error::NODE-TEST-002: ${error.message}`);
    process.exitCode = 1;
  }
}
