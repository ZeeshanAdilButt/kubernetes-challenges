// Challenge 10 part 2: five workloads that run but are wrong.
//
//   node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs            records how each case looks
//   node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs --record   the same, and writes results.md
//
// It waits until the newest Pod of each case is at least 90 s old, so a liveness or memory
// restart has had time to happen, then reads the STATUS and READY columns. For 06 and 07 it
// counts the restarts during a further 60 s. For 09 it counts the ready endpoints of the
// Service, for 10 it runs one nslookup in the worker, and it counts node-debugger- Pods left
// in the default namespace. The first status of each case is saved once and never replaced.
// It changes nothing in the cluster.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { livePods, newestPod, pad, podStatus, writeResults } from "../common.mjs";

guard(10);

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const record = args.includes("--record");
const unknown = args.filter((a) => a !== "--record");
if (unknown.length) {
  console.error(`run.mjs: unknown argument ${unknown[0]}\nusage: node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs [--record]`);
  process.exit(1);
}

const CASES = [
  { n: "06", name: "case-06", app: "cache-warmer" },
  { n: "07", name: "case-07", app: "daftar-api" },
  { n: "08", name: "case-08", app: "daftar-api" },
  { n: "09", name: "case-09", app: "daftar-api" },
  { n: "10", name: "case-10", app: "stock-sync" },
];
const MIN_AGE_S = 90;
const RESTART_WAIT_S = 60;

const ageS = (pod) => (Date.now() - Date.parse(pod.metadata.creationTimestamp)) / 1000;
const restarts = (ns, app) => livePods(ns, app).reduce((s, p) => s + podStatus(p).restarts, 0);

// 1. Every case has a Pod that is old enough (up to 3 minutes of waiting in all).
const deadline = Date.now() + 180000;
for (const c of CASES) {
  const ns = `c10-${c.n}`;
  for (;;) {
    let pod = null;
    try { pod = newestPod(ns, c.app); } catch { pod = null; }
    if (pod && ageS(pod) >= MIN_AGE_S) break;
    if (Date.now() > deadline) {
      console.log(`${ns}: ${pod ? `the newest Pod is only ${Math.round(ageS(pod))} s old` : "no Pod yet"}; reading it as it is (apply the cases first: kubectl apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/)`);
      break;
    }
    const wait = pod ? Math.min(MIN_AGE_S - ageS(pod) + 1, 30) : 5;
    if (pod) console.log(`${ns}: waiting ${Math.ceil(wait)} s more, so the newest Pod is ${MIN_AGE_S} s old`);
    await sleep(wait * 1000);
  }
}

// 2. Restarts of 06 and 07 over 60 s.
const start = { "06": restarts("c10-06", "cache-warmer"), "07": restarts("c10-07", "daftar-api") };
console.log(`counting restarts of 06 and 07 for ${RESTART_WAIT_S} s`);
await sleep(RESTART_WAIT_S * 1000);
const newRestarts = {
  "06": Math.max(0, restarts("c10-06", "cache-warmer") - start["06"]),
  "07": Math.max(0, restarts("c10-07", "daftar-api") - start["07"]),
};

// 3. Status, endpoints, DNS.
const before = readFacts();
const facts = {};
const lines = [];
let firstWritten = 0;
let fixed = 0;

for (const c of CASES) {
  const ns = `c10-${c.n}`;
  let status = "no Pod";
  try {
    const pod = newestPod(ns, c.app);
    if (pod) status = podStatus(pod).text;
  } catch {
    status = "no Pod";
  }
  const firstKey = `c10.p2.c${c.n}_first_status`;
  let first = before[firstKey];
  if (first === undefined) {
    first = status;
    facts[firstKey] = status;
    firstWritten += 1;
  }
  facts[`c10.p2.c${c.n}_status`] = status;
  let extra = "";
  let ok = false;
  if (c.n === "06" || c.n === "07") {
    facts[`c10.p2.c${c.n}_new_restarts`] = newRestarts[c.n];
    extra = `new restarts ${newRestarts[c.n]}`;
    ok = status === "Running 1/1" && newRestarts[c.n] === 0;
  } else if (c.n === "08") {
    ok = status === "Running 1/1";
  } else if (c.n === "09") {
    let count = 0;
    try {
      const slices = kubectlJson(["get", "endpointslices", "-n", ns, "-l", "kubernetes.io/service-name=daftar-api"]);
      for (const s of slices.items ?? []) for (const e of s.endpoints ?? []) if (e.conditions?.ready !== false) count += 1;
    } catch {
      count = 0;
    }
    facts["c10.p2.c09_endpoints_count"] = count;
    extra = `endpoints ${count}`;
    ok = count === 2;
  } else if (c.n === "10") {
    const r = kubectlRun(["exec", "-n", ns, "deploy/stock-sync", "--", "nslookup", "kubernetes.default.svc.cluster.local"], { timeoutMs: 15000 });
    const dnsOk = r.code === 0;
    facts["c10.p2.c10_dns_ok"] = dnsOk;
    extra = dnsOk ? "dns ok" : "dns failed";
    ok = dnsOk;
  }
  if (ok) fixed += 1;
  const line = `${pad(c.name, 20)} ${pad(status, 26)}${pad(extra, 18)} (first: ${first})`;
  lines.push(line);
  console.log(line);
}

// 4. Node debug Pods left behind in default.
let debugLeft = 0;
try {
  const pods = kubectlJson(["get", "pods", "-n", "default"]);
  debugLeft = (pods.items ?? []).filter((p) => p.metadata.name.startsWith("node-debugger-")).length;
} catch {
  debugLeft = 0;
}
facts["c10.p2.debug_pods_left"] = debugLeft;
facts["c10.p2.fixed_count"] = fixed;
writeFacts(facts);

const tail = [
  `node-debugger Pods left in default: ${debugLeft}`,
  firstWritten ? `first statuses saved to facts.json (${firstWritten} of 5)` : "first statuses kept from your first run",
  `fixed: ${fixed} of 5`,
];
for (const l of tail) console.log(l);

if (record) {
  writeResults(path.join(here, "results.md"), {
    title: "Results: challenge 10 part 2",
    command: "node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs --record",
    lines: ["context guard: ok (kind-kc-c10)", ...lines, ...tail],
    note: `Fixed ${fixed} of 5, with ${debugLeft} node debug Pods left.`,
  });
  console.log("results.md written");
}
console.log("facts written: c10.p2 (node toolkit/facts.js c10.p2)");
