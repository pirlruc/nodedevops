// Run the WCAG 2.2 A and AA rules of axe-core on a list of pages, in the light
// and the dark theme (WEB-A11Y-001).
// Env: BASE_URL, AXE_PAGES (paths), STORAGE_STATE (optional Playwright file)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { addScripts, wrongPage } from "./page-checks.mjs";
import { baseUrl, chromium, report, settle, words } from "./shared.mjs";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const source = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const pages = words(process.env.AXE_PAGES);
if (pages.length === 0) report("axe", ["axe_pages is empty, so no page was checked"]);

const problems = [];
const browser = await chromium.launch();

async function audit(page, where) {
  for (const url of await addScripts(page.frames(), source)) console.log(`${where}: the frame ${url} went away`);
  const result = await page.evaluate(
    (tags) => globalThis.axe.run(document, { runOnly: { type: "tag", values: tags } }),
    TAGS,
  );
  if (result.passes.length === 0) problems.push(`${where}: no rule applied, the page is empty`);
  for (const { id, help, nodes } of result.violations) {
    for (const { target } of nodes) problems.push(`${where}: ${id} at ${target.join(" ")}: ${help}`);
  }
  // axe cannot decide these, for example a contrast over an image. A person has to look.
  for (const { id, nodes } of result.incomplete) console.log(`${where}: review ${id} on ${nodes.length} elements`);
  console.log(
    `${where}: ${result.passes.length} rules pass, ${result.violations.length} fail, ${result.incomplete.length} need a review`,
  );
}

async function check(context, path, theme) {
  const page = await context.newPage();
  const where = `${path} (${theme})`;
  const url = new URL(path, baseUrl());
  const response = await page.goto(url.href);
  await settle(page);
  const wrong = wrongPage(response, new URL(page.url()), url);
  if (wrong) problems.push(`${where}: ${wrong}`);
  else await audit(page, where);
  await page.close();
}

for (const colorScheme of ["light", "dark"]) {
  const storageState = process.env.STORAGE_STATE || undefined;
  const context = await browser.newContext({ colorScheme, reducedMotion: "reduce", storageState });
  for (const path of pages) await check(context, path, colorScheme);
  await context.close();
}
await browser.close();
report("axe", problems);
