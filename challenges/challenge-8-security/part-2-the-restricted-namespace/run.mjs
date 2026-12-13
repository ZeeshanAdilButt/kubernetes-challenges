// Challenge 8 part 2: what the restricted level admits, and what your api really runs with.
//
//   node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs [--record]
//
// It reads the Pod Security labels of kapra, sends control-pod.yaml as a server dry run and
// counts the failed checks, then reads your newest ready api Pod: its ServiceAccount, whether it
// has a token volume (from the Pod spec only; the token is never read), its user id, a write to
// / and to /tmp, and the status of GET /items. Facts: c8.p2.*. With --record it rewrites results.md.

import { guard, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

/** The number of top-level checks in a PodSecurity refusal: commas inside parentheses do not count. */
function countFailedChecks(text) {
  const m = String(text).match(/violates PodSecurity "?restricted:[^":]*"?: (.*)/);
  if (!m) return 0;
  let depth = 0;
  let count = 1;
  for (const c of m[1].trim()) {
    if (c === "(") depth += 1;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === "," && depth === 0) count += 1;
  }
  return count;
}

say("context kind-kc-c8: ok");
const facts = {};

// 1. The labels of kapra.
const nsr = kubectlRun(["get", "namespace", "kapra", "-o", "json"]);
if (nsr.code !== 0) stop("apply challenges/challenge-8-security/namespaces.yaml first");
const labels = JSON.parse(nsr.stdout).metadata.labels ?? {};
for (const mode of ["enforce", "warn", "audit"]) {
  const v = labels[`pod-security.kubernetes.io/${mode}`] ?? "";
  facts[`c8.p2.namespace_${mode}`] = v;
  say(`namespace kapra ${mode}: ${v || "(not set)"}   goal restricted`);
}

// 2. The control, as a server dry run: admission runs, nothing is stored.
const control = kubectlRun(["apply", "--dry-run=server", "-f", path.join(here, "control-pod.yaml")], { allowFail: true });
const admitted = control.code === 0;
const refusal = `${control.stdout}\n${control.stderr}`;
const checks = admitted ? 0 : countFailedChecks(refusal);
facts["c8.p2.control_admitted"] = admitted;
facts["c8.p2.control_failed_checks"] = checks;
say(`control daftar-api-check (dry run): ${admitted ? "admitted" : "refused"}, failed checks ${checks}   expected refused, 4`);
if (!admitted) {
  const line = refusal.split("\n").find((l) => l.includes("violates PodSecurity"));
  if (line) say(`  ${line.trim()}`);
}
const created = kubectlRun(["get", "pod", "daftar-api-check", "-n", "kapra", "-o", "name"], { allowFail: true }).code === 0;
facts["c8.p2.control_created"] = created;
say(`control daftar-api-check exists: ${created}   expected false`);

// 3. Your api.
const rollout = kubectlRun(["rollout", "status", "deployment/daftar-api", "-n", "kapra", "--timeout=120s"], { allowFail: true });
const dep = kubectlRun(["get", "deployment", "daftar-api", "-n", "kapra", "-o", "json"]);
const ready = dep.code === 0 ? JSON.parse(dep.stdout).status?.readyReplicas ?? 0 : 0;
facts["c8.p2.api_ready_replicas"] = ready;
say(`api ready replicas: ${ready}${rollout.code === 0 ? "" : " (rollout not complete)"}   goal 1 or more`);
if (ready === 0) {
  writeFacts(facts);
  stop("the api has no ready Pod: read kubectl describe replicaset -n kapra -l app=daftar-api");
}

// 4. The newest ready api Pod, from its spec.
const pods = kubectlJson(["get", "pods", "-n", "kapra", "-l", "app=daftar-api,!kc.probe"]).items
  .filter((p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"))
  .sort((a, b) => (a.metadata.creationTimestamp < b.metadata.creationTimestamp ? 1 : -1));
if (!pods.length) stop("the api has no ready Pod: read kubectl describe replicaset -n kapra -l app=daftar-api");
const pod = pods[0];
const name = pod.metadata.name;
const sa = pod.spec.serviceAccountName ?? "default";
const tokenVolume = (pod.spec.volumes ?? []).some((v) => (v.projected?.sources ?? []).some((s) => s.serviceAccountToken));
facts["c8.p2.api_service_account"] = sa;
facts["c8.p2.api_token_volume"] = tokenVolume;
say(`pod ${name}: serviceAccountName ${sa}   goal daftar-api`);
say(`pod ${name}: token volume ${tokenVolume}   goal false`);

// 5. Inside the Pod.
const nodeE = (code) => {
  const r = kubectlRun(["exec", "-n", "kapra", name, "-c", "daftar-api", "--", "node", "-e", code], { allowFail: true });
  if (r.code !== 0) stop(`kubectl exec into ${name} failed (exit ${r.code}): ${(r.stderr || r.stdout).trim()}`);
  return r.stdout.trim();
};
const uid = Number(nodeE("console.log(process.getuid())"));
facts["c8.p2.api_uid"] = uid;
say(`uid: ${uid}   goal 10001`);
const write = (file) => `const fs = require("fs"); try { fs.writeFileSync(${JSON.stringify(file)}, "c8"); fs.unlinkSync(${JSON.stringify(file)}); console.log("ok"); } catch (e) { console.log(e.code || e.message); }`;
const rootWrite = nodeE(write("/c8-write-test"));
const tmpWrite = nodeE(write("/tmp/c8-write-test"));
facts["c8.p2.api_root_write"] = rootWrite;
facts["c8.p2.api_tmp_write"] = tmpWrite;
say(`write to /: ${rootWrite}   goal an error code`);
say(`write to /tmp: ${tmpWrite}   goal ok`);
const items = nodeE("fetch('http://127.0.0.1:8080/items').then(r => console.log(r.status)).catch(e => console.log(0))");
facts["c8.p2.items_status"] = Number(items) || 0;
say(`GET /items: ${items}   goal 200`);

writeFacts(facts);
say("facts written: c8.p2");

if (record) {
  const text = ["# Results: challenge 8 part 2", "", "Your run of `run.mjs --record`:", "", "```", ...lines, "```", ""].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), text);
  console.log("results.md written");
}
