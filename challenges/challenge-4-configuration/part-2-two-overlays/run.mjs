// Challenge 4, part 2: dev and prod from one base, and a changed setting that rolls the Pods.
//
//   node challenges/challenge-4-configuration/part-2-two-overlays/run.mjs
//
// Builds both overlays into work/ (ignored by Git), applies them, reads each environment,
// then applies a copy of the dev overlay with LOG_LEVEL=error and times the rollout.
// Your own files are never edited; the dev overlay is applied again at the end.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { build, hashed, readConfig, referencedNames, waitForPods } from "../tools/config.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const work = path.join(here, "work");
const DEV = path.join(here, "overlays", "dev");
const PROD = path.join(here, "overlays", "prod");

function stop(message) {
  console.error(message);
  process.exit(1);
}

function rollout(ns) {
  const r = kubectlRun(["-n", ns, "rollout", "status", "deployment/daftar-api", "--timeout=180s"]);
  if (r.code !== 0) stop(`the rollout in ${ns} did not finish within 180 s: ${(r.stderr || r.stdout).trim()}`);
  return r.ms;
}

guard("kc-c4");

// 2. Build both overlays and keep the output.
fs.mkdirSync(work, { recursive: true });
for (const [name, dir] of [["dev", DEV], ["prod", PROD]]) {
  try {
    fs.writeFileSync(path.join(work, `${name}.yaml`), build(dir).text);
  } catch (err) {
    stop(err.message);
  }
}

// 3. Apply both and wait.
for (const dir of [DEV, PROD]) {
  const r = kubectlRun(["apply", "-k", dir]);
  if (r.code !== 0) stop(`kubectl apply -k ${path.relative(process.cwd(), dir)} failed:\n  ${(r.stderr || r.stdout).trim()}`);
}
rollout("daftar-dev");
rollout("daftar-prod");

// 4. Each environment: ready replicas and what the app sees.
const ready = (ns) => kubectlJson(["-n", ns, "get", "deployment", "daftar-api"]).status?.readyReplicas ?? 0;
const devReplicas = ready("daftar-dev");
const prodReplicas = ready("daftar-prod");
await waitForPods("daftar-dev", devReplicas);
await waitForPods("daftar-prod", prodReplicas);
const devCfg = await readConfig("daftar-dev");
const prodCfg = await readConfig("daftar-prod");
console.log(`dev: ${devReplicas} ready, LOG_LEVEL=${devCfg.logLevel}, greeting=${devCfg.config?.greeting}`);
console.log(`prod: ${prodReplicas} ready, LOG_LEVEL=${prodCfg.logLevel}, greeting=${prodCfg.config?.greeting}`);

// 5. The ConfigMap the dev template uses.
const devTemplateCm = () => referencedNames(kubectlJson(["-n", "daftar-dev", "get", "deployment", "daftar-api"])).configMaps.find((n) => n.startsWith("daftar-config")) ?? null;
const devCm = devTemplateCm();
const cmHashed = hashed("daftar-config").test(devCm ?? "");
console.log(`dev template uses ${devCm}`);

// 6. The roll experiment on a copy of base/ and overlays/dev/.
const roll = path.join(work, "roll");
fs.rmSync(roll, { recursive: true, force: true });
fs.cpSync(path.join(here, "base"), path.join(roll, "base"), { recursive: true });
fs.cpSync(DEV, path.join(roll, "overlays", "dev"), { recursive: true });
const kfile = path.join(roll, "overlays", "dev", "kustomization.yaml");
const ktext = fs.readFileSync(kfile, "utf8");
if (!ktext.includes("LOG_LEVEL=debug")) stop("overlays/dev/kustomization.yaml has no LOG_LEVEL=debug literal to change: finish the dev generator first");
fs.writeFileSync(kfile, ktext.replace("LOG_LEVEL=debug", "LOG_LEVEL=error"));

const rsNames = () => kubectlJson(["-n", "daftar-dev", "get", "replicasets", "-l", "app=daftar-api"]).items.map((r) => r.metadata.name);
const before = rsNames();
kubectl(["apply", "-k", path.join(roll, "overlays", "dev")]);
const rolloutMs = rollout("daftar-dev");
const rolloutS = Math.round(rolloutMs / 100) / 10;
const newRs = rsNames().some((n) => !before.includes(n));
const cmCount = kubectlJson(["-n", "daftar-dev", "get", "configmaps", "-l", "app=daftar-api"]).items.length;
console.log(`copy with LOG_LEVEL=error applied: template uses ${devTemplateCm()}`);
console.log(`new ReplicaSet: ${newRs ? "yes" : "no"}, rollout took ${rolloutS} s`);
console.log(`ConfigMaps with app=daftar-api in daftar-dev: ${cmCount}`);

// 7. Your own dev overlay again.
kubectl(["apply", "-k", DEV]);
rollout("daftar-dev");
console.log("restored dev overlay");

const facts = {
  "c4.p2.dev_ready_replicas": devReplicas,
  "c4.p2.prod_ready_replicas": prodReplicas,
  "c4.p2.dev_log_level": devCfg.logLevel,
  "c4.p2.prod_log_level": prodCfg.logLevel,
  "c4.p2.dev_greeting": devCfg.config?.greeting ?? null,
  "c4.p2.configmap_hashed": cmHashed,
  "c4.p2.rollout_on_change": newRs,
  "c4.p2.rollout_s": rolloutS,
  "c4.p2.generated_configmaps_count": cmCount,
};
writeFacts(facts);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c4.p2.*)`);
