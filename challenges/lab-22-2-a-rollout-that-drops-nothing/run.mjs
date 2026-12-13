// Lab 22.2: a rollout that drops nothing. The experiment.
//
//   node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs
//
// 1. The context guard (kind-kc-c22 only).
// 2. Deletes the Deployment daftar-api (a clean history), applies service.yaml and deployment.yaml.
// 3. Three rollouts under load (8 workers, a request every 100 ms each, a new connection per request).
// 4. A bad release that never gets ready (VERSION=2.0.0, WARMUP_MS=600000). When the progress
//    deadline reports it, you undo it from a second terminal: kubectl --context kind-kc-c22 rollout undo deployment/daftar-api
// 5. Writes the l22.2 facts and results.md.
// While the load runs, only the Async kubectl helpers are used, so the load never pauses.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, httpGet, kubectl, kubectlAsync, kubectlJson, kubectlSpawn, median, serviceAddress, sleep, waitFor } from "../../toolkit/kube.js";
import { startLoad, summaryLine, versionsLine } from "../../toolkit/load.js";
import { writeFacts } from "../../toolkit/facts.js";

export const LAB = "22.2";
export const MODULE = 22;
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;
const POLL_MS = 500;
const RESTART_LIMIT = 2;
const DEADLINE_WANTED_S = 120;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** Every fact name this lab writes. */
export const FACT_NAMES = [
  "total_requests", "failed_requests", "failed_requests_trials", "refused_requests", "reset_requests",
  "timeout_requests", "http5xx_requests", "versions_seen_count", "rollout_s", "old_pod_stop_s",
  "restarts_count", "bad_total_requests", "bad_failed_requests", "deadline_exceeded_s",
  "bad_ready_pods_max", "undo_complete_s", "revision_final",
].map((n) => `${P}.${n}`);

/** The sum of the restart counts of a Pod's containers. */
export function podRestarts(pod) {
  return (pod.status?.containerStatuses ?? []).reduce((s, c) => s + (c.restartCount ?? 0), 0);
}

/** The value of an env variable in the first container of a Deployment or ReplicaSet template. */
export function templateEnv(obj, name) {
  const c = obj?.spec?.template?.spec?.containers?.[0];
  return (c?.env ?? []).find((e) => e.name === name)?.value;
}

/** The index of the median trial by failed count. */
export function medianTrialIndex(trials) {
  const order = trials.map((t, i) => [t.failed, i]).sort((a, b) => a[0] - b[0]);
  return order[Math.floor((order.length - 1) / 2)][1];
}

/** The facts of the three trials. */
export function trialFacts(trials) {
  const m = (k) => median(trials.map((t) => t[k]));
  const mid = trials[medianTrialIndex(trials)];
  return {
    [`${P}.total_requests`]: m("total"),
    [`${P}.failed_requests`]: m("failed"),
    [`${P}.failed_requests_trials`]: trials.map((t) => t.failed),
    [`${P}.refused_requests`]: m("refused"),
    [`${P}.reset_requests`]: m("reset"),
    [`${P}.timeout_requests`]: m("timeout"),
    [`${P}.http5xx_requests`]: m("http5xx"),
    [`${P}.versions_seen_count`]: Object.keys(mid.versions ?? {}).length,
    [`${P}.rollout_s`]: m("rolloutS"),
  };
}

const round1 = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

/**
 * Watches the Pods of app=daftar-api every 500 ms: restart counts, and when each Pod is first
 * seen with a deletionTimestamp and when it is gone. (The deletionTimestamp field itself holds
 * the deadline, request time plus grace period, so the poll time is the start of the stop.)
 */
function startPodWatch(exclude) {
  const pods = new Map();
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
          let s = pods.get(uid);
          if (!s) pods.set(uid, (s = { name: p.metadata.name, maxRestarts: 0, terminatingAt: null, goneAt: null }));
          s.maxRestarts = Math.max(s.maxRestarts, podRestarts(p));
          if (p.metadata.deletionTimestamp && s.terminatingAt === null) s.terminatingAt = now;
        }
        for (const [uid, s] of pods) if (!present.has(uid) && s.goneAt === null) s.goneAt = now;
      } catch {
        // a failed read counts as nothing seen
      }
      const wait = POLL_MS - (Date.now() - began);
      if (wait > 0 && !stopped) await sleep(wait);
    }
  })();
  return {
    tooOften: () => [...pods.values()].find((s) => s.maxRestarts > RESTART_LIMIT) ?? null,
    total: () => [...pods.values()].reduce((n, s) => n + s.maxRestarts, 0),
    terminatingNow: () => [...pods.values()].filter((s) => s.terminatingAt !== null && s.goneAt === null).length,
    stopTimes: () => [...pods.values()].filter((s) => s.terminatingAt !== null && s.goneAt !== null).map((s) => (s.goneAt - s.terminatingAt) / 1000),
    async stop() { stopped = true; await loop; },
  };
}

/** kubectl rollout status as a child that can be stopped, while the watch looks for restarts. */
async function rolloutWithWatch(watch, timeoutS = 180) {
  const started = Date.now();
  const child = kubectlSpawn(["rollout", "status", "deployment/daftar-api", `--timeout=${timeoutS}s`]);
  let result = null;
  const done = new Promise((resolve) => {
    child.on("error", () => resolve({ code: 127, ms: Date.now() - started }));
    child.on("close", (code) => resolve({ code: code ?? 1, ms: Date.now() - started }));
  });
  child.stdout.resume();
  child.stderr.resume();
  done.then((r) => { result = r; });
  for (;;) {
    await Promise.race([done, sleep(POLL_MS)]);
    if (result) return result;
    const bad = watch.tooOften();
    if (bad) {
      child.kill();
      await done;
      return { restarted: bad };
    }
  }
}

function writeResults(dir, lines, note) {
  const text = [
    "# Lab 22.2 results",
    "",
    `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`,
    "",
    "## node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs",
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

export async function main() {
  const dir = here;
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE, { quiet: true });
  say("context kind-kc-c22: ok");
  const facts = Object.fromEntries(FACT_NAMES.map((n) => [n, undefined]));
  writeFacts(facts); // a new run starts from nothing

  kubectl(["delete", "deployment", "daftar-api", "--ignore-not-found", "--wait=true"]);
  const exclude = new Set(kubectlJson(["get", "pods", "-l", "app=daftar-api"]).items.map((p) => p.metadata.uid));
  kubectl(["apply", "-f", path.join(dir, "service.yaml"), "-f", path.join(dir, "deployment.yaml")]);
  say("applied service.yaml and deployment.yaml");
  const deadline = kubectlJson(["get", "deployment", "daftar-api"]).spec?.progressDeadlineSeconds ?? 600;

  const watch = startPodWatch(exclude);
  let load = null;
  let code = 0;
  const stopForRestart = (bad) => {
    say(`a Pod restarted ${bad.maxRestarts} times: look at its liveness probe`);
    facts[`${P}.restarts_count`] = watch.total();
    code = 1;
  };

  try {
    const first = await rolloutWithWatch(watch, 180);
    if (first.restarted) return stopForRestart(first.restarted);
    if (first.code !== 0) {
      say("the first rollout did not finish in 180 s: run kubectl get pods and kubectl describe pod -l app=daftar-api");
      facts[`${P}.restarts_count`] = watch.total();
      code = 1;
      return;
    }

    const addr = await serviceAddress("daftar-api", { namespace: "default", kind: "service" });
    say(`load: ${addr.url}   target 80 requests a second`);
    const url = `${addr.url}/`;
    await waitFor(async () => (await httpGet(url, { timeoutMs: 2000 })).status === 200, 60000, { message: `GET ${url} did not answer 200 within 60 s` });

    // Three good rollouts under load.
    const trials = [];
    for (let n = 1; n <= 3; n += 1) {
      load = startLoad(url, { workers: 8, everyMs: 100, slowMs: 200, timeoutMs: 3000 });
      await sleep(3000);
      await kubectlAsync(["annotate", "deployment/daftar-api", `kubernetes.io/change-cause=1.0.${n} trial ${n}`, "--overwrite"]);
      await kubectlAsync(["set", "env", "deployment/daftar-api", `VERSION=1.0.${n}`]);
      const r = await rolloutWithWatch(watch, 180);
      if (!r.restarted) await sleep(3000);
      const counts = await load.stop();
      load = null;
      say(summaryLine(counts, `trial ${n}:`));
      if (r.restarted) {
        if (trials.length) facts[`${P}.failed_requests_trials`] = trials.map((t) => t.failed);
        return stopForRestart(r.restarted);
      }
      say(versionsLine(counts));
      const rolloutS = round1(r.ms / 1000);
      if (r.code !== 0) {
        say(`rollout did not finish in 180 s (exit ${r.code})`);
        facts[`${P}.restarts_count`] = watch.total();
        code = 1;
        return;
      }
      say(`rollout took ${rolloutS} s`);
      trials.push({ ...counts, rolloutS });
      await waitFor(() => watch.terminatingNow() === 0, 60000, { intervalMs: POLL_MS }).catch(() => say("note: an old Pod was still Terminating after 60 s"));
    }
    Object.assign(facts, trialFacts(trials));
    const stops = watch.stopTimes();
    facts[`${P}.old_pod_stop_s`] = round1(median(stops));
    say(`old Pods, Terminating to gone: ${facts[`${P}.old_pod_stop_s`] ?? "not seen"} s (median of ${stops.length} Pods)`);

    // The bad release.
    load = startLoad(url, { workers: 8, everyMs: 100, slowMs: 200, timeoutMs: 3000 });
    await kubectlAsync(["annotate", "deployment/daftar-api", "kubernetes.io/change-cause=2.0.0 never ready", "--overwrite"]);
    await kubectlAsync(["set", "env", "deployment/daftar-api", "VERSION=2.0.0", "WARMUP_MS=600000"]);
    const badAt = Date.now();
    say("bad release: VERSION=2.0.0, never ready");
    if (deadline > DEADLINE_WANTED_S) say(`your progress deadline is ${deadline} s; this lab wants ${DEADLINE_WANTED_S} or less`);

    let readyMax = 0;
    let reportedS = null;
    let undoAt = null;
    let completeAt = null;
    const reportBy = badAt + 11 * 60 * 1000;
    for (;;) {
      const now = Date.now();
      const d = JSON.parse(await kubectlAsync(["get", "deployment", "daftar-api", "-o", "json"]));
      const rsList = JSON.parse(await kubectlAsync(["get", "replicasets", "-l", "app=daftar-api", "-o", "json"])).items;
      for (const rs of rsList) if (templateEnv(rs, "VERSION") === "2.0.0") readyMax = Math.max(readyMax, rs.status?.readyReplicas ?? 0);
      const bad = templateEnv(d, "VERSION") === "2.0.0";
      if (reportedS === null && bad) {
        const cond = (d.status?.conditions ?? []).find((c) => c.type === "Progressing");
        if (cond?.status === "False" && cond.reason === "ProgressDeadlineExceeded") {
          reportedS = round1((now - badAt) / 1000);
          say("error: deployment 'daftar-api' exceeded its progress deadline");
          say("the release is stuck and reported. Undo it from a second terminal:");
          say("  kubectl --context kind-kc-c22 rollout undo deployment/daftar-api");
        }
      }
      if (!bad && undoAt === null) {
        undoAt = now;
        if (reportedS === null) say("the bad release was undone before the progress deadline reported it");
      }
      if (undoAt !== null) {
        const st = d.status ?? {};
        const others = rsList.filter((rs) => rs.metadata.name !== currentRs(d, rsList)?.metadata.name && ((rs.spec?.replicas ?? 0) > 0 || (rs.status?.replicas ?? 0) > 0));
        if (st.updatedReplicas === 4 && st.availableReplicas === 4 && (st.replicas ?? 4) === 4 && others.length === 0) {
          completeAt = now;
          break;
        }
        if (now - undoAt > 5 * 60 * 1000) {
          say("the undo did not complete within 5 minutes: 4 updated and available Pods and no other ReplicaSet with Pods");
          code = 1;
          break;
        }
      } else if (reportedS === null && now > reportBy) {
        say("the progress deadline did not report the bad release within 11 minutes: set progressDeadlineSeconds");
        code = 1;
        break;
      } else if (reportedS !== null && now - badAt - reportedS * 1000 > 5 * 60 * 1000) {
        say("no undo within 5 minutes of the report: run kubectl --context kind-kc-c22 rollout undo deployment/daftar-api in a second terminal");
        code = 1;
        break;
      }
      await sleep(POLL_MS);
    }
    if (code === 0) await sleep(3000);
    const badCounts = await load.stop();
    load = null;
    say(summaryLine(badCounts, "bad release:"));
    facts[`${P}.bad_total_requests`] = badCounts.total;
    facts[`${P}.bad_failed_requests`] = badCounts.failed;
    facts[`${P}.deadline_exceeded_s`] = reportedS ?? undefined;
    facts[`${P}.bad_ready_pods_max`] = readyMax;
    facts[`${P}.undo_complete_s`] = completeAt ? round1((completeAt - undoAt) / 1000) : undefined;
    if (completeAt) say(`undo complete in ${facts[`${P}.undo_complete_s`]} s`);
    facts[`${P}.restarts_count`] = watch.total();
    say(`restarts during the run: ${facts[`${P}.restarts_count`]}`);
    const rev = kubectlJson(["get", "deployment", "daftar-api"]).metadata?.annotations?.["deployment.kubernetes.io/revision"];
    facts[`${P}.revision_final`] = rev === undefined ? undefined : Number(rev);
    say("");
    say("kubectl rollout history deployment/daftar-api");
    for (const l of kubectl(["rollout", "history", "deployment/daftar-api"]).split("\n")) say(l);
  } finally {
    if (load) await load.stop();
    await watch.stop();
    writeFacts(facts);
    writeResults(dir, lines, code === 0 ? "Facts written: run `node toolkit/facts.js l22.2` to see them." : "The run stopped early. Fix the file and run again.");
    process.exitCode = code;
  }
}

/** The ReplicaSet of the Deployment's current revision. */
function currentRs(d, rsList) {
  const rev = d.metadata?.annotations?.["deployment.kubernetes.io/revision"];
  return rsList.find((rs) => rs.metadata?.annotations?.["deployment.kubernetes.io/revision"] === rev) ?? null;
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
