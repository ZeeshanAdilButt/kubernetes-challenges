// Lab 25.3: the checks, one test per task.
//
//   node --test challenges/lab-25-3-ckad-tasks/test.mjs
//
// The task tests read the live cluster in the namespace ckad (after the context guard,
// kind-kc-c25 only) and your files in answers/. Task 6 also sends real traffic through your
// NetworkPolicy from two short-lived busybox Pods. The file tests read answers/ only.
//
// KC_STATIC_ONLY=1 skips the task tests (no cluster needed). KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard, kubectl, kubectlJson, kubectlRun, sleep } from "../../toolkit/kube.js";
import { parseAll } from "../../toolkit/yaml.js";
import { MODULE, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)" } : {};
const NS = "ckad";

function answer(name) {
  const f = path.join(labDir(), "answers", name);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
}

function answerDoc(name, kind) {
  const text = answer(name);
  assert.ok(text !== null, `answers/${name} does not exist: keep the file the task asks for`);
  const d = parseAll(text).find((x) => x?.kind === kind);
  assert.ok(d, `answers/${name} holds no ${kind}`);
  return d;
}

function get(task, kind, name) {
  const r = kubectlRun(["get", kind, name, "-n", NS, "-o", "json"]);
  assert.equal(r.code, 0, `${task}: no ${kind} ${name} in namespace ckad`);
  return JSON.parse(r.stdout);
}

let guarded = false;
function needGuard() {
  if (!guarded) {
    guard(MODULE, { quiet: true });
    guarded = true;
  }
}

const envNamed = (c, n) => (c.env ?? []).find((e) => e.name === n);

// ---------------------------------------------------------------------------
// The files

test("answers/cleanup.yaml: the CronJob of task 4, kept as a file", () => {
  const c = answerDoc("cleanup.yaml", "CronJob");
  assert.equal(c.spec?.concurrencyPolicy, "Forbid", "answers/cleanup.yaml: the CronJob has no concurrency policy that skips a run while one is running");
});

test("answers/checker.yaml: the Pod of task 5, kept as a file", () => {
  const p = answerDoc("checker.yaml", "Pod");
  assert.equal(p.spec?.serviceAccountName, "checker", "answers/checker.yaml: the Pod does not run as the ServiceAccount checker");
  assert.ok(p.spec?.containers?.[0]?.readinessProbe, "answers/checker.yaml: the container has no readinessProbe");
});

test("answers/netpol.yaml: the NetworkPolicy of task 6, kept as a file", () => {
  const n = answerDoc("netpol.yaml", "NetworkPolicy");
  assert.equal(n.metadata?.name, "web-from-frontend", "answers/netpol.yaml: name the policy web-from-frontend");
});

// ---------------------------------------------------------------------------
// The tasks, on the cluster

test("task 1: a Deployment and its Service", live, () => {
  needGuard();
  const d = get("task 1", "deployment", "web");
  const c = d.spec.template.spec.containers[0];
  // Task 3 moves web to nginx:1.28 later, so either tag passes here.
  assert.ok(["nginx:1.27", "nginx:1.28"].includes(c.image), "task 1: the image of web is not nginx:1.27");
  assert.equal(d.spec.replicas, 3, `task 1: web has ${d.spec.replicas} replicas, not 3`);
  assert.ok((c.ports ?? []).some((p) => p.containerPort === 80), "task 1: web has no container port 80");
  assert.equal(d.status?.readyReplicas ?? 0, 3, `task 1: web has ${d.status?.readyReplicas ?? 0} ready replicas, not 3`);
  const s = get("task 1", "service", "web");
  assert.equal(s.spec.type, "ClusterIP", "task 1: Service web is not ClusterIP");
  assert.ok(s.spec.ports?.[0]?.port === 80 && (s.spec.ports[0].targetPort === 80 || s.spec.ports[0].targetPort === "80"), "task 1: Service web does not map port 80 to target port 80");
  const slices = kubectlJson(["get", "endpointslices", "-n", NS, "-l", "kubernetes.io/service-name=web"]).items;
  const ready = slices.reduce((n, x) => n + (x.endpoints ?? []).filter((e) => e.conditions?.ready !== false).reduce((a, e) => a + (e.addresses ?? []).length, 0), 0);
  assert.equal(ready, 3, `task 1: Service web lists ${ready} ready endpoints, not 3`);
});

test("task 2: settings and a token", live, () => {
  needGuard();
  const cm = get("task 2", "configmap", "web-config");
  assert.equal(cm.data?.MODE, "shop", "task 2: ConfigMap web-config has no MODE=shop");
  const sec = get("task 2", "secret", "web-secret");
  assert.equal(Buffer.from(sec.data?.API_TOKEN ?? "", "base64").toString(), "lab-token-123", "task 2: Secret web-secret has no API_TOKEN=lab-token-123");
  const d = get("task 2", "deployment", "web");
  const c = d.spec.template.spec.containers[0];
  assert.equal(envNamed(c, "MODE")?.valueFrom?.configMapKeyRef?.name, "web-config", "task 2: web reads no MODE from the ConfigMap web-config");
  assert.equal(envNamed(c, "API_TOKEN")?.valueFrom?.secretKeyRef?.name, "web-secret", "task 2: web reads no API_TOKEN from the Secret web-secret");
  assert.ok(d.status?.updatedReplicas === 3 && d.status?.readyReplicas === 3, "task 2: the rollout of web has not finished with 3 ready replicas");
});

test("task 3: size and version", live, () => {
  needGuard();
  const d = get("task 3", "deployment", "web");
  const c = d.spec.template.spec.containers.find((x) => x.name === "nginx") ?? d.spec.template.spec.containers[0];
  const r = c.resources ?? {};
  assert.deepEqual([r.requests?.cpu, r.requests?.memory], ["100m", "64Mi"], "task 3: web's requests are not cpu=100m,memory=64Mi");
  assert.deepEqual([r.limits?.cpu, r.limits?.memory], ["200m", "128Mi"], "task 3: web's limits are not cpu=200m,memory=128Mi");
  assert.equal(c.image, "nginx:1.28", "task 3: web does not run nginx:1.28");
  assert.ok(Number(d.metadata.annotations?.["deployment.kubernetes.io/revision"] ?? 0) > 1, "task 3: web's revision is not above 1: change the same Deployment");
  assert.ok(envNamed(c, "MODE"), "task 3: MODE is gone from web");
  const s = d.status ?? {};
  assert.ok(s.updatedReplicas === d.spec.replicas && s.readyReplicas === d.spec.replicas && s.observedGeneration >= d.metadata.generation, "task 3: the rollout of web has not finished");
});

test("task 4: a CronJob that never overlaps", live, () => {
  needGuard();
  const cj = get("task 4", "cronjob", "cleanup");
  assert.equal(cj.spec.schedule, "*/15 * * * *", "task 4: cleanup does not run on */15 * * * *");
  const c = cj.spec.jobTemplate.spec.template.spec.containers[0];
  assert.equal(c.image, "busybox:1.36", "task 4: cleanup does not run busybox:1.36");
  assert.deepEqual(c.command ?? c.args, ["date"], "task 4: cleanup does not run the command date");
  assert.equal(cj.spec.concurrencyPolicy, "Forbid", "task 4: cleanup lets runs overlap");
  const text = answer("cleanup.yaml") ?? "";
  assert.ok(/kind:\s*CronJob/.test(text) && /concurrencyPolicy/.test(text), "task 4: answers/cleanup.yaml does not hold the CronJob with its concurrencyPolicy");
});

test("task 5: a Pod from a generated file", live, () => {
  needGuard();
  const p = get("task 5", "pod", "checker");
  assert.equal(p.spec.serviceAccountName, "checker", "task 5: checker does not run as the ServiceAccount checker");
  const c = p.spec.containers[0];
  assert.ok(c.readinessProbe?.httpGet?.path === "/" && Number(c.readinessProbe.httpGet.port) === 80, "task 5: checker has no HTTP readiness probe on / port 80");
  assert.equal(c.securityContext?.allowPrivilegeEscalation, false, "task 5: checker does not forbid privilege escalation");
  assert.equal(c.image, "nginx:1.27", "task 5: checker does not run nginx:1.27");
  assert.ok((p.status?.conditions ?? []).some((x) => x.type === "Ready" && x.status === "True"), "task 5: checker is not Ready");
  const text = answer("checker.yaml") ?? "";
  assert.ok(/readinessProbe/.test(text) && /serviceAccountName/.test(text), "task 5: answers/checker.yaml does not hold the probe and the serviceAccountName");
});

function probePod(name, labels) {
  return {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name, namespace: NS, labels: { "kc.lab": "25-3", ...labels } },
    spec: {
      restartPolicy: "Never",
      containers: [{
        name: "probe",
        image: "busybox:1.36",
        command: ["wget", "-q", "-T", "3", "-O", "/dev/null", "http://web"],
        resources: { requests: { cpu: "10m", memory: "16Mi" }, limits: { cpu: "100m", memory: "32Mi" } },
      }],
    },
  };
}

async function probe(name, labels) {
  kubectlRun(["delete", "pod", name, "-n", NS, "--ignore-not-found", "--wait=true"]);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(probePod(name, labels)) });
  try {
    for (let i = 0; i < 60; i += 1) {
      const phase = kubectlJson(["get", "pod", name, "-n", NS]).status?.phase;
      if (phase === "Succeeded") return true;
      if (phase === "Failed") return false;
      await sleep(1000);
    }
    return null;
  } finally {
    kubectlRun(["delete", "pod", name, "-n", NS, "--ignore-not-found", "--wait=false"]);
  }
}

test("task 6: a fence", live, async () => {
  needGuard();
  const n = get("task 6", "networkpolicy", "web-from-frontend");
  assert.deepEqual(n.spec.podSelector?.matchLabels, { app: "web" }, "task 6: the policy does not select app=web");
  assert.deepEqual(n.spec.policyTypes, ["Ingress"], "task 6: the policy types are not [Ingress]");
  const rules = n.spec.ingress ?? [];
  assert.equal(rules.length, 1, "task 6: the policy should have one ingress rule");
  assert.deepEqual(rules[0].from?.map((f) => f.podSelector?.matchLabels ?? null), [{ role: "frontend" }], "task 6: the rule does not allow exactly one source, podSelector role=frontend");
  const ports = rules[0].ports ?? [];
  assert.ok(ports.length === 1 && (ports[0].protocol ?? "TCP") === "TCP" && Number(ports[0].port) === 80, "task 6: the rule does not allow TCP port 80");
  const front = await probe("probe-frontend", { role: "frontend" });
  assert.equal(front, true, "task 6: a Pod labelled role=frontend cannot reach http://web");
  const other = await probe("probe-other", {});
  assert.equal(other, false, "task 6: a Pod without role=frontend can still reach http://web");
});
