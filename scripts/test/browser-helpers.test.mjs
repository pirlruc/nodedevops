// The parts of the browser checks that need no browser (NDO-BUG-04, NDO-BUG-05).
import assert from "node:assert/strict";
import { test } from "node:test";
import { addScripts, wrongPage } from "../browser/page-checks.mjs";
import { applyStorageState } from "../browser/storage.mjs";

function fakeContext() {
  const calls = { cookies: [], scripts: [] };
  return {
    calls,
    addCookies: async (cookies) => calls.cookies.push(cookies),
    addInitScript: async (script, value) => calls.scripts.push([script, value]),
  };
}
const origins = [{ origin: "http://a.test", localStorage: [{ name: "token", value: "t" }] }];

test("a storage state without cookies applies its localStorage", async () => {
  const context = fakeContext();
  await applyStorageState(context, { origins });
  assert.deepEqual(context.calls.cookies, []);
  const [[script, value]] = context.calls.scripts;
  assert.deepEqual(value, origins);
  const store = new Map([["kept", "old"]]);
  const page = (origin) => {
    globalThis.location = { origin };
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    script([...value, { origin: "http://a.test", localStorage: [{ name: "kept", value: "new" }] }]);
  };
  page("http://b.test");
  assert.equal(store.has("token"), false);
  page("http://a.test");
  // A value that the app changed stays.
  assert.deepEqual([store.get("token"), store.get("kept")], ["t", "old"]);
  delete globalThis.location;
  delete globalThis.localStorage;
});

test("cookies are added, and an empty state adds nothing", async () => {
  const context = fakeContext();
  await applyStorageState(context, { cookies: [{ name: "c" }], origins: [] });
  await applyStorageState(context, {});
  assert.deepEqual(context.calls.cookies, [[{ name: "c" }]]);
  assert.deepEqual(context.calls.scripts, []);
});

const at = (asked, ended, status = 200) =>
  wrongPage({ ok: () => status < 400, status: () => status }, new URL(ended), new URL(asked));

test("the page that loaded is the page to check", () => {
  assert.equal(at("http://a.test/app", "http://a.test/app/"), "");
  assert.equal(at("http://a.test/app/?x=1", "http://a.test/app?x=1#top"), "");
  assert.match(at("http://a.test/app", "http://a.test/app?error=1"), /the browser ended at \/app\?error=1/);
  assert.match(at("http://a.test/app", "http://a.test/login"), /asked for \/app, the browser ended at \/login/);
  assert.equal(at("http://a.test/x", "http://a.test/x", 404), "HTTP 404");
  assert.equal(wrongPage(null, new URL("http://a.test/"), new URL("http://a.test/")), "HTTP undefined");
});

test("a frame that detaches is skipped, and another fault is not", async () => {
  const frame = (name, detached, error) => ({
    url: () => name,
    isDetached: () => detached,
    evaluate: async () => {
      if (error) throw error;
    },
  });
  const gone = frame("ad", true, new Error("Frame was detached"));
  assert.deepEqual(await addScripts([frame("top", false), gone], "source"), ["ad"]);
  await assert.rejects(addScripts([frame("top", false, new Error("boom"))], "source"), /boom/);
});
