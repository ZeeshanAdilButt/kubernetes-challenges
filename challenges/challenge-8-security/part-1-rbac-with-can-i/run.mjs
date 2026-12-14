// Challenge 8 part 1: ask the API server what each identity in kapra may do.
//
//   node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs [--record]
//
// It asks seven `kubectl auth can-i ... --as=system:serviceaccount:kapra:<name>` questions,
// reads the api's ServiceAccount, counts ClusterRoleBindings that reach kapra, and compares
// your committed guesses in prediction.json. It never reads a token or a Secret value.
// Facts: c8.p1.*. With --record it also rewrites results.md.

import { guard, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { spawnSync } from "node:child_process";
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

say("context kind-kc-c8: ok");

// 1. The Namespaces must exist.
for (const ns of ["kapra", "kapra-data"]) {
  const r = kubectlRun(["get", "namespace", ns, "-o", "name"]);
  if (r.code !== 0) stop("apply challenges/challenge-8-security/namespaces.yaml first");
}

// 2. Seven questions to the API server.
const QUESTIONS = [
  { fact: "default_list_secrets_all_ns", sa: "default", verb: "list", resource: "secrets", scope: ["--all-namespaces"], goal: false },
  { fact: "default_get_secrets_kapra_data", sa: "default", verb: "get", resource: "secrets", scope: ["-n", "kapra-data"], goal: false },
  { fact: "api_get_secrets_kapra", sa: "daftar-api", verb: "get", resource: "secrets", scope: ["-n", "kapra"], goal: false },
  { fact: "deployer_patch_deployments_kapra", sa: "kapra-deployer", verb: "patch", resource: "deployments.apps", scope: ["-n", "kapra"], goal: true },
  { fact: "deployer_patch_deployments_default", sa: "kapra-deployer", verb: "patch", resource: "deployments.apps", scope: ["-n", "default"], goal: false },
  { fact: "deployer_get_secrets_kapra", sa: "kapra-deployer", verb: "get", resource: "secrets", scope: ["-n", "kapra"], goal: false },
  { fact: "deployer_create_pods_kapra", sa: "kapra-deployer", verb: "create", resource: "pods", scope: ["-n", "kapra"], goal: false },
];

const yesNo = (b) => (b ? "yes" : "no");
const facts = {};
for (const q of QUESTIONS) {
  const args = ["auth", "can-i", q.verb, q.resource, ...q.scope, `--as=system:serviceaccount:kapra:${q.sa}`];
  const r = kubectlRun(args, { allowFail: true });
  const answer = r.stdout.trim().split(/\s+/)[0];
  if (answer !== "yes" && answer !== "no") {
    stop(`kubectl ${args.join(" ")} printed something other than yes or no (exit ${r.code}):\n${(r.stdout + r.stderr).trim()}`);
  }
  const allowed = answer === "yes";
  facts[`c8.p1.${q.fact}`] = allowed;
  say(`can-i ${q.verb} ${q.resource} ${q.scope.join(" ")} as kapra:${q.sa}: ${answer}   goal ${yesNo(q.goal)}`);
}

// 3. The api's ServiceAccount: unset automountServiceAccountToken means the token is mounted.
const sa = kubectlRun(["get", "serviceaccount", "daftar-api", "-n", "kapra", "-o", "json"]);
if (sa.code !== 0) stop("ServiceAccount daftar-api does not exist in kapra: apply serviceaccounts.yaml first");
const automount = JSON.parse(sa.stdout).automountServiceAccountToken !== false;
facts["c8.p1.api_automount_token"] = automount;
say(`serviceaccount kapra/daftar-api automountServiceAccountToken: ${automount}   goal false`);

// 4. ClusterRoleBindings that reach any ServiceAccount in kapra.
const crbs = kubectlJson(["get", "clusterrolebindings"]).items;
// Bindings that Kubernetes ships itself (names that start with "system:") are not counted.
const wide = crbs.filter((b) => !b.metadata.name.startsWith("system:") && (b.subjects ?? []).some((s) =>
  (s.kind === "ServiceAccount" && s.namespace === "kapra") ||
  (s.kind === "Group" && (s.name === "system:serviceaccounts" || s.name === "system:serviceaccounts:kapra"))));
facts["c8.p1.wide_bindings_to_kapra"] = wide.length;
say(`clusterrolebindings that reach kapra: ${wide.length}${wide.length ? ` (${wide.map((b) => b.metadata.name).join(", ")})` : ""}   goal 0`);

// 5. Your guesses, committed before the run.
const GUESS = "write true or false for each guess in prediction.json and commit it first";
let prediction;
try {
  prediction = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
} catch {
  stop(GUESS);
}
const keys = ["deployer_patch_deployments_kapra", "deployer_patch_deployments_default", "deployer_get_secrets_kapra"];
if (!keys.every((k) => typeof prediction[k] === "boolean")) stop(GUESS);
const git = (args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });
const logged = git(["log", "-1", "--format=%h", "--", "prediction.json"]);
const changed = git(["status", "--porcelain", "--", "prediction.json"]);
if (logged.status !== 0 || !logged.stdout.trim() || changed.stdout.trim()) stop(GUESS);
let right = 0;
for (const k of keys) {
  const ok = prediction[k] === facts[`c8.p1.${k}`];
  if (ok) right += 1;
  say(`guess ${k}: ${prediction[k]}   measured ${facts[`c8.p1.${k}`]}   ${ok ? "right" : "wrong"}`);
}
facts["c8.p1.predictions_right"] = right;
say(`predictions right: ${right} of 3`);

writeFacts(facts);
say("facts written: c8.p1");

if (record) {
  const text = ["# Results: challenge 8 part 1", "", "Your run of `run.mjs --record`:", "", "```", ...lines, "```", ""].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), text);
  console.log("results.md written");
}
