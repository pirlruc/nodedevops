// Decide whether a Compose project came up, after `docker compose up`.
// Usage: compose-settle.mjs SECONDS [docker compose options]
//
// `up --wait` alone gives a wrong answer for a one-shot service. It fails when
// the service ends with 0 before the others are ready, and it passes when the
// service fails after the others are ready. Port of compose_settle.py of
// pirlruc/containerdevops.
//
// A one-shot service has restart "no" or a deploy.restart_policy with the
// condition "none", which wins over restart, or another service waits for it
// with service_completed_successfully. It must end with 0. Every other service
// must run, and be healthy when it has a health check. Each service needs the
// configured number of containers. A one-shot that still runs at the time limit
// is accepted and named.
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { isMain } from "./is-main.mjs";

const LABEL = "com.docker.compose.service";

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" });

function neverRestarts(item) {
  const mode = item.deploy?.restart_policy?.condition || item.restart;
  return mode === "no" || mode === "none";
}

const replicas = (item) => Number(item.scale ?? item.deploy?.replicas ?? 1);

/** The number of containers that each service needs, and the one-shot services. */
export function services(config) {
  const items = Object.entries(config.services ?? {});
  const wanted = Object.fromEntries(items.map(([name, item]) => [name, replicas(item)]));
  const oneShot = new Set(items.filter(([, item]) => neverRestarts(item)).map(([name]) => name));
  for (const [, item] of items) {
    for (const [name, need] of Object.entries(item.depends_on ?? {})) {
      if (need.condition === "service_completed_successfully") oneShot.add(name);
    }
  }
  return { wanted, oneShot };
}

function judgeExit(code, oneShot) {
  return oneShot && code === 0 ? "ok" : `exited with ${code}`;
}

function judgeRunning(state, oneShot) {
  const health = state.Health?.Status ?? "healthy";
  if (health === "unhealthy") return "is unhealthy";
  return oneShot || health === "starting" ? "wait" : "ok";
}

/** "ok", "wait", or the reason why a container is not in order. */
export function judge(state, oneShot) {
  if (state.Status === "exited") return judgeExit(state.ExitCode ?? 1, oneShot);
  return state.Status === "running" ? judgeRunning(state, oneShot) : "wait";
}

/** The service, the judgement, and the status of each container. */
function look(run, options, oneShot) {
  const ids = run("compose", ...options, "ps", "--all", "--quiet")
    .split(/\s+/)
    .filter(Boolean);
  const items = ids.length > 0 ? JSON.parse(run("inspect", ...ids)) : [];
  return items.map((item) => {
    const service = item.Config.Labels[LABEL] ?? "";
    return { service, why: judge(item.State, oneShot.has(service)), status: item.State.Status };
  });
}

function short(name, have, want) {
  return have ? `${name} has ${have} of ${want} containers` : `${name} has no container`;
}

/** The services with too few containers, and the containers in a wrong state. */
export function wrong(wanted, found) {
  const problems = [];
  for (const [name, want] of Object.entries(wanted).sort()) {
    const have = found.filter(({ service }) => service === name).length;
    if (have < want) problems.push(short(name, have, want));
  }
  const states = found.filter(({ why }) => why !== "ok" && why !== "wait");
  return [...problems, ...states.map(({ service, why }) => `${service} ${why}`)];
}

/** The services that are not ready at the time limit. */
function late(waiting, oneShot, seconds) {
  return waiting.flatMap(({ service, status }) => {
    if (oneShot.has(service) && status === "running") {
      console.log(`note: one-shot service ${service} still runs after ${seconds} s`);
      return [];
    }
    return [`${service} is ${status} and not ready after ${seconds} s`];
  });
}

/** Wait until every service is in order, one is not, or the time is over. */
export async function settle(options, { seconds, docker: run = docker, pause = () => sleep(1000) }) {
  const { wanted, oneShot } = services(JSON.parse(run("compose", ...options, "config", "--format", "json")));
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    const found = look(run, options, oneShot);
    const problems = wrong(wanted, found);
    const waiting = found.filter(({ why }) => why === "wait");
    if (problems.length > 0 || waiting.length === 0) return problems;
    if (Date.now() >= deadline) return late(waiting, oneShot, seconds);
    await pause();
  }
}

if (isMain(import.meta.url)) {
  const [seconds, ...options] = process.argv.slice(2);
  const problems = await settle(options, { seconds: Number(seconds) });
  for (const problem of problems) console.error(`::error::compose: ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log("every service is in order");
}
