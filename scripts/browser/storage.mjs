// A Playwright storage state for a persistent context, which takes none itself.

/** Adds the cookies and the localStorage of each origin. */
export async function applyStorageState(context, { cookies, origins }) {
  if (cookies?.length) await context.addCookies(cookies);
  if (!origins?.length) return;
  // Runs before the scripts of each page. A value that the app has set stays.
  await context.addInitScript((list) => {
    for (const { origin, localStorage: items } of list) {
      if (origin !== globalThis.location.origin) continue;
      for (const { name, value } of items ?? []) {
        if (globalThis.localStorage.getItem(name) === null) globalThis.localStorage.setItem(name, value);
      }
    }
  }, origins);
}
