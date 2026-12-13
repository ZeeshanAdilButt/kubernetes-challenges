// Challenge 8 part 3: which connections the policies in the cluster allow and block.
//
//   node challenges/challenge-8-security/part-3-default-deny/run.mjs [--record]
//
// It counts the CoreDNS Pods and the policies in kapra, applies kapra-data-policies.yaml (the
// database's half, which you do not change), checks that the policies in kapra match your
// kapra-policies.yaml (it does not apply yours: it measures what is in the cluster), restarts the
// api so it opens new database connections, and runs eight probes one after another.
// Facts: c8.p3.*. With --record it rewrites results.md.

import { guard, kubectl, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYamlAll } from "../../../toolkit/yaml.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { probe } from "./probe.mjs";

guard(8, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes("--record");
const lines = [];
const say = (line = "") => {
  console.log(line);
  lines.push(line);
};
const stop = (message) => {
  console.error(message);
  process.exit(1);
};

/** A NetworkPolicy spec with the API server's defaults filled in and keys sorted, for comparing. */
function normalize(v, key = "") {
  if (Array.isArray(v)) return v.map((x) => normalize(x, key));
  if (v && typeof v === "object") {
    const o = { ...v };
    if (key === "ports" && o.protocol === undefined) o.protocol = "TCP";
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, normalize(o[k], k)]));
  }
  return v;
}
function withDefaultTypes(spec) {
  if (spec.policyTypes) return spec;
  const types = ["Ingress"];
  if (spec.egress) types.push("Egress");
  return { ...spec, policyTypes: types };
}

say("context kind-kc-c8: ok");
const facts = {};

// 1. What is there.
const dnsPods = kubectlJson(["get", "pods", "-n", "kube-system", "-l", "k8s-app=kube-dns"]).items.length;
facts["c8.p3.kube_dns_pods"] = dnsPods;
say(`CoreDNS Pods with k8s-app=kube-dns: ${dnsPods}   goal 1 or more`);
for (const [ns, dep] of [["kapra", "daftar-api"], ["kapra-data", "postgres"]]) {
  if (kubectlRun(["get", "deployment", dep, "-n", ns, "-o", "name"]).code !== 0) stop("finish part 2 first");
}

// 2. The database's half, and whether the cluster holds your file.
kubectl(["apply", "-f", path.join(here, "kapra-data-policies.yaml")]);
say("applied kapra-data-policies.yaml");
const live = kubectlJson(["get", "networkpolicies", "-n", "kapra"]).items;
facts["c8.p3.policies_kapra"] = live.length;
say(`NetworkPolicies in kapra: ${live.length} (${live.map((p) => p.metadata.name).join(", ") || "none"})   goal 5 or more`);
const mine = readYamlAll(path.join(here, "kapra-policies.yaml")).filter((d) => d && d.kind === "NetworkPolicy");
const differ = mine.filter((p) => {
  const l = live.find((x) => x.metadata.name === p.metadata?.name);
  return !l || JSON.stringify(normalize(withDefaultTypes(p.spec ?? {}))) !== JSON.stringify(normalize(withDefaultTypes(l.spec ?? {})));
});
facts["c8.p3.policies_match_file"] = mine.length > 0 && differ.length === 0;
say(`policies in kapra match kapra-policies.yaml: ${facts["c8.p3.policies_match_file"]}${differ.length ? ` (differ or missing: ${differ.map((p) => p.metadata?.name).join(", ")}; apply the file)` : ""}   goal true`);

// 3. New database connections under the current policies.
kubectl(["rollout", "restart", "deployment/daftar-api", "-n", "kapra"]);
const restarted = kubectlRun(["rollout", "status", "deployment/daftar-api", "-n", "kapra", "--timeout=120s"]);
say(`api restarted: ${restarted.code === 0 ? "rolled out" : "rollout not complete in 120 s"}`);

// 4. Eight probes, one at a time.
const API = "daftar-api.kapra.svc.cluster.local";
const PG = "postgres.kapra-data.svc.cluster.local";
const PROBES = [
  { fact: "intruder_dns", from: "kapra/intruder", lookup: API, goal: "allowed" },
  { fact: "api_to_postgres", from: "kapra/daftar-api", to: `${PG}:5432`, goal: "allowed" },
  { fact: "web_to_api", from: "kapra/daftar-web", to: `${API}:8080`, goal: "allowed" },
  { fact: "web_items_status", from: "kapra/daftar-web", http: `${API}:8080/items`, goal: 200 },
  { fact: "web_to_postgres", from: "kapra/daftar-web", to: `${PG}:5432`, goal: "blocked" },
  { fact: "intruder_to_api", from: "kapra/intruder", to: `${API}:8080`, goal: "blocked" },
  { fact: "intruder_to_postgres", from: "kapra/intruder", to: `${PG}:5432`, goal: "blocked" },
  { fact: "outsider_to_postgres", from: "default/outsider", to: `${PG}:5432`, goal: "blocked" },
];
let blockedError = null;
let firstBlocked = null;
for (const p of PROBES) {
  let r;
  try {
    r = await probe({ ...p, quiet: true });
  } catch (err) {
    writeFacts(facts);
    stop(`probe ${p.from} failed: ${err.message}`);
  }
  const target = p.lookup ? `lookup ${p.lookup}` : p.http ? `http://${p.http}` : p.to;
  if (p.http) {
    facts[`c8.p3.${p.fact}`] = r.httpStatus ?? 0;
    say(`probe ${p.from} -> ${target}: ${r.result}${r.httpStatus ? `: HTTP ${r.httpStatus}` : `: ${r.reason}`}   goal HTTP ${p.goal}`);
  } else {
    facts[`c8.p3.${p.fact}`] = r.result;
    say(`probe ${p.from} -> ${target}: ${r.result}${r.reason ? `: ${r.reason}` : ""}   goal ${p.goal}`);
  }
  if (r.result === "blocked") {
    if (firstBlocked === null) firstBlocked = r.lastError;
    if (blockedError === null && r.reason === "no connection") blockedError = r.lastError;
  }
}
facts["c8.p3.blocked_error"] = blockedError ?? firstBlocked ?? "";
say(`blocked_error: ${facts["c8.p3.blocked_error"] || "(no blocked connection)"}   recorded`);

// 5. The api is still ready: the kubelet's probes come from the node.
const dep = kubectlJson(["get", "deployment", "daftar-api", "-n", "kapra"]);
const ready = dep.status?.readyReplicas ?? 0;
facts["c8.p3.api_ready_after_deny"] = ready >= 1;
say(`api ready replicas after default deny: ${ready}   goal 1 or more`);

// 6. Clean up any probe Pod left behind.
for (const ns of ["kapra", "default"]) {
  kubectlRun(["delete", "pods", "-n", ns, "-l", "kc.probe=true", "--ignore-not-found", "--wait=false"]);
}

writeFacts(facts);
say("facts written: c8.p3");

if (record) {
  const text = ["# Results: challenge 8 part 3", "", "Your run of `run.mjs --record`:", "", "```", ...lines, "```", ""].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), text);
  console.log("results.md written");
}
