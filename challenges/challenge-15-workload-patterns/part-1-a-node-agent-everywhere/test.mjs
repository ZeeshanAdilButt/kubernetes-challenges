// test.mjs: challenge 15 part 1. Run: node --test challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c15" : false;

const rel = "challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere";
const runCmd = `node ${rel}/run.mjs`;

// ---------------------------------------------------------------------------
// Toleration matching, by the rules of the Kubernetes taints and tolerations page.

/** True when one toleration tolerates one taint ({ key, value, effect }). */
export function tolerates(tol, taint) {
  if (tol.effect && tol.effect !== taint.effect) return false;
  const op = tol.operator ?? "Equal";
  if (!tol.key) return op === "Exists";
  if (tol.key !== taint.key) return false;
  if (op === "Exists") return true;
  if (op === "Equal") return String(tol.value ?? "") === String(taint.value ?? "");
  return false;
}

const CONTROL_PLANE = { key: "node-role.kubernetes.io/control-plane", effect: "NoSchedule" };
const CHECKOUT = { key: "dedicated", value: "checkout", effect: "NoSchedule" };

test("logic: tolerates() follows the matching rules", () => {
  assert.equal(tolerates({ key: "node-role.kubernetes.io/control-plane", operator: "Exists", effect: "NoSchedule" }, CONTROL_PLANE), true);
  assert.equal(tolerates({ key: "dedicated", operator: "Equal", value: "checkout", effect: "NoSchedule" }, CHECKOUT), true);
  assert.equal(tolerates({ key: "dedicated", value: "checkout" }, CHECKOUT), true, "Equal is the default operator, and no effect matches every effect");
  assert.equal(tolerates({ key: "dedicated", operator: "Equal", value: "reports", effect: "NoSchedule" }, CHECKOUT), false);
  assert.equal(tolerates({ key: "dedicated", operator: "Exists", effect: "NoExecute" }, CHECKOUT), false);
  assert.equal(tolerates({ operator: "Exists" }, CHECKOUT), true, "Exists with no key tolerates every taint");
  assert.equal(tolerates({ operator: "Exists" }, CONTROL_PLANE), true);
  assert.equal(tolerates({ key: "", operator: "Equal" }, CHECKOUT), false);
  assert.equal(tolerates({ key: "node-role.kubernetes.io/master", operator: "Exists" }, CONTROL_PLANE), false);
});

// ---------------------------------------------------------------------------
// Static checks of node-agent.yaml

function agent() {
  const docs = readYamlAll(file("node-agent.yaml"));
  const ds = docs.find((d) => d?.kind === "DaemonSet" && d?.metadata?.name === "node-agent");
  assert.ok(ds, "node-agent.yaml has no DaemonSet named node-agent");
  return ds;
}

test("files: node-agent.yaml is a DaemonSet with no replicas", () => {
  const ds = agent();
  assert.equal(ds.spec?.replicas, undefined, "node-agent sets spec.replicas: a DaemonSet has none, it runs one Pod per eligible node");
  assert.equal(ds.spec?.template?.metadata?.labels?.app, "node-agent", "the Pod template must keep the label app: node-agent");
});

const tolerations = () => agent().spec?.template?.spec?.tolerations ?? [];

test("files: node-agent tolerates the control-plane taint", () => {
  assert.ok(
    tolerations().some((t) => tolerates(t, CONTROL_PLANE)),
    "node-agent has no toleration for node-role.kubernetes.io/control-plane:NoSchedule, so the control plane is not eligible",
  );
});

test("files: node-agent tolerates the checkout reservation", () => {
  assert.ok(
    tolerations().some((t) => tolerates(t, CHECKOUT)),
    "node-agent has no toleration for dedicated=checkout:NoSchedule, so kc-c15-worker2 is not eligible",
  );
});

test("files: the hostPath /var/log/pods is mounted read-only", () => {
  const spec = agent().spec.template.spec;
  const vol = (spec.volumes ?? []).find((v) => v.hostPath?.path === "/var/log/pods");
  assert.ok(vol, "node-agent has no hostPath volume for /var/log/pods: the agent reads the node's Pod logs from it");
  const mounts = (spec.containers ?? []).flatMap((c) => c.volumeMounts ?? []).filter((m) => m.name === vol.name);
  assert.ok(mounts.length > 0, `the volume ${vol.name} is not mounted in any container`);
  for (const m of mounts) assert.equal(m.readOnly, true, `the hostPath ${vol.name} is mounted at ${m.mountPath} without readOnly: true; an agent on every node must not write to the node`);
});

test("files: every container sets requests and limits", () => {
  for (const c of agent().spec.template.spec.containers ?? []) {
    for (const k of ["requests", "limits"]) {
      for (const r of ["cpu", "memory"]) {
        assert.ok(c.resources?.[k]?.[r], `container ${c.name} has no resources.${k}.${r}: every Pod in this course sets requests and limits`);
      }
    }
  }
});

test("files: prediction.json has a number in agent_pods", () => {
  const p = file("prediction.json");
  assert.ok(fs.existsSync(p), "prediction.json is missing: write { \"agent_pods\": <your guess> } in the part folder");
  const guess = JSON.parse(fs.readFileSync(p, "utf8"));
  assert.equal(typeof guess.agent_pods, "number", "prediction.json: agent_pods is not a number; write how many agent Pods you expect, then commit it before you apply");
});

// ---------------------------------------------------------------------------
// Git: the guess was committed before node-agent.yaml changed.

function git(args) {
  return spawnSync("git", args, { cwd: here, encoding: "utf8" });
}
function gitSkipReason() {
  if (filesOnly) return "KC_FILES_ONLY=1: needs git history";
  if (process.env.KC_PART_DIR) return "KC_PART_DIR is set: the git history belongs to the part folder, not to the folder checked";
  const r = git(["rev-parse", "--is-inside-work-tree"]);
  if (r.error || r.status !== 0 || r.stdout.trim() !== "true") return "git is not usable here (not installed, or not a repository): commit check skipped";
  return false;
}
const gitSkip = gitSkipReason();

test("git: prediction.json was committed before node-agent.yaml changed", { skip: gitSkip }, () => {
  const commits = (name) => git(["log", "--format=%H", "--", name]).stdout.split("\n").filter(Boolean).reverse(); // oldest first
  const guessCommit = commits("prediction.json").find((c) => {
    const r = git(["show", `${c}:./prediction.json`]);
    try {
      return r.status === 0 && typeof JSON.parse(r.stdout).agent_pods === "number";
    } catch {
      return false;
    }
  });
  assert.ok(
    guessCommit,
    `no commit holds a number in prediction.json: git add ${rel}/prediction.json && git commit -m "Challenge 15 part 1: my guess"`,
  );
  const changes = commits("node-agent.yaml").slice(1); // the first commit added the starter
  if (changes.length === 0) return; // the fix is not committed yet: the guess came first
  const firstChange = changes[0];
  const before = guessCommit !== firstChange && git(["merge-base", "--is-ancestor", guessCommit, firstChange]).status === 0;
  assert.ok(
    before,
    `prediction.json was committed in ${guessCommit.slice(0, 7)}, which is not before ${firstChange.slice(0, 7)}, the first commit that changed node-agent.yaml: the guess must be committed before the fix`,
  );
});

// ---------------------------------------------------------------------------
// Facts from run.mjs

function fact(name) {
  const facts = readFacts();
  assert.ok(name in facts && facts[name] !== null, `${name} is missing: run ${runCmd}`);
  return facts[name];
}

test("facts: the cluster has three nodes", { skip: needsRun }, () => {
  assert.equal(fact("c15.p1.node_count"), 3, "c15.p1.node_count is not 3: make the cluster with node toolkit/cluster.mjs create kc-c15 --nodes 3");
});

test("facts: the control (no tolerations) is desired on one node", { skip: needsRun }, () => {
  assert.equal(fact("c15.p1.control_desired"), 1, "c15.p1.control_desired is not 1: is kc-c15-worker2 tainted dedicated=checkout:NoSchedule?");
});

test("facts: your agent is desired and ready on all three nodes", { skip: needsRun }, () => {
  assert.equal(fact("c15.p1.yours_desired"), 3, "c15.p1.yours_desired is not 3: a node is still not eligible; compare your tolerations with kubectl describe node");
  assert.equal(fact("c15.p1.yours_ready"), 3, "c15.p1.yours_ready is not 3: an agent Pod is not ready; read kubectl get pods -l app=node-agent -o wide");
});

test("facts: the rollout kept at most one agent per node", { skip: needsRun }, () => {
  assert.ok(fact("c15.p1.max_agent_pods_per_node") <= 1, "c15.p1.max_agent_pods_per_node is above 1: keep updateStrategy RollingUpdate with maxUnavailable: 1 and no maxSurge");
  assert.ok(fact("c15.p1.rollout_s") > 0, `c15.p1.rollout_s is not above 0: run ${runCmd} again and let the rollout finish`);
});

