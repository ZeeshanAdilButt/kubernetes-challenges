// Lab 23.2: lock down a namespace. The measurement.
//
//   node challenges/lab-23-2-lock-down-a-namespace/run.mjs [--record]
//
// The context guard first (kind-kc-c23 only). Then, reading only object state and kubectl auth
// can-i answers (never a token, never a Secret value):
//   1. the can-i questions for kapra:default, kapra:daftar-api and kapra:kapra-deployer;
//   2. ClusterRoleBindings that name a subject in kapra;
//   3. the apps' ServiceAccounts, automount and token volumes;
//   4. the Pod Security labels, a plain Pod's dry run, and the ready replicas;
//   5. a restart of daftar-api, then the probes, one at a time;
//   6. the NetworkPolicies in kapra against the files in policies/.
// Writes the l23.2 facts; with --record also results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";

export const LAB = "23.2";
export const MODULE = 23;
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** The can-i questions: [fact, ServiceAccount, args, goal]. */
export const QUESTIONS = [
  ["default_list_secrets_all_ns", "default", ["list", "secrets", "--all-namespaces"], false],
  ["default_list_pods_all_ns", "default", ["list", "pods", "--all-namespaces"], false],
  ["api_get_secrets", "daftar-api", ["get", "secrets", "-n", "kapra"], false],
  ["api_list_pods", "daftar-api", ["list", "pods", "-n", "kapra"], false],
  ["deployer_patch_deployments", "kapra-deployer", ["patch", "deployments.apps", "-n", "kapra"], true],
  ["deployer_list_pods", "kapra-deployer", ["list", "pods", "-n", "kapra"], true],
  ["deployer_get_secrets", "kapra-deployer", ["get", "secrets", "-n", "kapra"], false],
  ["deployer_delete_networkpolicies", "kapra-deployer", ["delete", "networkpolicies", "-n", "kapra"], false],
  ["deployer_create_rolebindings", "kapra-deployer", ["create", "rolebindings", "-n", "kapra"], false],
  ["deployer_patch_pods", "kapra-deployer", ["patch", "pods", "-n", "kapra"], false],
  ["deployer_patch_deployments_default", "kapra-deployer", ["patch", "deployments.apps", "-n", "default"], false],
];

/** The probes: [fact, from, target]. */
export const PROBES = [
  ["web_dns", "kapra/daftar-web", { lookup: "daftar-api.kapra.svc.cluster.local" }],
  ["web_items_status", "kapra/daftar-web", { http: "daftar-api.kapra.svc.cluster.local:8080/items" }],
  ["api_to_postgres", "kapra/daftar-api", { to: "postgres.kapra-data.svc.cluster.local:5432" }],
  ["web_to_postgres", "kapra/daftar-web", { to: "postgres.kapra-data.svc.cluster.local:5432" }],
  ["intruder_dns", "kapra/intruder", { lookup: "daftar-api.kapra.svc.cluster.local" }],
  ["intruder_to_api", "kapra/intruder", { to: "daftar-api.kapra.svc.cluster.local:8080" }],
  ["intruder_to_postgres", "kapra/intruder", { to: "postgres.kapra-data.svc.cluster.local:5432" }],
  ["outsider_to_api", "default/outsider", { to: "daftar-api.kapra.svc.cluster.local:8080" }],
  ["outsider_to_postgres", "default/outsider", { to: "postgres.kapra-data.svc.cluster.local:5432" }],
];

/** True when a subject is a ServiceAccount in kapra or the group of all of them. */
export function namesKapra(subject) {
  if (subject.kind === "ServiceAccount" && subject.namespace === "kapra") return true;
  return subject.kind === "Group" && subject.name === "system:serviceaccounts:kapra";
}

/** True when a Pod has a projected serviceAccountToken volume. */
export function hasTokenVolume(pod) {
  return (pod.spec?.volumes ?? []).some((v) => (v.projected?.sources ?? []).some((s) => s.serviceAccountToken));
}

/** The NetworkPolicies of policies/ as { name: spec }. */
export function policyFiles(dir = labDir()) {
  const out = {};
  const d = path.join(dir, "policies");
  for (const f of fs.readdirSync(d).filter((n) => /\.ya?ml$/.test(n)).sort()) {
    for (const doc of parseAll(fs.readFileSync(path.join(d, f), "utf8"))) {
      if (doc?.kind === "NetworkPolicy") out[doc.metadata.name] = { file: f, spec: doc.spec };
    }
  }
  return out;
}

/** Deep equal for plain JSON values, ignoring key order. */
export function sameJson(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return sameJson(ka, kb) && ka.every((k) => sameJson(a[k], b[k]));
  }
  return a === b;
}

/** The live spec, without the fields the API server fills in that a file may leave out. */
function normalizeLive(spec) {
  const s = JSON.parse(JSON.stringify(spec));
  for (const dir of ["ingress", "egress"]) for (const rule of s[dir] ?? []) for (const p of rule.ports ?? []) if (p.protocol === undefined) p.protocol = "TCP";
  if (s.podSelector && Object.keys(s.podSelector).length === 0) s.podSelector = {};
  return s;
}

function normalizeFile(spec) {
  const s = normalizeLive(spec ?? {});
  for (const dir of ["ingress", "egress"]) if (Array.isArray(s[dir]) && s[dir].length === 0) delete s[dir];
  return s;
}

function canI(sa, args) {
  const full = ["auth", "can-i", ...args, `--as=system:serviceaccount:kapra:${sa}`];
  const r = kubectlRun(full);
  const out = r.stdout.trim();
  if (out === "yes") return true;
  if (out === "no") return false;
  throw new Error(`kubectl ${full.join(" ")} answered ${JSON.stringify((r.stdout + r.stderr).trim())}`);
}

export async function main(argv) {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE, { quiet: true });
  say("context kind-kc-c23: ok");
  if (kubectlRun(["get", "namespace", "kapra"]).code !== 0 || kubectlRun(["get", "deployment", "daftar-api", "-n", "kapra"]).code !== 0) {
    say("apply the lab's files first");
    process.exitCode = 1;
    return;
  }
  const { probe } = await import("./probe.mjs");
  const facts = {};
  const goal = (v, g) => (v === g ? "ok" : `goal ${JSON.stringify(g)}`);

  for (const [name, sa, args, want] of QUESTIONS) {
    const v = canI(sa, args);
    facts[`${P}.${name}`] = v;
    say(`can-i ${args.join(" ")} as kapra:${sa}: ${v ? "yes" : "no"}   (${goal(v, want)})`);
  }

  const crbs = kubectlJson(["get", "clusterrolebindings"]).items;
  const wide = crbs.filter((b) => (b.subjects ?? []).some(namesKapra));
  facts[`${P}.wide_bindings_to_kapra`] = wide.length;
  say(`ClusterRoleBindings naming kapra: ${wide.length}${wide.length ? ` (${wide.map((b) => b.metadata.name).join(", ")})` : ""}   (${goal(wide.length, 0)})`);

  let tokens = 0;
  for (const app of ["daftar-api", "daftar-web"]) {
    const short = app === "daftar-api" ? "api" : "web";
    const sa = kubectlRun(["get", "serviceaccount", app, "-n", "kapra", "-o", "json"]);
    const automount = sa.code === 0 ? JSON.parse(sa.stdout).automountServiceAccountToken !== false : true;
    const d = kubectlJson(["get", "deployment", app, "-n", "kapra"]);
    facts[`${P}.${short}_service_account`] = d.spec.template.spec.serviceAccountName ?? "default";
    facts[`${P}.${short}_automount`] = automount;
    facts[`${P}.${short}_ready`] = d.status?.readyReplicas ?? 0;
    const pods = kubectlJson(["get", "pods", "-n", "kapra", "-l", `app=${app}`]).items.filter((p) => (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"));
    tokens += pods.filter(hasTokenVolume).length;
    say(`${app}: ServiceAccount ${facts[`${P}.${short}_service_account`]}, automount ${automount}, ready ${facts[`${P}.${short}_ready`]}`);
  }
  facts[`${P}.token_volumes`] = tokens;
  say(`ready Pods with a token volume: ${tokens}   (${goal(tokens, 0)})`);

  for (const [ns, short] of [["kapra", "kapra"], ["kapra-data", "kapra_data"]]) {
    const labels = kubectlJson(["get", "namespace", ns]).metadata.labels ?? {};
    facts[`${P}.${short}_enforce`] = labels["pod-security.kubernetes.io/enforce"] ?? null;
    say(`namespace ${ns}: enforce ${facts[`${P}.${short}_enforce`]}`);
  }
  const plain = kubectlRun(["run", "l23-plain", "--image=daftar-api:1.0.0", "-n", "kapra", "--dry-run=server"]);
  facts[`${P}.plain_pod_admitted`] = plain.code === 0;
  say(`a plain Pod (dry run): ${plain.code === 0 ? "admitted" : "refused"}   (${goal(plain.code === 0, false)})`);

  kubectl(["rollout", "restart", "deployment/daftar-api", "-n", "kapra"]);
  kubectl(["rollout", "status", "deployment/daftar-api", "-n", "kapra", "--timeout=180s"]);
  facts[`${P}.api_ready`] = kubectlJson(["get", "deployment", "daftar-api", "-n", "kapra"]).status?.readyReplicas ?? 0;
  say("restarted daftar-api, so it opens its connections under the current policies");

  let blockedError = null;
  try {
    for (const [name, from, target] of PROBES) {
      const r = await probe({ from, ...target, quiet: true });
      const value = name === "web_items_status" ? (r.result === "allowed" ? r.httpStatus : "blocked") : r.result;
      facts[`${P}.${name}`] = value;
      if (r.result === "blocked" && blockedError === null && !target.lookup) blockedError = r.lastError;
      say(`probe ${from} -> ${Object.values(target)[0]}: ${r.result}${r.reason ? `: ${r.reason}` : ""}${r.httpStatus ? `: HTTP ${r.httpStatus}` : ""}`);
    }
  } finally {
    kubectlRun(["delete", "pods", "-l", "kc.probe=true", "-n", "kapra", "--ignore-not-found", "--wait=false"]);
    kubectlRun(["delete", "pods", "-l", "kc.probe=true", "-n", "default", "--ignore-not-found", "--wait=false"]);
  }
  facts[`${P}.blocked_error`] = blockedError ?? "";
  say(`first blocked connection, last try: ${blockedError ?? "none"}`);

  const live = kubectlJson(["get", "networkpolicies", "-n", "kapra"]).items;
  facts[`${P}.policies_kapra`] = live.length;
  const files = policyFiles(here);
  const match = Object.entries(files).every(([name, f]) => {
    const l = live.find((x) => x.metadata.name === name);
    return l && sameJson(normalizeLive(l.spec), normalizeFile(f.spec));
  });
  facts[`${P}.policies_match_files`] = match;
  say(`NetworkPolicies in kapra: ${live.length}; the same as policies/: ${match}`);

  writeFacts(facts);
  say("facts written: node toolkit/facts.js l23.2");
  if (argv.includes("--record")) {
    fs.writeFileSync(path.join(here, "results.md"), ["# Lab 23.2 results", "", `Written by run.mjs --record on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
    console.log("results.md written");
  }
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main(process.argv.slice(2));
