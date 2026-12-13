// Challenge 11 part 1: drain a worker under load, without and with a budget.
//
//   node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs naive
//   node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs safe
//
// It starts the load through the LoadBalancer Service, names the worker to drain, watches the
// node, the Pods and (safe) the budget twice a second while you drain it in terminal B, then
// waits for you to restart and uncordon the node. Facts: c11.p1.<naive|safe>_*.

import { guard, kubectl, kubectlJson, kubectlAsync, dockerRun, dockerRunAsync, serviceAddress, httpGet, waitFor, sleep } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { startLoad, summaryLine } from "../../../toolkit/load.js";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

guard(11);

const here = path.dirname(fileURLToPath(import.meta.url));
const WORKERS = ["kc-c11-worker", "kc-c11-worker2"];
const SELECTOR = "app=daftar-api";
const USAGE = "usage: node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs naive|safe";

const trial = process.argv[2];
if (trial !== "naive" && trial !== "safe") {
  console.error(USAGE);
  process.exit(1);
}

function stop(message, code = 1) {
  console.error(message);
  process.exit(code);
}

const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
const nodeReady = (n) => (n.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
const round1 = (x) => Math.round(x * 10) / 10;

function selectsApi(pdb) {
  const sel = pdb.spec?.selector ?? {};
  if (sel.matchLabels?.app === "daftar-api") return true;
  return (sel.matchExpressions ?? []).some((e) => e.key === "app" && e.operator === "In" && (e.values ?? []).includes("daftar-api"));
}

function apiPdbs() {
  return kubectlJson(["get", "pdb", "-n", "default"]).items.filter(selectsApi);
}

// ---------------------------------------------------------------------------
// The guess (copied to facts on the first run)

const prediction = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
const guess = prediction.failed_requests_guess;
if (!Number.isInteger(guess) || guess < 0) stop("write your guess in prediction.json and commit it before the first drain: { \"failed_requests_guess\": 30 }");
const committed = spawnSync("git", ["log", "-1", "--format=%h", "--", path.join(here, "prediction.json")], { encoding: "utf8" });
if (committed.status !== 0 || !committed.stdout.trim()) console.log("note: prediction.json is not committed yet; commit your guess before you measure");

// ---------------------------------------------------------------------------
// Preconditions

const deploy = kubectlJson(["get", "deployment", "daftar-api", "-n", "default"]);
const container = deploy.spec.template.spec.containers[0];
const pdbs = apiPdbs();
if (trial === "naive" && (container.readinessProbe || container.lifecycle || pdbs.length > 0)) {
  stop("the naive trial needs the starter deployment.yaml and no PDB: see the table in chapter 12.5");
}
if (trial === "safe" && !(container.readinessProbe && container.lifecycle?.preStop && pdbs.length === 1)) {
  stop("the safe trial needs your fixed deployment.yaml and pdb.yaml applied");
}
for (const name of WORKERS) {
  const n = kubectlJson(["get", "node", name]);
  if (!nodeReady(n) || n.spec?.unschedulable) stop(`${name} is still cordoned: run kubectl uncordon ${name} --context kind-kc-c11`);
}

kubectl(["rollout", "status", "deployment/daftar-api", "-n", "default", "--timeout=180s"]);
await waitFor(() => kubectlJson(["get", "pods", "-n", "default", "-l", SELECTOR]).items.filter(isReady).length === 3, 120000, { message: "3 daftar-api Pods did not become Ready within 120 s" });

const addr = await serviceAddress("daftar-api", { namespace: "default" });
const url = `${addr.url}/`;
console.log(`load: ${url}   target 80 requests a second`);
await waitFor(async () => (await httpGet(url, { timeoutMs: 3000 })).status === 200, 60000, { message: `GET ${url} did not answer 200 within 60 s` });

// The worker with the most daftar-api Pods; ties go to kc-c11-worker.
const pods = kubectlJson(["get", "pods", "-n", "default", "-l", SELECTOR]).items;
const perNode = Object.fromEntries(WORKERS.map((w) => [w, pods.filter((p) => p.spec.nodeName === w).length]));
const target = perNode[WORKERS[1]] > perNode[WORKERS[0]] ? WORKERS[1] : WORKERS[0];
const podsOnTarget = perNode[target];
const startedAtBefore = dockerRun(["inspect", "-f", "{{.State.StartedAt}}", target]).stdout.trim();

// ---------------------------------------------------------------------------
// The drain under load

const facts = {};
const key = (k) => `c11.p1.${trial}_${k}`;
const priorFacts = readFacts();
if (priorFacts["c11.p1.prediction_failed_requests"] === undefined) facts["c11.p1.prediction_failed_requests"] = guess;

const load = startLoad(url);
console.log(`drain this node now, in terminal B: kubectl drain ${target} --ignore-daemonsets --context kind-kc-c11`);

let tCordon = null;
let tEmpty = null;
let readyMin = null;
let allowedMin = null;
const started = Date.now();

async function poll() {
  const [nodeText, podsText, pdbText] = await Promise.all([
    kubectlAsync(["get", "node", target, "-o", "json"]),
    kubectlAsync(["get", "pods", "-n", "default", "-l", SELECTOR, "-o", "json"]),
    trial === "safe" ? kubectlAsync(["get", "pdb", "-n", "default", "-o", "json"]) : Promise.resolve(null),
  ]);
  const node = JSON.parse(nodeText);
  const list = JSON.parse(podsText).items;
  if (tCordon === null && node.spec?.unschedulable) tCordon = Date.now();
  if (tCordon === null) return;
  const ready = list.filter(isReady);
  readyMin = readyMin === null ? ready.length : Math.min(readyMin, ready.length);
  if (pdbText) {
    const pdb = JSON.parse(pdbText).items.find(selectsApi);
    const allowed = pdb?.status?.disruptionsAllowed;
    if (typeof allowed === "number") allowedMin = allowedMin === null ? allowed : Math.min(allowedMin, allowed);
  }
  const onTarget = list.filter((p) => p.spec.nodeName === target).length;
  const readyElsewhere = ready.filter((p) => p.spec.nodeName !== target).length;
  if (onTarget === 0 && readyElsewhere >= 3) tEmpty = Date.now();
}

while (tEmpty === null) {
  const loopStart = Date.now();
  try {
    await poll();
  } catch (err) {
    console.error(`poll: ${err.message.split("\n")[0]}`);
  }
  if (tCordon === null && Date.now() - started > 5 * 60000) {
    await load.stop();
    stop("no drain seen in 5 minutes");
  }
  if (tCordon !== null && tEmpty === null && Date.now() - tCordon > 10 * 60000) {
    const c = await load.stop();
    console.log(await kubectlAsync(["get", "pdb", "-n", "default"]).catch((e) => e.message));
    console.log(await kubectlAsync(["get", "pods", "-n", "default", "-o", "wide"]).catch((e) => e.message));
    console.error("the drain has not finished after 10 minutes: look at kubectl get pdb and the drain's output");
    writeFacts({ ...facts, [key("total_requests")]: c.total, [key("failed_requests")]: c.failed, [key("drained_node")]: target, [key("pods_on_drained_node")]: podsOnTarget, [key("ready_pods_min")]: readyMin });
    process.exit(1);
  }
  const wait = 500 - (Date.now() - loopStart);
  if (wait > 0) await sleep(wait);
}

await sleep(5000);
const counts = await load.stop();
const drainS = round1((tEmpty - tCordon) / 1000);

const summary = [
  summaryLine(counts, `trial ${trial}:`),
  `drained node:            ${target} (${podsOnTarget} daftar-api Pods on it)`,
  `drain took:              ${drainS} s`,
  `fewest Ready Pods:       ${readyMin}`,
  ...(trial === "safe" ? [`budget allowed, lowest:  ${allowedMin}`] : []),
  `next: patch the node with docker restart ${target}, then kubectl uncordon ${target} --context kind-kc-c11`,
];
for (const l of summary) console.log(l);

Object.assign(facts, {
  [key("total_requests")]: counts.total,
  [key("failed_requests")]: counts.failed,
  [key("refused_requests")]: counts.refused,
  [key("reset_requests")]: counts.reset,
  [key("timeout_requests")]: counts.timeout,
  [key("http5xx_requests")]: counts.http5xx,
  [key("drained_node")]: target,
  [key("pods_on_drained_node")]: podsOnTarget,
  [key("drain_s")]: drainS,
  [key("ready_pods_min")]: readyMin,
  ...(trial === "safe" ? { "c11.p1.safe_pdb_allowed_min": allowedMin } : {}),
});
writeFacts(facts);

// ---------------------------------------------------------------------------
// Wait for the patch (docker restart) and the uncordon

let back = null;
const waitStart = Date.now();
while (Date.now() - waitStart < 10 * 60000) {
  try {
    const n = JSON.parse(await kubectlAsync(["get", "node", target, "-o", "json"]));
    if (nodeReady(n) && !n.spec?.unschedulable) {
      back = Date.now();
      break;
    }
  } catch {
    // the API server may not answer for a moment while a node restarts
  }
  await sleep(2000);
}
const startedAtAfter = (await dockerRunAsync(["inspect", "-f", "{{.State.StartedAt}}", target])).stdout.trim();
const restarted = Boolean(startedAtAfter) && startedAtAfter !== startedAtBefore;

if (back === null) {
  writeFacts({ [key("node_restarted")]: restarted, [key("uncordoned")]: false, [key("node_back_s")]: null });
  stop(`uncordon ${target} when it is Ready again: kubectl uncordon ${target} --context kind-kc-c11`);
}

const backS = round1((back - tEmpty) / 1000);
writeFacts({ [key("node_restarted")]: restarted, [key("uncordoned")]: true, [key("node_back_s")]: backS });
console.log(`node ${target}: restarted ${restarted ? "yes" : "no"}, Ready and schedulable ${backS} s after the drain finished`);
if (!restarted) console.log(`note: the node container did not restart; run docker restart ${target} before you uncordon, as the chapter says`);

// ---------------------------------------------------------------------------
// results.md: one section per trial, replaced on a new run

const resultsFile = path.join(here, "results.md");
let text = fs.existsSync(resultsFile) ? fs.readFileSync(resultsFile, "utf8") : "# Results: challenge 11 part 1\n";
const heading = `## Trial ${trial}`;
const section = `${heading}\n\n\`\`\`text\n${[...summary, `node back: restarted ${restarted ? "yes" : "no"}, ${backS} s after the drain finished`].join("\n")}\n\`\`\`\n`;
const re = new RegExp(`${heading}\\n[\\s\\S]*?(?=\\n## |$)`);
text = re.test(text) ? text.replace(re, section.trimEnd()) : `${text.trimEnd()}\n\n${section}`;
fs.writeFileSync(resultsFile, `${text.trimEnd()}\n`);
console.log(`facts written: c11.p1 (node toolkit/facts.js c11.p1)`);
