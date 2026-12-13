// Lab 25.5 part 1: the checks, one test per fault.
//
//   node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs
//
// The fault tests read the live cluster (after the context guard, kind-kc-c25 only); fault 2
// also calls http://cart from a short-lived busybox Pod in shop. Each also reads the fault's line
// in evidence.md. The evidence test reads evidence.md only.
//
// KC_STATIC_ONLY=1 skips the fault tests (no cluster needed). KC_LAB_DIR=<folder> reads
// evidence.md from another part folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { guard, kubectl, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { MODULE, evidenceFile, evidenceLine } from "../run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)" } : {};
const NS = "shop";

/** What each evidence line must name: the cause, in the words the cluster used. */
export const EVIDENCE = {
  1: [/cordon|unschedulable|schedulingdisabled/i, /taint/i],
  2: [/target ?port/i],
  3: [/quota/i],
  4: [/service ?account|payments-sa/i],
  5: [/storage ?class|class/i],
};

function evidence() {
  const f = evidenceFile(1);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
}

function checkEvidence(n) {
  const line = evidenceLine(evidence(), n);
  assert.ok(line.length > 0, `fault ${n}: the line fault ${n}: in evidence.md is empty`);
  for (const re of EVIDENCE[n]) assert.match(line, re, `fault ${n}: the evidence line does not name the cause in the words that proved it`);
}

test("evidence.md: a line for each of the five faults, naming its cause", () => {
  const missing = [];
  for (const n of [1, 2, 3, 4, 5]) {
    const line = evidenceLine(evidence(), n);
    if (!line) missing.push(`fault ${n}: empty`);
    else if (!EVIDENCE[n].every((re) => re.test(line))) missing.push(`fault ${n}: does not name the cause`);
  }
  assert.deepEqual(missing, [], `evidence.md: ${missing.join("; ")}`);
});

let guarded = false;
function needGuard() {
  if (!guarded) {
    guard(MODULE, { quiet: true });
    guarded = true;
  }
}

function get(fault, args, what) {
  const r = kubectlRun(["get", ...args, "-o", "json"]);
  assert.equal(r.code, 0, `fault ${fault}: no ${what}`);
  return JSON.parse(r.stdout);
}

function ready(fault, name, want) {
  const d = get(fault, ["deployment", name, "-n", NS], `Deployment ${name} in shop`);
  assert.equal(d.status?.readyReplicas ?? 0, want, `fault ${fault}: ${name} shows ${d.status?.readyReplicas ?? 0}/${want}`);
  return d;
}

test("fault 1: every new Pod is Pending", live, () => {
  needGuard();
  const w1 = get(1, ["node", "kc-c25-worker"], "node kc-c25-worker");
  assert.ok(!w1.spec?.unschedulable, "fault 1: kc-c25-worker is still cordoned");
  const w2 = get(1, ["node", "kc-c25-worker2"], "node kc-c25-worker2");
  assert.ok(!(w2.spec?.taints ?? []).some((t) => t.key === "maintenance"), "fault 1: kc-c25-worker2 still has the maintenance taint");
  const cp = get(1, ["node", "kc-c25-control-plane"], "node kc-c25-control-plane");
  assert.ok((cp.spec?.taints ?? []).some((t) => t.key === "node-role.kubernetes.io/control-plane"), "fault 1: the control plane's own taint is gone; it was correct, put it back");
  const cart = ready(1, "cart", 2);
  assert.ok(!(cart.spec.template.spec.tolerations ?? []).length, "fault 1: cart got a toleration; fix the nodes, not the app");
  checkEvidence(1);
});

async function callCart() {
  const pod = {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "probe", namespace: NS, labels: { "kc.lab": "25-5" } },
    spec: {
      restartPolicy: "Never",
      containers: [{
        name: "probe",
        image: "busybox:1.36",
        command: ["wget", "-q", "-T", "3", "-O", "/dev/null", "http://cart"],
        resources: { requests: { cpu: "10m", memory: "16Mi" }, limits: { cpu: "100m", memory: "32Mi" } },
      }],
    },
  };
  kubectlRun(["delete", "pod", "probe", "-n", NS, "--ignore-not-found", "--wait=true"]);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(pod) });
  try {
    for (let i = 0; i < 60; i += 1) {
      const phase = kubectlJson(["get", "pod", "probe", "-n", NS]).status?.phase;
      if (phase === "Succeeded") return true;
      if (phase === "Failed") return false;
      await sleep(1000);
    }
    return null;
  } finally {
    kubectlRun(["delete", "pod", "probe", "-n", NS, "--ignore-not-found", "--wait=false"]);
  }
}

test("fault 2: cart has endpoints, but calls to it are refused", live, async () => {
  needGuard();
  const s = get(2, ["service", "cart", "-n", NS], "Service cart in shop");
  const p = s.spec.ports?.[0] ?? {};
  assert.equal(p.port, 80, "fault 2: Service cart no longer listens on port 80");
  assert.ok(p.targetPort === 80 || p.targetPort === "80" || p.targetPort === "http", `fault 2: Service cart targets ${p.targetPort}, not the container's port 80`);
  const d = get(2, ["deployment", "cart", "-n", NS], "Deployment cart in shop");
  assert.ok((d.spec.template.spec.containers[0].ports ?? []).some((x) => x.containerPort === 80), "fault 2: the container port of cart changed; set it back to 80 and fix the Service");
  const slices = kubectlJson(["get", "endpointslices", "-n", NS, "-l", "kubernetes.io/service-name=cart"]).items;
  assert.ok(slices.some((x) => (x.ports ?? []).some((q) => q.port === 80)), "fault 2: the EndpointSlice of cart does not use port 80");
  assert.equal(await callCart(), true, "fault 2: a Pod in shop cannot get http://cart");
  checkEvidence(2);
});

test("fault 3: orders shows 0/2 and has no Pods at all", live, () => {
  needGuard();
  const q = get(3, ["resourcequota", "shop-quota", "-n", NS], "ResourceQuota shop-quota in shop: create it again as pods=12,requests.memory=2Gi,limits.memory=4Gi");
  assert.deepEqual(q.spec.hard, { pods: "12", "requests.memory": "2Gi", "limits.memory": "4Gi" }, "fault 3: shop-quota changed; it must stay");
  const d = get(3, ["deployment", "orders", "-n", NS], "Deployment orders in shop");
  const r = d.spec.template.spec.containers[0].resources ?? {};
  assert.deepEqual([r.requests?.memory, r.limits?.memory], ["64Mi", "128Mi"], "fault 3: orders does not set memory requests 64Mi and limits 128Mi");
  ready(3, "orders", 2);
  checkEvidence(3);
});

test("fault 4: payments shows 0/1 and has no Pods", live, () => {
  needGuard();
  get(4, ["serviceaccount", "payments-sa", "-n", NS], "ServiceAccount payments-sa in shop");
  const d = ready(4, "payments", 1);
  assert.equal(d.spec.template.spec.serviceAccountName, "payments-sa", "fault 4: payments no longer names payments-sa; it must keep its own ServiceAccount");
  checkEvidence(4);
});

test("fault 5: the reports Pod is Pending", live, () => {
  needGuard();
  const c = get(5, ["pvc", "reports-data", "-n", NS], "claim reports-data in shop");
  assert.equal(c.status?.phase, "Bound", "fault 5: reports-data is not Bound");
  assert.equal(c.spec.volumeName, "reports-pv", "fault 5: reports-data is not bound to reports-pv");
  assert.equal(c.spec.resources?.requests?.storage, "1Gi", "fault 5: reports-data must keep 1Gi");
  assert.equal(c.spec.storageClassName, "manual", "fault 5: reports-data does not name the class of reports-pv");
  ready(5, "reports", 1);
  checkEvidence(5);
});
