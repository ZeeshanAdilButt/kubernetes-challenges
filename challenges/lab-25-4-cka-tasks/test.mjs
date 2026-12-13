// Lab 25.4: the checks, one test per task.
//
//   node --test challenges/lab-25-4-cka-tasks/test.mjs
//
// The task tests read the live three-node cluster (after the context guard, kind-kc-c25 only).
// Task 6 also calls port 30080 on kc-c25-worker2 with docker exec. The file test reads
// answers/storage.yaml only.
//
// KC_STATIC_ONLY=1 skips the task tests (no cluster needed). KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { dockerExec, guard, kubectlJson, kubectlRun } from "../../toolkit/kube.js";
import { parseAll } from "../../toolkit/yaml.js";
import { MODULE, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)" } : {};

let guarded = false;
function needGuard() {
  if (!guarded) {
    guard(MODULE, { quiet: true });
    guarded = true;
  }
}

function get(task, args, what) {
  const r = kubectlRun(["get", ...args, "-o", "json"]);
  assert.equal(r.code, 0, `${task}: no ${what}`);
  return JSON.parse(r.stdout);
}

const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");

function storageDocs() {
  const f = path.join(labDir(), "answers", "storage.yaml");
  assert.ok(fs.existsSync(f), "task 4: answers/storage.yaml does not exist: write the PersistentVolume and the claim there");
  return parseAll(fs.readFileSync(f, "utf8")).filter(Boolean);
}

/** The five PersistentVolume fields and the claim's three, from objects (a file or the cluster). */
function checkStorage(task, pv, pvc) {
  assert.ok(pv, `${task}: no PersistentVolume reports-pv`);
  assert.equal(pv.spec?.capacity?.storage, "1Gi", `${task}: reports-pv is not 1Gi`);
  assert.deepEqual(pv.spec?.accessModes, ["ReadWriteOnce"], `${task}: reports-pv is not ReadWriteOnce`);
  assert.equal(pv.spec?.persistentVolumeReclaimPolicy, "Retain", `${task}: reports-pv does not Retain`);
  assert.equal(pv.spec?.storageClassName, "manual", `${task}: reports-pv is not of class manual`);
  assert.equal(pv.spec?.hostPath?.path, "/mnt/reports", `${task}: reports-pv has no hostPath /mnt/reports`);
  assert.ok(pvc, `${task}: no PersistentVolumeClaim reports-data in team-a`);
  assert.equal(pvc.metadata?.namespace ?? "team-a", "team-a", `${task}: the claim reports-data belongs in team-a`);
  assert.equal(pvc.spec?.resources?.requests?.storage, "500Mi", `${task}: reports-data does not ask for 500Mi`);
  assert.deepEqual(pvc.spec?.accessModes, ["ReadWriteOnce"], `${task}: reports-data is not ReadWriteOnce`);
  assert.equal(pvc.spec?.storageClassName, "manual", `${task}: reports-data does not name the class manual, so the default class standard applies`);
}

test("answers/storage.yaml: the PersistentVolume and the claim of task 4", () => {
  const docs = storageDocs();
  checkStorage("answers/storage.yaml", docs.find((d) => d.kind === "PersistentVolume" && d.metadata?.name === "reports-pv"), docs.find((d) => d.kind === "PersistentVolumeClaim" && d.metadata?.name === "reports-data"));
});

test("task 1: narrow access", live, () => {
  needGuard();
  const as = "--as=system:serviceaccount:team-a:deployer";
  const can = (...args) => kubectlRun(["auth", "can-i", ...args, as]).stdout.trim() === "yes";
  assert.ok(can("create", "deployments", "-n", "team-a"), "task 1: deployer cannot create deployments in team-a");
  assert.ok(can("update", "deployments", "-n", "team-a"), "task 1: deployer cannot update deployments in team-a");
  assert.ok(!can("delete", "deployments", "-n", "team-a"), "task 1: deployer can delete deployments in team-a");
  assert.ok(!can("create", "deployments", "-n", "default"), "task 1: deployer can create deployments in default: the grant is cluster wide");
  assert.ok(!can("get", "secrets", "-n", "team-a"), "task 1: deployer can read secrets in team-a");
  const rb = get("task 1", ["rolebinding", "deployer", "-n", "team-a"], "RoleBinding deployer in team-a");
  assert.deepEqual([rb.roleRef?.kind, rb.roleRef?.name], ["Role", "deployer"], "task 1: RoleBinding deployer does not refer to the Role deployer");
  assert.ok((rb.subjects ?? []).some((s) => s.kind === "ServiceAccount" && s.name === "deployer"), "task 1: RoleBinding deployer has no subject ServiceAccount deployer");
});

test("task 2: maintenance", live, () => {
  needGuard();
  const node = get("task 2", ["node", "kc-c25-worker"], "node kc-c25-worker");
  assert.equal(node.spec?.unschedulable, true, "task 2: kc-c25-worker is not cordoned");
  const shop = kubectlJson(["get", "pods", "-n", "default", "-l", "app=shop"]).items.filter((p) => !p.metadata.deletionTimestamp);
  assert.ok(!shop.some((p) => p.spec.nodeName === "kc-c25-worker"), "task 2: a shop Pod still runs on kc-c25-worker");
  const w2 = kubectlRun(["get", "node", "kc-c25-worker2", "-o", "json"]);
  const taintedW2 = w2.code === 0 && (JSON.parse(w2.stdout).spec?.taints ?? []).some((t) => t.key === "dedicated");
  const orderRule = taintedW2 && shop.some((p) => p.status?.phase === "Pending") ? ": do task 3 after tasks 2 and 5, or remove the taint and do it again" : "";
  assert.equal(shop.filter(isReady).length, 6, `task 2: shop does not have 6 ready Pods${orderRule}`);
  const agents = kubectlJson(["get", "pods", "-n", "default", "-l", "app=log-agent"]).items;
  assert.ok(agents.some((p) => p.spec.nodeName === "kc-c25-worker" && p.status?.phase === "Running"), "task 2: no log-agent Pod runs on kc-c25-worker");
});

test("task 3: a reserved node", live, () => {
  needGuard();
  const node = get("task 3", ["node", "kc-c25-worker2"], "node kc-c25-worker2");
  assert.ok((node.spec?.taints ?? []).some((t) => t.key === "dedicated" && t.value === "reports" && t.effect === "NoSchedule"), "task 3: kc-c25-worker2 has no taint dedicated=reports:NoSchedule");
  assert.equal(node.metadata.labels?.disk, "fast", "task 3: kc-c25-worker2 has no label disk=fast");
  const d = get("task 3", ["deployment", "reports", "-n", "team-a"], "Deployment reports in team-a");
  assert.ok((d.spec.template.spec.tolerations ?? []).some((t) => t.key === "dedicated"), "task 3: reports has no toleration for dedicated");
  const pods = kubectlJson(["get", "pods", "-n", "team-a", "-l", "app=reports"]).items.filter((p) => !p.metadata.deletionTimestamp);
  assert.ok(pods.length > 0 && pods.every((p) => p.spec.nodeName === "kc-c25-worker2"), "task 3: a reports Pod is not on kc-c25-worker2");
  assert.equal(d.status?.readyReplicas ?? 0, 1, "task 3: reports does not have 1 ready Pod");
});

test("task 4: storage", live, () => {
  needGuard();
  const pv = get("task 4", ["pv", "reports-pv"], "PersistentVolume reports-pv");
  const pvc = get("task 4", ["pvc", "reports-data", "-n", "team-a"], "PersistentVolumeClaim reports-data in team-a");
  checkStorage("task 4", pv, pvc);
  assert.equal(pvc.status?.phase, "Bound", "task 4: reports-data is not Bound");
  assert.equal(pvc.spec?.volumeName, "reports-pv", "task 4: reports-data is not bound to reports-pv");
  const docs = storageDocs();
  assert.ok(docs.some((d) => d.kind === "PersistentVolume") && docs.some((d) => d.kind === "PersistentVolumeClaim"), "task 4: answers/storage.yaml should hold both the PersistentVolume and the claim");
});

test("task 5: undo a bad release", live, () => {
  needGuard();
  const d = get("task 5", ["deployment", "api", "-n", "team-a"], "Deployment api in team-a");
  assert.equal(d.spec.template.spec.containers[0].image, "nginx:1.27", `task 5: api runs ${d.spec.template.spec.containers[0].image}, not nginx:1.27`);
  assert.ok(Number(d.metadata.annotations?.["deployment.kubernetes.io/revision"] ?? 0) >= 3, "task 5: api's revision is below 3: roll back with kubectl rollout undo");
  assert.equal(d.spec.replicas, 3, "task 5: api does not run 3 replicas");
  const pending = kubectlJson(["get", "pods", "-n", "team-a", "-l", "app=api"]).items.some((p) => p.status?.phase === "Pending");
  const w2 = kubectlRun(["get", "node", "kc-c25-worker2", "-o", "json"]);
  const taintedW2 = w2.code === 0 && (JSON.parse(w2.stdout).spec?.taints ?? []).some((t) => t.key === "dedicated");
  const orderRule = pending && taintedW2 ? ": do task 3 after tasks 2 and 5, or remove the taint and do it again" : "";
  assert.ok(d.status?.readyReplicas === 3 && d.status?.updatedReplicas === 3, `task 5: api does not have 3 ready, updated replicas${orderRule}`);
});

test("task 6: a door from outside", live, () => {
  needGuard();
  const s = get("task 6", ["service", "api", "-n", "team-a"], "Service api in team-a");
  assert.equal(s.spec.type, "NodePort", "task 6: Service api is not a NodePort");
  const p = s.spec.ports?.[0] ?? {};
  assert.ok(p.port === 80 && Number(p.targetPort) === 80, "task 6: Service api does not map port 80 to target port 80");
  assert.equal(p.nodePort, 30080, `task 6: Service api's node port is ${p.nodePort}, not 30080`);
  const slices = kubectlJson(["get", "endpointslices", "-n", "team-a", "-l", "kubernetes.io/service-name=api"]).items;
  const ready = slices.reduce((n, x) => n + (x.endpoints ?? []).filter((e) => e.conditions?.ready !== false).reduce((a, e) => a + (e.addresses ?? []).length, 0), 0);
  assert.equal(ready, 3, `task 6: Service api lists ${ready} ready endpoints, not 3`);
  const r = dockerExec("kc-c25-worker2", ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "http://localhost:30080"], { allowFail: true });
  assert.equal(r.stdout.trim(), "200", `task 6: http://localhost:30080 on kc-c25-worker2 answered ${r.stdout.trim() || "nothing"}`);
});
