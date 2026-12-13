// Challenge 1, part 2: stop a worker node and time how the cluster recovers.
//
//   node challenges/challenge-1-first-deployment/part-2-stop-a-node/run.mjs              you stop and start the node
//   node challenges/challenge-1-first-deployment/part-2-stop-a-node/run.mjs --repeat 2   then two more cycles by itself
//
// The script only ever stops or starts kc-c1-worker or kc-c1-worker2, never two at once,
// and never kc-c1-control-plane. In the first run it only watches: you type docker stop.
//
// Three clocks, polled every second from the moment the container stops (t0):
//   the container (docker inspect), the Node's Ready condition, the Pods of app=daftar-api.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, docker, dockerRun, median, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const WORKERS = ["kc-c1-worker", "kc-c1-worker2"];
const POLL_MS = 1000;
const WAIT_STOP_MS = 5 * 60 * 1000;
const GIVE_UP_MS = 15 * 60 * 1000;
const WAIT_BACK_MS = 10 * 60 * 1000;
const WAIT_CLEAR_MS = 5 * 60 * 1000;

function stop(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  let repeat = 0;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--repeat" || a.startsWith("--repeat=")) {
      const v = a.includes("=") ? a.split("=")[1] : argv[++i];
      if (!/^\d+$/.test(String(v)) || Number(v) > 5) stop("--repeat takes a whole number from 0 to 5, for example --repeat 2");
      repeat = Number(v);
    } else {
      stop(`unknown argument ${a}; usage: node run.mjs [--repeat N]`);
    }
  }
  return { repeat };
}

const { repeat } = parseArgs(process.argv.slice(2));

guard(1);

// Your guess first, committed before the run.
let guess;
try {
  guess = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8")).recover_s_guess;
} catch (err) {
  stop(`prediction.json cannot be read (${err.message}); it holds { "recover_s_guess": <seconds> }`);
}
if (typeof guess !== "number" || !(guess > 0)) stop("write your guess in seconds in prediction.json (recover_s_guess) and commit it first");
const git = (args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });
const logged = git(["log", "-1", "--format=%h", "--", "prediction.json"]);
if (logged.status !== 0 || !logged.stdout.trim()) stop("commit prediction.json before you run: git add $P2/prediction.json && git commit -m \"Challenge 1: my recovery guess\"");
if (git(["diff", "--quiet", "HEAD", "--", "prediction.json"]).status !== 0) stop("prediction.json has a change that is not committed: commit your guess first");

// ---------------------------------------------------------------------------
// Reading the three clocks

function checkWorker(name) {
  if (!WORKERS.includes(name)) throw new Error(`refusing to touch ${name}: only ${WORKERS.join(" and ")} may be stopped or started`);
}

function containerRunning(name) {
  checkWorker(name);
  const r = dockerRun(["inspect", "-f", "{{.State.Running}}", name]);
  if (r.code !== 0) throw new Error(`docker inspect ${name} failed: ${(r.stderr || r.stdout).trim()}`);
  return r.stdout.trim() === "true";
}

function nodeReady(name) {
  const r = kubectlRun(["get", "node", name, "-o", "json", "--request-timeout=5s"]);
  if (r.code !== 0) return null;
  const cond = (JSON.parse(r.stdout).status?.conditions ?? []).find((c) => c.type === "Ready");
  return cond ? cond.status : null;
}

function isReady(pod) {
  return (pod.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
}

function apiPods() {
  const r = kubectlRun(["get", "pods", "-l", "app=daftar-api", "-o", "json", "--request-timeout=5s"]);
  if (r.code !== 0) return null;
  return JSON.parse(r.stdout).items;
}

function readyNodes() {
  return kubectlJson(["get", "nodes"]).items.filter((n) => (n.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True")).length;
}

function liveReadyPods(pods) {
  return pods.filter((p) => !p.metadata.deletionTimestamp && isReady(p));
}

function podsOn(pods, node) {
  return pods.filter((p) => !p.metadata.deletionTimestamp && p.spec.nodeName === node).length;
}

const seconds = (ms) => Math.round(ms / 100) / 10;

// ---------------------------------------------------------------------------
// One cycle: wait for the stop, then time NotReady and recovery

async function timeCycle(target, { byScript }) {
  checkWorker(target);
  const before = apiPods() ?? [];
  const podsOnTarget = podsOn(before, target);

  if (byScript) {
    console.log(`stopping ${target} (${podsOnTarget} Pods on it)`);
    docker(["stop", target]);
  } else {
    console.log(`stop this node now, in another terminal: docker stop ${target}`);
  }

  // t0: the first time the container is seen not running.
  const waitStart = Date.now();
  while (containerRunning(target)) {
    if (Date.now() - waitStart > WAIT_STOP_MS) stop(`${target} was not stopped within 5 minutes; run node run.mjs again when you are ready`);
    await sleep(POLL_MS);
  }
  const t0 = Date.now();
  console.log(`${target} stopped; watching the Node and the Pods (up to 15 minutes)`);

  let tNotReady = null;
  let readyCondition = null;
  let tRecovered = null;
  let terminatingSeen = false;
  let lastMinute = 0;
  while (tRecovered === null) {
    const now = Date.now();
    if (now - t0 > GIVE_UP_MS) {
      console.error("no recovery within 15 minutes of the stop. The Nodes now:");
      console.error(kubectlRun(["get", "nodes"]).stdout.trimEnd());
      console.error(`start the node again: docker start ${target}`);
      process.exit(1);
    }
    if (tNotReady === null) {
      const status = nodeReady(target);
      if (status !== null && status !== "True") {
        tNotReady = now;
        readyCondition = status;
        console.log(`Node ${target} Ready=${status} after ${seconds(tNotReady - t0)} s`);
      }
    }
    const pods = apiPods();
    if (pods) {
      if (pods.some((p) => p.spec.nodeName === target && p.metadata.deletionTimestamp)) {
        if (!terminatingSeen) console.log(`Pods on ${target} are Terminating after ${seconds(now - t0)} s`);
        terminatingSeen = true;
      }
      const ready = liveReadyPods(pods).filter((p) => p.spec.nodeName !== target);
      if (tNotReady !== null && ready.length >= 3 && podsOn(pods, target) === 0) tRecovered = now;
    }
    const minute = Math.floor((now - t0) / 60000);
    if (minute > lastMinute) {
      lastMinute = minute;
      console.log(`  ${minute} min since the stop, still waiting`);
    }
    if (tRecovered === null) await sleep(POLL_MS);
  }

  return {
    target,
    podsOnTarget,
    readyCondition,
    notreadyS: seconds(tNotReady - t0),
    recoverS: seconds(tRecovered - t0),
    terminatingSeen,
  };
}

// After a cycle: the node runs again, is Ready, and the Terminating Pods are gone.
async function waitBack(target, { byScript }) {
  checkWorker(target);
  if (byScript) {
    console.log(`starting ${target}`);
    docker(["start", target]);
  }
  const started = Date.now();
  while (!containerRunning(target)) {
    if (Date.now() - started > WAIT_BACK_MS) stop(`${target} was not started within 10 minutes: docker start ${target}, then run the test`);
    await sleep(POLL_MS);
  }
  const tRunning = Date.now();
  while (nodeReady(target) !== "True") {
    if (Date.now() - started > WAIT_BACK_MS) stop(`Node ${target} was not Ready within 10 minutes of the start. Wait two minutes more; if it stays NotReady, delete and recreate kc-c1 (your facts are saved)`);
    await sleep(POLL_MS);
  }
  const backReadyS = seconds(Date.now() - tRunning);
  console.log(`Node ${target} Ready again ${backReadyS} s after its container started`);

  const clearStart = Date.now();
  let cleared = false;
  while (Date.now() - clearStart <= WAIT_CLEAR_MS) {
    const pods = apiPods();
    if (pods && !pods.some((p) => p.metadata.deletionTimestamp)) {
      cleared = true;
      break;
    }
    await sleep(POLL_MS);
  }
  console.log(cleared ? "the Terminating Pods are gone" : "some Pods are still Terminating after 5 minutes");
  return { backReadyS, cleared };
}

function summary(run, guessS, { byScript }) {
  console.log("");
  console.log(`stopped node:            ${run.target} (${run.podsOnTarget} Pods on it)`);
  console.log(`Node NotReady after:     ${run.notreadyS} s`);
  console.log(`3 Pods Ready again after: ${run.recoverS} s`);
  console.log(`your guess was:          ${guessS} s`);
  console.log(byScript ? `starting it again:       docker start ${run.target}` : `start the node again:    docker start ${run.target}`);
  console.log("");
}

function writeAll(runs) {
  const first = runs[0];
  const facts = {
    "c1.p2.stopped_node": first.target,
    "c1.p2.pods_on_stopped_node": first.podsOnTarget,
    "c1.p2.ready_condition": first.readyCondition,
    "c1.p2.notready_s": median(runs.map((r) => r.notreadyS)),
    "c1.p2.recover_s": median(runs.map((r) => r.recoverS)),
    "c1.p2.recover_runs_s": runs.map((r) => r.recoverS),
    "c1.p2.runs": runs.length,
    "c1.p2.terminating_seen": runs.some((r) => r.terminatingSeen),
    "c1.p2.back_ready_s": median(runs.map((r) => r.backReadyS)),
    "c1.p2.terminating_cleared": runs.every((r) => r.cleared),
  };
  writeFacts(facts);
  return facts;
}

async function ensureSteady() {
  const nodes = readyNodes();
  const pods = apiPods() ?? [];
  const ready = liveReadyPods(pods).length;
  const terminating = pods.filter((p) => p.metadata.deletionTimestamp).length;
  return { nodes, ready, terminating, ok: nodes === 3 && ready === 3 && terminating === 0 };
}

// ---------------------------------------------------------------------------
// The run

const steady = await ensureSteady();
if (steady.nodes !== 3 || steady.ready !== 3) {
  stop(`need 3 Ready Nodes and 3 Ready Pods of app=daftar-api; found ${steady.nodes} Nodes and ${steady.ready} Pods. Finish part 1 first (kubectl get nodes, kubectl get pods -o wide)`);
}

const pods = apiPods() ?? [];
const target = podsOn(pods, WORKERS[0]) > 0 ? WORKERS[0] : WORKERS[1];
console.log(`Pods on ${WORKERS[0]}: ${podsOn(pods, WORKERS[0])}, on ${WORKERS[1]}: ${podsOn(pods, WORKERS[1])}`);

const runs = [];
const first = await timeCycle(target, { byScript: false });
summary(first, guess, { byScript: false });
Object.assign(first, await waitBack(target, { byScript: false }));
runs.push(first);
let facts = writeAll(runs);

for (let i = 1; i <= repeat; i += 1) {
  console.log(`\nrepeat ${i} of ${repeat}: waiting for 3 Ready Nodes and Pods and no Terminating Pod`);
  const begin = Date.now();
  let s = await ensureSteady();
  while (!s.ok) {
    if (Date.now() - begin > 5 * 60 * 1000) stop(`the cluster did not settle within 5 minutes (${s.nodes} Nodes, ${s.ready} Pods Ready, ${s.terminating} Terminating); facts from ${runs.length} run(s) are saved`);
    await sleep(2000);
    s = await ensureSteady();
  }
  const now = apiPods() ?? [];
  const next = podsOn(now, WORKERS[1]) > podsOn(now, WORKERS[0]) ? WORKERS[1] : WORKERS[0];
  const run = await timeCycle(next, { byScript: true });
  summary(run, guess, { byScript: true });
  Object.assign(run, await waitBack(next, { byScript: true }));
  runs.push(run);
  facts = writeAll(runs);
}

console.log("");
for (const [k, v] of Object.entries(facts)) console.log(`${k} = ${JSON.stringify(v)}`);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json`);
console.log(kubectl(["get", "pods", "-l", "app=daftar-api", "-o", "wide"]));
