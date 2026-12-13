// trials.mjs: the measured run that parts 1, 2 and 3 of challenge 5 share.
// Each part's run.mjs calls guard(5) first and then runTrials({ part, dir }).
// Importing this file runs nothing.
//
// What a run does (challenge spec c5.md, "How every run.mjs measures"):
//   1. deletes the Deployment daftar-api (a clean history), applies service.yaml and deployment.yaml
//   2. waits for the rollout, finds the load balancer address, waits for GET / to answer 200
//   3. three trials: start the load, after 3 s `kubectl set env deployment/daftar-api VERSION=1.0.N`,
//      time `kubectl rollout status`, 3 s more load, stop, print the summary line
//   4. watches the Pods every 500 ms: restart counts, and when each old Pod starts Terminating and is gone
//   5. writes the medians to facts.json and rewrites results.md
// While the load runs, only the Async kubectl helpers are used, so the load never pauses.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { kubectl, kubectlJson, kubectlAsync, kubectlSpawn, serviceAddress, httpGet, waitFor, sleep, median } from "../../toolkit/kube.js";
import { startLoad, summaryLine, versionsLine } from "../../toolkit/load.js";
import { writeFacts } from "../../toolkit/facts.js";

const RESTART_LIMIT = 2;
const POLL_MS = 500;

/** A printer that also keeps the lines for results.md. */
export function makeSay() {
  const lines = [];
  const say = (line = "") => {
    console.log(line);
    lines.push(line);
  };
  return { say, lines };
}

/** The sum of the restart counts of a Pod's containers. */
export function podRestarts(pod) {
  return (pod.status?.containerStatuses ?? []).reduce((s, c) => s + (c.restartCount ?? 0), 0);
}

/**
 * Watches the Pods of app=daftar-api every 500 ms (async, safe while the load runs).
 * state.pods: uid -> { name, maxRestarts, terminatingAt, goneAt } with times in ms.
 * Pods whose uid is in `exclude` (left over from before this run) are ignored.
 */
export function startPodWatch(exclude = new Set()) {
  const state = { pods: new Map(), lastError: null, polls: 0 };
  let stopped = false;
  const loop = (async () => {
    while (!stopped) {
      const began = Date.now();
      try {
        const list = JSON.parse(await kubectlAsync(["get", "pods", "-l", "app=daftar-api", "-o", "json"]));
        const now = Date.now();
        const present = new Set();
        for (const p of list.items ?? []) {
          const uid = p.metadata?.uid;
          if (!uid || exclude.has(uid)) continue;
          present.add(uid);
          let s = state.pods.get(uid);
          if (!s) {
            s = { name: p.metadata.name, maxRestarts: 0, terminatingAt: null, goneAt: null };
            state.pods.set(uid, s);
          }
          s.maxRestarts = Math.max(s.maxRestarts, podRestarts(p));
          if (p.metadata.deletionTimestamp && s.terminatingAt === null) s.terminatingAt = now;
        }
        for (const [uid, s] of state.pods) if (!present.has(uid) && s.goneAt === null) s.goneAt = now;
        state.polls += 1;
      } catch (err) {
        state.lastError = err;
      }
      const wait = POLL_MS - (Date.now() - began);
      if (wait > 0 && !stopped) await sleep(wait);
    }
  })();
  return {
    state,
    /** The Pod with the most restarts above the limit, or null. */
    restartedTooOften() {
      let worst = null;
      for (const s of state.pods.values()) if (s.maxRestarts > RESTART_LIMIT && (!worst || s.maxRestarts > worst.maxRestarts)) worst = s;
      return worst;
    },
    totalRestarts() {
      let n = 0;
      for (const s of state.pods.values()) n += s.maxRestarts;
      return n;
    },
    terminatingNow() {
      return [...state.pods.values()].filter((s) => s.terminatingAt !== null && s.goneAt === null).length;
    },
    async stop() {
      stopped = true;
      await loop;
    },
  };
}

/** Runs `kubectl rollout status` as a child process that can be stopped. Resolves to { code, out, ms }. */
export function rolloutStatus(timeoutS = 180) {
  const started = Date.now();
  const child = kubectlSpawn(["rollout", "status", "deployment/daftar-api", `--timeout=${timeoutS}s`]);
  let out = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (d) => { out += d; });
  child.stderr.on("data", (d) => { out += d; });
  const done = new Promise((resolve) => {
    child.on("error", (err) => resolve({ code: 127, out: `${out}${err.message}`, ms: Date.now() - started }));
    child.on("close", (code) => resolve({ code: code ?? 1, out, ms: Date.now() - started }));
  });
  return { child, done };
}

/**
 * Waits for a rollout while the watch looks for restarts. Resolves to the rollout result,
 * or { restarted: <pod state> } when a Pod restarted more than twice (the rollout is stopped).
 */
export async function rolloutWithWatch(watch, timeoutS = 180) {
  const r = rolloutStatus(timeoutS);
  let result = null;
  r.done.then((x) => { result = x; });
  for (;;) {
    await Promise.race([r.done, sleep(POLL_MS)]);
    if (result) return result;
    const bad = watch.restartedTooOften();
    if (bad) {
      r.child.kill();
      await r.done;
      return { restarted: bad };
    }
  }
}

/** The index of the median trial by failed count (the middle one after sorting). */
export function medianTrialIndex(trials) {
  const order = trials.map((t, i) => [t.failed, i]).sort((a, b) => a[0] - b[0]);
  return order[Math.floor((order.length - 1) / 2)][1];
}

/** The facts of a part from its trials. */
export function trialFacts(part, trials, restarts) {
  const p = `c5.p${part}`;
  const m = (k) => median(trials.map((t) => t[k]));
  const mid = trials[medianTrialIndex(trials)];
  return {
    [`${p}.total_requests`]: m("total"),
    [`${p}.failed_requests`]: m("failed"),
    [`${p}.failed_requests_trials`]: trials.map((t) => t.failed),
    [`${p}.refused_requests`]: m("refused"),
    [`${p}.reset_requests`]: m("reset"),
    [`${p}.timeout_requests`]: m("timeout"),
    [`${p}.http5xx_requests`]: m("http5xx"),
    [`${p}.versions_seen_count`]: Object.keys(mid.versions ?? {}).length,
    [`${p}.rollout_s`]: m("rolloutS"),
    [`${p}.restarts_count`]: restarts,
  };
}

/** Every fact name this part writes, set to undefined, so a new run starts from nothing. */
function clearFacts(part) {
  const names = ["total_requests", "failed_requests", "failed_requests_trials", "refused_requests", "reset_requests", "timeout_requests", "http5xx_requests", "versions_seen_count", "rollout_s", "restarts_count", "prediction_failed_requests", "old_pod_stop_s"];
  return Object.fromEntries(names.map((n) => [`c5.p${part}.${n}`, undefined]));
}

/** Reads prediction.json of part 1 and checks it is committed (read-only git commands). */
export function readPrediction(dir) {
  const file = path.join(dir, "prediction.json");
  let guess;
  try {
    guess = JSON.parse(fs.readFileSync(file, "utf8")).failed_requests_guess;
  } catch (err) {
    throw new Error(`cannot read prediction.json: ${err.message}`);
  }
  if (!Number.isInteger(guess) || guess < 0) throw new Error("write your guess in prediction.json (a whole number, 0 or more) and commit it before the run");
  const log = spawnSync("git", ["log", "-1", "--format=%h", "--", "prediction.json"], { cwd: dir, encoding: "utf8" });
  if (log.error || log.status !== 0) {
    console.log("note: git could not check that prediction.json is committed; commit it before you look at the numbers");
    return guess;
  }
  const status = spawnSync("git", ["status", "--porcelain", "--", "prediction.json"], { cwd: dir, encoding: "utf8" });
  if (!log.stdout.trim() || status.stdout.trim()) {
    throw new Error("commit your guess first: git add challenges/challenge-5-rollouts/part-1-naive-rollout/prediction.json && git commit -m \"Challenge 5 part 1: my guess\"");
  }
  return guess;
}

/** Rewrites results.md in the part folder. */
export function writeResults(dir, title, command, lines, note) {
  const text = [
    `# Results: ${title}`,
    "",
    `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`,
    "",
    `## ${command}`,
    "",
    "```text",
    ...lines,
    "```",
    "",
    note,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(dir, "results.md"), text);
}

/** Deletes the Deployment, applies the part's two files and returns the uids of Pods left from before. */
export function freshApply(dir) {
  kubectl(["delete", "deployment", "daftar-api", "--ignore-not-found", "--wait=true"]);
  const left = kubectlJson(["get", "pods", "-l", "app=daftar-api"]).items.map((p) => p.metadata.uid);
  kubectl(["apply", "-f", path.join(dir, "service.yaml"), "-f", path.join(dir, "deployment.yaml")]);
  return new Set(left);
}

/** The load balancer address and the URL the load uses, once GET / answers 200. */
export async function loadAddress(say) {
  const addr = await serviceAddress("daftar-api", { namespace: "default" });
  say(`load: ${addr.url}   target 80 requests a second`);
  const url = `${addr.url}/`;
  await waitFor(async () => (await httpGet(url, { timeoutMs: 2000 })).status === 200, 60000, { message: `GET ${url} did not answer 200 within 60 s` });
  return url;
}

function restartStop(say, bad) {
  say(`a new Pod restarted ${bad.maxRestarts} times: look at its liveness probe`);
}

/**
 * The run of part 1, 2 or 3. `dir` is the part folder (a path or a file: URL).
 * Call guard(5) before this.
 */
export async function runTrials({ part, dir }) {
  dir = dir instanceof URL ? fileURLToPath(dir) : dir;
  const folder = path.basename(dir);
  const command = `node challenges/challenge-5-rollouts/${folder}/run.mjs`;
  const { say, lines } = makeSay();
  const extra = {};

  if (part === 1) extra["c5.p1.prediction_failed_requests"] = readPrediction(dir);
  writeFacts(clearFacts(part));

  const exclude = freshApply(dir);
  say(`applied service.yaml and deployment.yaml from ${folder}`);
  const watch = startPodWatch(exclude);
  const finish = async (code, facts) => {
    await watch.stop();
    writeFacts({ ...facts, ...extra });
    writeResults(dir, `challenge 5 part ${part}`, command, lines, code === 0
      ? "Facts written: run `node toolkit/facts.js c5.p" + part + "` to see them."
      : "The run stopped early. Fix the file and run again.");
    process.exitCode = code;
  };

  let load = null;
  try {
    return await measure();
  } finally {
    if (load) await load.stop();
    await watch.stop();
  }

  async function measure() {
    const first = await rolloutWithWatch(watch, 180);
    if (first.restarted) {
      restartStop(say, first.restarted);
      return finish(1, { [`c5.p${part}.restarts_count`]: watch.totalRestarts() });
    }
    if (first.code !== 0) {
      say(`the first rollout did not finish in 180 s: run kubectl get pods and kubectl describe pod -l app=daftar-api`);
      return finish(1, { [`c5.p${part}.restarts_count`]: watch.totalRestarts() });
    }

    const url = await loadAddress(say);
    const trials = [];
    for (let n = 1; n <= 3; n += 1) {
      load = startLoad(url, { workers: 8, everyMs: 100, slowMs: 200, timeoutMs: 3000 });
      await sleep(3000);
      await kubectlAsync(["set", "env", "deployment/daftar-api", `VERSION=1.0.${n}`]);
      const r = await rolloutWithWatch(watch, 180);
      if (r.restarted) {
        const counts = await load.stop();
        load = null;
        say(summaryLine(counts, `trial ${n}:`));
        restartStop(say, r.restarted);
        const done = trials.length ? { [`c5.p${part}.failed_requests_trials`]: trials.map((t) => t.failed) } : {};
        return finish(1, { ...done, [`c5.p${part}.restarts_count`]: watch.totalRestarts() });
      }
      await sleep(3000);
      const counts = await load.stop();
      load = null;
      const rolloutS = Math.round(r.ms / 100) / 10;
      say(summaryLine(counts, `trial ${n}:`));
      say(versionsLine(counts));
      say(r.code === 0 ? `rollout took ${rolloutS} s` : `rollout did not finish in 180 s (exit ${r.code})`);
      if (r.code !== 0) return finish(1, { [`c5.p${part}.restarts_count`]: watch.totalRestarts() });
      trials.push({ ...counts, rolloutS });
      // Let every old Pod finish before the next trial, so trials do not overlap.
      await waitFor(() => watch.terminatingNow() === 0, 60000, { intervalMs: POLL_MS }).catch(() => say("note: an old Pod was still Terminating after 60 s"));
    }

    const restarts = watch.totalRestarts();
    say(`restarts during the run: ${restarts}`);
    const facts = trialFacts(part, trials, restarts);
    if (part === 3) {
      const stops = [...watch.state.pods.values()].filter((s) => s.terminatingAt !== null && s.goneAt !== null).map((s) => (s.goneAt - s.terminatingAt) / 1000);
      const m = median(stops);
      facts["c5.p3.old_pod_stop_s"] = m === null ? null : Math.round(m * 10) / 10;
      say(`old Pods, Terminating to gone: ${m === null ? "not seen" : `${facts["c5.p3.old_pod_stop_s"]} s each`} (median of ${stops.length} Pods)`);
    }
    say(`median of 3 trials: failed ${facts[`c5.p${part}.failed_requests`]}, rollout ${facts[`c5.p${part}.rollout_s`]} s`);
    say(`facts written: c5.p${part}`);
    return finish(0, facts);
  }
}
