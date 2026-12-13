// run.mjs: challenge 18 part 4. Asks kubectl auth can-i as the tenant developer (dana in
// tenant-b-devs), reads the Pod Security label, dry-runs a privileged Pod, reads the quota
// and the LimitRange, and probes the shop Service from tenant-a and from inside tenant-b.
//
//   node challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/run.mjs
//
// The privileged Pod is only dry-run. Probes run one at a time. Writes the c18.p4 facts.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { TENANT, canI } from "../lib.mjs";
import { probe } from "./probe.mjs";

guard(18);

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = TENANT.ns;
const SHOP = "shop.tenant-b.svc.cluster.local:8080";

function stop(message) {
  console.error(`run.mjs: ${message}`);
  process.exit(1);
}

function getJson(args) {
  const r = kubectlRun([...args, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
}

// 1. The tenant and its workload must be there.
const ns = getJson(["get", "namespace", NS]);
if (!ns) stop("namespace tenant-b is missing: kubectl apply -f tenant.yaml");
const shop = getJson(["get", "deployment", "shop", "-n", NS]);
if (!shop) stop("Deployment shop is missing in tenant-b: kubectl apply -f workload.yaml");
if (!(shop.status?.conditions ?? []).some((c) => c.type === "Available" && c.status === "True")) stop("Deployment shop is not Available yet: kubectl rollout status deployment/shop -n tenant-b");

// 2. What the tenant developer may do.
const QUESTIONS = [
  { fact: "can_create_deployments", verb: "create", resource: "deployments", ns: NS },
  { fact: "can_delete_networkpolicies", verb: "delete", resource: "networkpolicies", ns: NS },
  { fact: "can_update_resourcequotas", verb: "update", resource: "resourcequotas", ns: NS },
  { fact: "can_create_rolebindings", verb: "create", resource: "rolebindings", ns: NS },
  { fact: "can_list_pods_tenant_a", verb: "list", resource: "pods", ns: "tenant-a" },
  { fact: "can_get_secrets_tenant_a", verb: "get", resource: "secrets", ns: "tenant-a" },
  { fact: "can_read_own_netpol", verb: "get", resource: "networkpolicies", ns: NS },
  { fact: null, verb: "get", resource: "resourcequotas", ns: NS },
];
const facts = {};
console.log(`as ${TENANT.user} in ${TENANT.group}:`);
for (const q of QUESTIONS) {
  const answer = canI(q.verb, q.resource, q.ns);
  if (q.fact) facts[`c18.p4.${q.fact}`] = answer;
  console.log(`  ${`${q.verb} ${q.resource} in ${q.ns}`.padEnd(34)} ${answer}`);
}

// 3. Pod Security.
const enforce = ns.metadata?.labels?.["pod-security.kubernetes.io/enforce"] ?? "";
const dry = kubectlRun(["apply", "--dry-run=server", "-f", path.join(here, "privileged.yaml"), "-n", NS]);
const refused = dry.code !== 0 && /violates PodSecurity/.test(`${dry.stderr}${dry.stdout}`);
console.log(`Pod Security enforce: ${enforce || "(no label)"}   privileged Pod: ${refused ? "refused" : dry.code === 0 ? "admitted" : "failed for another reason"}`);

// 4. Quota and LimitRange.
const quota = getJson(["get", "resourcequota", "tenant-b-quota", "-n", NS]);
const hard = quota?.spec?.hard ?? {};
const lr = getJson(["get", "limitrange", "tenant-b-defaults", "-n", NS]);
const defaultCpu = (lr?.spec?.limits ?? []).find((l) => l.type === "Container")?.default?.cpu ?? "";
console.log(quota ? `quota: ${Object.entries(hard).map(([k, v]) => `${k} ${v}`).join(", ")}` : "quota: tenant-b-quota is missing (kubectl apply -f quota.yaml)");
console.log(lr ? `LimitRange default cpu: ${defaultCpu}` : "LimitRange tenant-b-defaults is missing (kubectl apply -f quota.yaml)");

// 5. Two probes, one at a time.
const fromA = await probe({ from: "tenant-a/neighbour", to: SHOP });
console.log(`probe tenant-a -> shop.tenant-b:8080   ${fromA.result}`);
const fromB = await probe({ from: "tenant-b/probe", to: SHOP });
console.log(`probe tenant-b -> shop.tenant-b:8080   ${fromB.result}`);

// 6. Facts.
writeFacts({
  ...facts,
  "c18.p4.psa_enforce": enforce,
  "c18.p4.privileged_refused": refused,
  "c18.p4.quota_hard": hard,
  "c18.p4.limitrange_default_cpu": defaultCpu,
  "c18.p4.from_tenant_a": fromA.result,
  "c18.p4.from_tenant_b": fromB.result,
});
console.log("facts: c18.p4 written (node toolkit/facts.js c18.p4)");
