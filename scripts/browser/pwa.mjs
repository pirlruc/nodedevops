// Check an installable web app in a real browser.
// Usage: pwa.mjs before|after <profile directory>
//   before  manifest, offline start, and caches
//   after   a second run in the same profile, after the caller deployed a new build
// Env: BASE_URL, PWA_API_PATHS (path prefixes, or "none")
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { baseUrl, chromium, report, settle, words } from "./shared.mjs";
import { applyStorageState } from "./storage.mjs";

const [phase, profile] = process.argv.slice(2);
const base = baseUrl();
const state = join(profile, "server-scripts.json");
const problems = [];
const hash = (text) => createHash("sha256").update(text).digest("hex");

/** Path and hash of each script that the server names in its HTML now. */
async function serverScripts() {
  const html = await (await fetch(base, { cache: "no-store" })).text();
  const urls = [...html.matchAll(/<script[^>]*\ssrc=["']?([^"'\s>]+)/g)].map((match) => new URL(match[1], base));
  const entries = urls.map(async (url) => [url.href, hash(await (await fetch(url, { cache: "no-store" })).text())]);
  return Object.fromEntries(await Promise.all(entries));
}

/** The same for the page in the browser, through its service worker. */
async function pageScripts(page) {
  const texts = await page.evaluate(() =>
    Promise.all(
      [...document.scripts].filter((s) => s.src).map(async (s) => [s.src, await (await fetch(s.src)).text()]),
    ),
  );
  return Object.fromEntries(texts.map(([url, text]) => [url, hash(text)]));
}

/** The manifest that the page names, with its address, or a problem. */
async function loadManifest(page) {
  const link = page.locator('link[rel~="manifest"]').first();
  const href = await link.getAttribute("href", { timeout: 1000 }).catch(() => null);
  if (!href) return { problem: "the page has no manifest" };
  const url = new URL(href, base);
  const response = await page.request.get(url.href);
  const data = await response.json().catch(() => null);
  if (!response.ok() || !data) return { problem: `the manifest does not load: HTTP ${response.status()}` };
  return { url, data };
}

async function checkIcon(page, src, url) {
  const icon = await page.request.get(new URL(src, url).href);
  const type = icon.headers()["content-type"] ?? "";
  if (!icon.ok() || !type.startsWith("image/")) {
    problems.push(`the icon ${src} does not load: HTTP ${icon.status()} ${type}`);
  }
}

async function manifest(page) {
  const { problem, url, data } = await loadManifest(page);
  if (problem) return problems.push(problem);
  const missing = { name: data.name, start_url: data.start_url, icon: data.icons?.length };
  for (const [field, value] of Object.entries(missing)) if (!value) problems.push(`the manifest has no ${field}`);
  for (const { src } of data.icons ?? []) await checkIcon(page, src, url);
  return data.start_url && new URL(data.start_url, url);
}

async function worker(page) {
  const ready = page.evaluate(() => navigator.serviceWorker?.ready.then(() => true) ?? false);
  const late = new Promise((resolve) => setTimeout(resolve, 15_000, false));
  return Promise.race([ready, late]);
}

async function offline(context, start) {
  await context.setOffline(true);
  const page = await context.newPage();
  const failed = [];
  page.on("requestfailed", (request) => {
    const code = ["script", "stylesheet"].includes(request.resourceType());
    if (code && new URL(request.url()).origin === base.origin) failed.push(request.url());
  });
  const response = await page.goto(start.href).catch(() => null);
  await settle(page);
  if (!response?.fromServiceWorker())
    problems.push(`without a connection, ${start.pathname} does not come from the service worker`);
  else if (!(await page.locator("body").innerText()).trim()) problems.push("without a connection, the page is empty");
  for (const url of failed) problems.push(`without a connection, ${url} does not load`);
  await page.close();
  await context.setOffline(false);
}

async function caches(page) {
  const prefixes = words(process.env.PWA_API_PATHS);
  if (prefixes.length === 0) return problems.push('pwa_api_paths is empty. Use "none" for an app without an API');
  if (prefixes.join() === "none") return;
  const urls = await page.evaluate(async () => {
    const names = await globalThis.caches.keys();
    const lists = names.map(async (name) =>
      (await (await globalThis.caches.open(name)).keys()).map((r) => [name, r.url]),
    );
    return (await Promise.all(lists)).flat();
  });
  for (const [name, url] of urls) {
    const { pathname } = new URL(url);
    if (prefixes.some((prefix) => pathname.startsWith(prefix)))
      problems.push(`the cache ${name} holds the API answer ${pathname}`);
  }
}

async function before(context) {
  const page = await context.newPage();
  await page.goto(base.href);
  const start = (await manifest(page)) || base;
  if (!(await worker(page))) return problems.push("no service worker is active after 15 seconds");
  // The second visit goes through the service worker, which may fill a cache.
  await page.reload();
  await settle(page);
  await caches(page);
  await page.close();
  await offline(context, start);
  const scripts = await serverScripts();
  if (Object.keys(scripts).length === 0) problems.push("the page names no script file, so an update cannot be seen");
  writeFileSync(state, JSON.stringify(scripts));
}

async function after(context) {
  const now = await serverScripts();
  if (JSON.stringify(now) === readFileSync(state, "utf8"))
    return problems.push("pwa_update_command did not change a script of the page");
  // A waiting service worker takes over when the last page closes, so visit more than once.
  for (let visit = 1; visit <= 4; visit += 1) {
    const page = await context.newPage();
    await page.goto(base.href);
    await settle(page);
    const have = await pageScripts(page);
    const fresh = Object.entries(now).every(([url, sum]) => have[url] === sum);
    const pending = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update().catch(() => {});
      return Boolean(registration?.waiting || registration?.installing);
    });
    console.log(
      `visit ${visit}: ${fresh ? "new" : "old"} code, ${pending ? "a new service worker waits" : "no waiting service worker"}`,
    );
    await page.waitForTimeout(1000);
    await page.close();
    if (fresh && !pending) return undefined;
  }
  return problems.push("after four visits, the page still has the old code or the old service worker");
}

mkdirSync(profile, { recursive: true });
const context = await chromium.launchPersistentContext(profile);
if (process.env.STORAGE_STATE)
  await applyStorageState(context, JSON.parse(readFileSync(process.env.STORAGE_STATE, "utf8")));
await (phase === "after" ? after : before)(context);
await context.close();
report(`pwa ${phase}`, problems);
