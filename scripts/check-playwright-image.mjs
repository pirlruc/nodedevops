// The image has the browsers of one Playwright version, and @playwright/test of
// the caller drives them. The two must be equal (CI-018).
// Usage: check-playwright-image.mjs <image>   (run in the package directory, after npm ci)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

function installed(directory) {
  const load = createRequire(join(directory, "package.json"));
  try {
    return JSON.parse(readFileSync(load.resolve("@playwright/test/package.json"), "utf8")).version;
  } catch (error) {
    throw new Error(`@playwright/test is not installed in ${directory}: ${error.message}`, { cause: error });
  }
}

try {
  const [image = ""] = process.argv.slice(2);
  const tag = /:v(\d+\.\d+\.\d+)[^/:@]*(?:@|$)/.exec(image)?.[1];
  if (!tag) throw new Error(`playwright_image has no version tag such as :v1.2.3-noble: ${image}`);
  const version = installed(process.cwd());
  if (tag !== version) throw new Error(`playwright_image has ${tag}, and @playwright/test is ${version}`);
  console.log(`playwright ${version} in the image and in the lockfile`);
} catch (error) {
  console.error(`::error::${error.message}`);
  process.exitCode = 1;
}
