// `docker compose up --wait` gives a wrong answer for a one-shot service (NDO-BUG-03).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { judge, services, settle, wrong } from "../compose-settle.mjs";

const script = fileURLToPath(new URL("../compose-settle.mjs", import.meta.url));
const running = { Status: "running" };
const exited = (code) => ({ Status: "exited", ExitCode: code });
const health = (status) => ({ Status: "running", Health: { Status: status } });

test("one-shot services have no restart, or another service waits for their success", () => {
  const { oneShot, wanted } = services({
    services: {
      migrate: { restart: "no" },
      seed: { deploy: { restart_policy: { condition: "none" } }, restart: "always" },
      job: { restart: "always" },
      web: { depends_on: { job: { condition: "service_completed_successfully" } }, deploy: { replicas: 2 } },
      worker: { restart: "no", deploy: { restart_policy: { condition: "on-failure" } }, scale: 3 },
      db: { restart: "always" },
    },
  });
  assert.deepEqual([...oneShot].sort(), ["job", "migrate", "seed"]);
  assert.deepEqual(wanted, { migrate: 1, seed: 1, job: 1, web: 2, worker: 3, db: 1 });
});

test("a one-shot must end with 0, and every other service must run and be healthy", () => {
  assert.equal(judge(exited(0), true), "ok");
  assert.equal(judge(exited(1), true), "exited with 1");
  assert.equal(judge(exited(0), false), "exited with 0");
  assert.equal(judge(running, false), "ok");
  assert.equal(judge(running, true), "wait");
  assert.equal(judge(health("starting"), false), "wait");
  assert.equal(judge(health("unhealthy"), false), "is unhealthy");
  assert.equal(judge({ Status: "restarting" }, false), "wait");
});

test("a service with fewer containers than its replicas fails", () => {
  const found = [{ service: "web", why: "ok" }];
  assert.deepEqual(wrong({ web: 2, db: 1 }, found), ["db has no container", "web has 1 of 2 containers"]);
});

// docker compose config, ps, and inspect, with one list of states for each look.
function stack(config, looks) {
  let look = -1;
  return (...args) => {
    if (args.includes("config")) return JSON.stringify({ services: config });
    if (args.includes("ps")) {
      look = Math.min(look + 1, looks.length - 1);
      return Object.keys(looks[look]).join("\n");
    }
    const items = args.slice(1).map((name) => ({
      Config: { Labels: { "com.docker.compose.service": name } },
      State: looks[look][name],
    }));
    return JSON.stringify(items);
  };
}
const config = { migrate: { restart: "no" }, web: {} };
const options = { seconds: 1, pause: () => Promise.resolve() };

test("it waits for a one-shot that ends after the others are ready", async () => {
  const pass = stack(config, [
    { migrate: running, web: running },
    { migrate: exited(0), web: running },
  ]);
  assert.deepEqual(await settle([], { ...options, docker: pass }), []);
  const fail = stack(config, [
    { migrate: running, web: running },
    { migrate: exited(1), web: running },
  ]);
  assert.deepEqual(await settle([], { ...options, docker: fail }), ["migrate exited with 1"]);
});

test("at the time limit, a running one-shot is accepted and an unready service fails", async () => {
  const looks = [{ migrate: running, web: health("starting") }];
  const found = await settle([], { seconds: 0, docker: stack(config, looks) });
  assert.deepEqual(found, ["web is running and not ready after 0 s"]);
});

test("the command line fails and names the service", () => {
  const bin = mkdtempSync(join(tmpdir(), "settle-"));
  const state = JSON.stringify([{ Config: { Labels: { "com.docker.compose.service": "web" } }, State: exited(1) }]);
  writeFileSync(
    join(bin, "docker"),
    `#!/bin/sh\ncase "$*" in\n*config*) echo '{"services":{"web":{}}}' ;;\n*ps*) echo id ;;\n*) echo '${state}' ;;\nesac\n`,
  );
  chmodSync(join(bin, "docker"), 0o755);
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
  const result = spawnSync(process.execPath, [script, "1", "-f", "a.yaml"], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /::error::compose: web exited with 1/);
});
