import { createRequire } from "node:module";
import { join } from "node:path";

// Playwright comes from the lockfile of the caller, because its version must
// match the browsers in the image.
export const { chromium } = createRequire(join(process.cwd(), "package.json"))("@playwright/test");

export function words(text) {
  return (text ?? "").split(/\s+/).filter(Boolean);
}

export function baseUrl() {
  const url = new URL(process.env.BASE_URL);
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

/** Waits until the network is quiet. A page that polls never is, so stop after 10 seconds. */
export async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** Prints the problems, and fails when there is one. */
export function report(title, problems) {
  for (const problem of problems) console.error(`::error::${title}: ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log(`${title}: ok`);
}
