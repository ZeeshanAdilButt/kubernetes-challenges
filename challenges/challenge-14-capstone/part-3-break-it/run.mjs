// Capstone part 3: three failure drills under load (terminal A).
//
//   node challenges/challenge-14-capstone/part-3-break-it/run.mjs node      a worker stops (you run docker stop)
//   node challenges/challenge-14-capstone/part-3-break-it/run.mjs release   a bad release (you run helm upgrade, then helm rollback)
//   node challenges/challenge-14-capstone/part-3-break-it/run.mjs drain     a drain for maintenance (you run kubectl drain)
//
// Every mode checks the release and the workloads, reads c14.p1.postgres_node, starts the load
// through kapra-gateway (about 20 requests a second) and keeps the second of every failure. The
// script never stops or drains a node itself: it names the worker that does NOT hold postgres-0
// and you run the command in terminal B. It refuses the control plane and the Postgres node.

import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dockerRunAsync, guard, helmRun, httpGet, kubectlAsync, kubectlJson, serviceAddress, sleep, waitFor } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { startLoad, summaryLine } from "../../../toolkit/load.js";

const context = guard(14);

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = "kapra";
const CLUSTER = "kc-c14";
const mode = process.argv[2];
if (!["node", "release", "drain"].includes(mode)) {
  console.error("usage: node challenges/challenge-14-capstone/part-3-break-it/run.mjs node|release|drain");
  process.exit(1);
}
const P = `c14.p3.${mode}`;
const facts = {};
const lines = ["context guard: ok (kind-kc-c14)"];
const say = (l) => { console.log(l); lines.push(l); };
const yes = (b) => (b ? "yes" : "no");
const round = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

/** helm without blocking the load: execFile with the guarded context pinned. */
function helmAsync(args) {
  return new Promise((resolve) => {
    execFile(process.env.KC_HELM || "helm", ["--kube-context", context, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === "number" ? err.code : 1) : 0, stdout: stdout ?? "", stderr: stderr ?? "" });
    });
  });
}
const getJson = async (args) => JSON.parse(await kubectlAsync([...args, "-o", "json"]));
const envOf = (d, name) => (d.spec.template.spec.containers[0].env ?? []).find((e) => e.name === name)?.value;
const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
const nodeReady = (n) => (n.status?.conditions ?? []).find((c) => c.type === "Ready")?.status === "True";

// ---------------------------------------------------------------------------
// The checks every drill starts with (no load is running yet, so sync calls are fine)

const status = helmRun(["status", "kapra", "-n", NS, "-o", "json"]);
if (status.code !== 0 || JSON.parse(status.stdout).info?.status !== "deployed") {
  console.error("the release kapra is not deployed: finish part 2 first, or roll back to the last good revision");
  process.exit(1);
}
const want = (name) => kubectlJson(["get", "deployment", name, "-n", NS]).spec.replicas ?? 1;
for (const [kind, name] of [["deployment", "daftar-web"], ["deployment", "daftar-api"], ["statefulset", "postgres"]]) {
  const o = kubectlJson(["get", kind, name, "-n", NS]);
  if ((o.status?.readyReplicas ?? 0) < (o.spec?.replicas ?? 1)) {
    console.error(`${kind} ${name} has ${o.status?.readyReplicas ?? 0} of ${o.spec?.replicas ?? 1} ready: wait until every workload is ready, then start the drill`);
    process.exit(1);
  }
}
const earlier = readFacts();
const livePg = kubectlJson(["get", "pod", "postgres-0", "-n", NS]).spec.nodeName;
let pgNode = earlier["c14.p1.postgres_node"];
if (!pgNode) {
  console.error("c14.p1.postgres_node is missing: run part-1-run-it/run.mjs first");
  process.exit(1);
}
if (pgNode !== livePg) {
  say(`note: facts say postgres-0 was on ${pgNode}, it is on ${livePg} now; this drill uses ${livePg}`);
  pgNode = livePg;
}
let guess = null;
try { guess = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"))[`${mode}_failed_requests_guess`]; } catch { guess = null; }
if (!Number.isInteger(guess)) {
  console.error("write your three guesses in part-3-break-it/prediction.json and commit them before any drill");
  process.exit(1);
}
facts[`${P}.prediction_failed_requests`] = guess;

const workers = kubectlJson(["get", "nodes"]).items.map((n) => n.metadata.name).filter((n) => n.startsWith(`${CLUSTER}-worker`)).sort();
const appPods = kubectlJson(["get", "pods", "-n", NS]).items.filter((p) => ["daftar-web", "daftar-api"].includes(p.metadata.labels?.app) && isReady(p));
const target = workers.find((w) => w !== pgNode && appPods.some((p) => p.spec.nodeName === w));
if (!target || target.endsWith("-control-plane") || target === pgNode) {
  console.error(`no worker other than the Postgres node (${pgNode}) holds a ready web or api Pod: this drill needs one. Restart them so the spread rule uses both workers again: kubectl --context kind-kc-c14 rollout restart deployment/daftar-web deployment/daftar-api -n kapra, wait for both rollouts, then run this again`);
  process.exit(1);
}

const addr = await serviceAddress("kapra-gateway", { namespace: NS, kind: "gateway" });
await waitFor(async () => (await httpGet(`${addr.url}/`, { timeoutMs: 3000 })).status === 200, 60000, { message: "GET / through kapra-gateway did not answer 200 within 60 s" });

function finish(counts, extra, code = 0) {
  Object.assign(facts, {
    [`${P}.total_requests`]: counts.total,
    [`${P}.failed_requests`]: counts.failed,
    ...extra,
  });
  writeFacts(facts);
  const file = path.join(here, "results.md");
  let text = "";
  try { text = fs.readFileSync(file, "utf8"); } catch { text = ""; }
  const sections = new Map();
  let cur = null;
  for (const l of text.split("\n")) {
    const h = l.match(/^## (.+)$/);
    if (h) { cur = h[1]; sections.set(cur, []); continue; }
    if (cur) sections.get(cur).push(l);
  }
  sections.set(`run.mjs ${mode}`, ["", `Recorded on ${new Date().toISOString()}, context kind-kc-c14.`, "", `command: node challenges/challenge-14-capstone/part-3-break-it/run.mjs ${mode}`, "output: |", ...lines.map((l) => `  ${l}`), `note: "${counts.failed} failed of ${counts.total}; your guess was ${guess}."`, ""]);
  const out = ["# Results: challenge 14 part 3", ""];
  for (const [h, body] of sections) out.push(`## ${h}`, ...body);
  fs.writeFileSync(file, `${out.join("\n").replace(/\n+$/, "")}\n`);
  console.log(`facts written: ${P} (node toolkit/facts.js ${P})`);
  process.exit(code);
}

const startLoadNow = () => {
  say(`load running against ${addr.url}, 20 requests a second`);
  return { load: startLoad(`${addr.url}/`, { workers: 4, everyMs: 200, slowMs: 0, timeoutMs: 3000 }), t0: Date.now() };
};
const failuresBetween = (counts, fromS, toS = Infinity) => counts.failures.filter((f) => f.s >= fromS && f.s <= toS);

// ---------------------------------------------------------------------------
// Drill 1: a node stops

if (mode === "node") {
  say(`postgres-0 is on ${pgNode}, so this drill stops the other worker`);
  const { load, t0 } = startLoadNow();
  say(`stop this node now, in another terminal: docker stop ${target}`);
  const at = () => (Date.now() - t0) / 1000;
  let tStop = null;
  while (at() < 300) {
    const r = await dockerRunAsync(["inspect", "-f", "{{.State.Running}}", target]);
    if (r.code === 0 && r.stdout.trim() === "false") { tStop = at(); break; }
    await sleep(500);
  }
  if (tStop === null) {
    const c = await load.stop();
    say("no docker stop seen in 5 minutes");
    finish(c, { [`${P}.stopped_node`]: target, [`${P}.node_back`]: false }, 1);
  }
  let notready = null;
  let replaced = null;
  let end = null;
  while (at() - tStop < 420) {
    await sleep(1000);
    try {
      const n = await getJson(["get", "node", target]);
      if (notready === null && !nodeReady(n)) notready = at() - tStop;
      const pods = (await getJson(["get", "pods", "-n", NS])).items;
      const [ww, wa] = await Promise.all([getJson(["get", "deployment", "daftar-web", "-n", NS]), getJson(["get", "deployment", "daftar-api", "-n", NS])]);
      const okElsewhere = (app, dep) => pods.filter((p) => p.metadata.labels?.app === app && p.spec.nodeName !== target && isReady(p)).length >= (dep.spec.replicas ?? 1);
      if (replaced === null && notready !== null && okElsewhere("daftar-web", ww) && okElsewhere("daftar-api", wa)) {
        replaced = at() - tStop;
        end = at() + 30;
      }
    } catch { /* the API answers again in a moment */ }
    if (end !== null && at() >= end) break;
  }
  const counts = await load.stop();
  const endS = at();
  const fails = failuresBetween(counts, tStop);
  const first = fails.length ? fails[0].s - tStop : null;
  const last = fails.length ? fails[fails.length - 1].s - tStop : null;
  const servedAgain = failuresBetween(counts, endS - 30).length === 0;
  say(summaryLine(counts));
  say(`first failure ${round(first) ?? "none"} s, last failure ${round(last) ?? "none"} s, NotReady at ${round(notready) ?? "never"} s, all copies ready elsewhere at ${round(replaced) ?? "not within 420"} s`);
  say(`start the node again: docker start ${target}`);
  const back = await waitFor(async () => nodeReady(await getJson(["get", "node", target])), 180000, { intervalMs: 3000, showError: false }).catch(() => false);
  say(`${target} Ready again: ${yes(back)}`);
  finish(counts, {
    [`${P}.stopped_node`]: target,
    [`${P}.refused_requests`]: counts.refused,
    [`${P}.reset_requests`]: counts.reset,
    [`${P}.timeout_requests`]: counts.timeout,
    [`${P}.http5xx_requests`]: counts.http5xx,
    [`${P}.first_failure_s`]: round(first),
    [`${P}.last_failure_s`]: round(last),
    [`${P}.notready_s`]: round(notready),
    [`${P}.replaced_s`]: round(replaced),
    [`${P}.served_again`]: servedAgain,
    [`${P}.node_back`]: Boolean(back),
  });
}

// ---------------------------------------------------------------------------
// Drill 2: a bad release, rolled back

if (mode === "release") {
  const startRev = JSON.parse(status.stdout).version;
  const good = envOf(kubectlJson(["get", "deployment", "daftar-api", "-n", NS]), "VERSION");
  facts[`${P}.api_version_before`] = good;
  say(`release kapra: revision ${startRev}, api ${good}`);
  const { load, t0 } = startLoadNow();
  say("ready: release bad-release.yaml now from a second terminal");
  const at = () => (Date.now() - t0) / 1000;
  let tBad = null;
  let badRev = null;
  let newReady = false;
  let tBack = null;
  let end = null;
  while (at() < 600) {
    await sleep(500);
    let api;
    try { api = await getJson(["get", "deployment", "daftar-api", "-n", NS]); } catch { continue; }
    const v = envOf(api, "VERSION");
    if (tBad === null && v === "1.2.0") {
      tBad = at();
      const s = await helmAsync(["status", "kapra", "-n", NS, "-o", "json"]);
      if (s.code === 0) badRev = JSON.parse(s.stdout).version;
    }
    if (tBad !== null && tBack === null) {
      try {
        const rs = (await getJson(["get", "replicasets", "-n", NS, "-l", "app=daftar-api"])).items;
        if (rs.some((r) => envOf(r, "VERSION") === "1.2.0" && (r.status?.readyReplicas ?? 0) > 0)) newReady = true;
      } catch { /* next poll */ }
      const s = api.status ?? {};
      const doneRollout = (s.observedGeneration ?? 0) >= api.metadata.generation && s.updatedReplicas === api.spec.replicas && s.readyReplicas === api.spec.replicas && s.replicas === api.spec.replicas;
      if (v === good && doneRollout) { tBack = at(); end = at() + 30; }
    }
    if (end !== null && at() >= end) break;
  }
  const counts = await load.stop();
  if (tBad === null) {
    say("no release of api 1.2.0 seen in 10 minutes: run the helm upgrade line with bad-release.yaml in a second terminal");
    finish(counts, {}, 1);
  }
  const fails = failuresBetween(counts, tBad);
  const first = fails.length ? fails[0].s - tBad : null;
  const last = fails.length ? fails[fails.length - 1].s - tBad : null;
  const fin = await helmAsync(["status", "kapra", "-n", NS, "-o", "json"]);
  const finalRev = fin.code === 0 ? JSON.parse(fin.stdout).version : null;
  const after = envOf(await getJson(["get", "deployment", "daftar-api", "-n", NS]), "VERSION");
  say(summaryLine(counts));
  say(`first failure ${round(first) ?? "none"} s, last failure ${round(last) ?? "none"} s after the bad template, rollback complete at ${tBack === null ? "not within 10 minutes" : `${round(tBack - tBad)} s`}`);
  say(`bad revision ${badRev}, final revision ${finalRev}, api version after ${after}, a new Pod became ready: ${yes(newReady)}`);
  finish(counts, {
    [`${P}.refused_requests`]: counts.refused,
    [`${P}.reset_requests`]: counts.reset,
    [`${P}.timeout_requests`]: counts.timeout,
    [`${P}.http5xx_requests`]: counts.http5xx,
    [`${P}.first_failure_s`]: round(first),
    [`${P}.last_failure_s`]: round(last),
    [`${P}.rollback_done_s`]: tBack === null ? null : round(tBack - tBad),
    [`${P}.bad_revision`]: badRev,
    [`${P}.final_revision`]: finalRev,
    [`${P}.api_version_after`]: after,
    [`${P}.held_back`]: !newReady,
  }, tBack === null ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Drill 3: a drain for maintenance

if (mode === "drain") {
  say(`postgres-0 is on ${pgNode}, so this drill drains the other worker`);
  const { load, t0 } = startLoadNow();
  say(`drain this node now, in another terminal: kubectl drain ${target} --ignore-daemonsets`);
  const at = () => (Date.now() - t0) / 1000;
  let tCordon = null;
  let tEmpty = null;
  let end = null;
  let minWeb = Infinity;
  let minApi = Infinity;
  let minAllowed = Infinity;
  let pending = false;
  while (at() < 900) {
    await sleep(500);
    let n, pods;
    try { [n, pods] = await Promise.all([getJson(["get", "node", target]), getJson(["get", "pods", "-n", NS])]); } catch { continue; }
    if (tCordon === null && n.spec?.unschedulable) tCordon = at();
    if (tCordon === null) {
      if (at() > 300) break;
      continue;
    }
    const app = pods.items.filter((p) => ["daftar-web", "daftar-api"].includes(p.metadata.labels?.app));
    minWeb = Math.min(minWeb, app.filter((p) => p.metadata.labels.app === "daftar-web" && isReady(p)).length);
    minApi = Math.min(minApi, app.filter((p) => p.metadata.labels.app === "daftar-api" && isReady(p)).length);
    if (app.some((p) => p.status?.phase === "Pending")) pending = true;
    try {
      for (const b of (await getJson(["get", "pdb", "-n", NS])).items) minAllowed = Math.min(minAllowed, b.status?.disruptionsAllowed ?? Infinity);
    } catch { /* next poll */ }
    if (tEmpty === null && !app.some((p) => p.spec.nodeName === target)) {
      const [ww, wa] = await Promise.all([getJson(["get", "deployment", "daftar-web", "-n", NS]), getJson(["get", "deployment", "daftar-api", "-n", NS])]);
      const readyOf = (a) => app.filter((p) => p.metadata.labels.app === a && isReady(p)).length;
      if (readyOf("daftar-web") >= (ww.spec.replicas ?? 1) && readyOf("daftar-api") >= (wa.spec.replicas ?? 1)) { tEmpty = at(); end = at() + 30; }
    }
    if (end !== null && at() >= end) break;
  }
  const counts = await load.stop();
  if (tCordon === null) {
    say("no drain seen in 5 minutes");
    finish(counts, { [`${P}.drained_node`]: target, [`${P}.uncordoned`]: false }, 1);
  }
  const drain = tEmpty === null ? null : round(tEmpty - tCordon);
  say(summaryLine(counts));
  say(`drain took ${drain ?? "more than 15 minutes:"} s, fewest ready: web ${minWeb}, api ${minApi}, Pending seen: ${yes(pending)}`);
  if (Number.isFinite(minAllowed)) say(`budgets allowed, lowest: ${minAllowed}`);
  say(`uncordon it: kubectl uncordon ${target}`);
  const unc = await waitFor(async () => !(await getJson(["get", "node", target])).spec?.unschedulable, 120000, { intervalMs: 2000, showError: false }).catch(() => false);
  say(`${target} uncordoned: ${yes(unc)}`);
  finish(counts, {
    [`${P}.drained_node`]: target,
    [`${P}.refused_requests`]: counts.refused,
    [`${P}.reset_requests`]: counts.reset,
    [`${P}.timeout_requests`]: counts.timeout,
    [`${P}.http5xx_requests`]: counts.http5xx,
    [`${P}.drain_s`]: drain,
    [`${P}.min_ready_web`]: Number.isFinite(minWeb) ? minWeb : null,
    [`${P}.min_ready_api`]: Number.isFinite(minApi) ? minApi : null,
    [`${P}.pending_seen`]: pending,
    [`${P}.uncordoned`]: Boolean(unc),
  }, tEmpty === null ? 1 : 0);
}
