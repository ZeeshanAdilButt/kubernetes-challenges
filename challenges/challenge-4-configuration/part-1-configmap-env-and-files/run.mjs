// Challenge 4, part 1: edit a ConfigMap under a running Pod and measure what it sees.
//
//   node challenges/challenge-4-configuration/part-1-configmap-env-and-files/run.mjs
//
// The file mounted from a ConfigMap folder changes in the running Pod after a delay; an
// environment variable changes only in a new Pod. At the end daftar-config is restored.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { readYaml } from "../../../toolkit/yaml.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { forwardTo, readConfig, waitForPods } from "../tools/config.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = "c4-p1";
const NEW_GREETING = "Updated by run.mjs";

function stop(message) {
  console.error(message);
  process.exit(1);
}

guard("kc-c4");

// 2. What your file does, read without the cluster.
const deploy = readYaml(path.join(here, "deployment.yaml"));
const container = deploy?.spec?.template?.spec?.containers?.[0] ?? {};
const logEnv = (container.env ?? []).find((e) => e.name === "LOG_LEVEL");
const envFromConfigMap = Boolean(logEnv?.valueFrom?.configMapKeyRef);
const subPathUsed = (container.volumeMounts ?? []).some((m) => m.subPath !== undefined);

// 3. Apply and wait.
for (const f of ["namespace.yaml", "configmap.yaml", "deployment.yaml"]) {
  const r = kubectlRun(["apply", "-f", path.join(here, f)]);
  if (r.code !== 0) stop(`kubectl apply -f ${f} failed:\n  ${(r.stderr || r.stdout).trim()}`);
}
console.log(`applied namespace, configmap, deployment in ${NS}`);
const rolled = kubectlRun(["-n", NS, "rollout", "status", "deployment/daftar-api", "--timeout=120s"]);
if (rolled.code !== 0) stop(`the Deployment did not become ready within 120 s: ${(rolled.stderr || rolled.stdout).trim()}\nkubectl -n ${NS} describe pod -l app=daftar-api names a missing ConfigMap or key`);
await waitForPods(NS, 1);

// 4. Before the edit.
const f = await forwardTo(NS);
let initial;
let fileUpdateS = -1;
let levelBeforeRestart = null;
try {
  initial = await f.get("/config");
  console.log(`initial: LOG_LEVEL=${initial.logLevel}, greeting=${initial.config?.greeting ?? "(no file)"}`);

  // 5. Edit the ConfigMap.
  const patch = { data: { LOG_LEVEL: "warn", "config.json": `{"greeting": "${NEW_GREETING}", "pageSize": 20}\n` } };
  kubectl(["-n", NS, "patch", "configmap", "daftar-config", "--type", "merge", "-p", JSON.stringify(patch)]);
  const t0 = Date.now();
  console.log(`patched daftar-config: LOG_LEVEL=warn, greeting=${NEW_GREETING}`);

  // 6. Ask the same Pod every 2 s, up to 180 s.
  let last = initial;
  while (Date.now() - t0 <= 180000) {
    await sleep(2000);
    try {
      last = await f.get("/config");
    } catch {
      continue;
    }
    if (last?.config?.greeting === NEW_GREETING) {
      fileUpdateS = Math.round((Date.now() - t0) / 100) / 10;
      break;
    }
  }
  levelBeforeRestart = last?.logLevel ?? null;
  console.log(fileUpdateS >= 0 ? `file changed after ${fileUpdateS} s` : "file did not change within 180 s");
  console.log(`LOG_LEVEL in the running Pod: ${levelBeforeRestart}`);
} finally {
  await f.stop();
}

// 7. A new Pod reads the variable again.
kubectl(["-n", NS, "rollout", "restart", "deployment/daftar-api"]);
kubectl(["-n", NS, "rollout", "status", "deployment/daftar-api", "--timeout=120s"]);
await waitForPods(NS, 1);
console.log("rollout restart done");
const after = await readConfig(NS);
console.log(`LOG_LEVEL after the restart: ${after.logLevel}`);

// 8. Put the original values back, so you can run this again.
kubectl(["apply", "-f", path.join(here, "configmap.yaml")]);
console.log("restored daftar-config");

const facts = {
  "c4.p1.env_from_configmap": envFromConfigMap,
  "c4.p1.subpath_used": subPathUsed,
  "c4.p1.initial_log_level": initial.logLevel,
  "c4.p1.file_update_s": fileUpdateS,
  "c4.p1.env_log_level_before_restart": levelBeforeRestart,
  "c4.p1.env_log_level_after_restart": after.logLevel,
};
writeFacts(facts);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c4.p1.*)`);
