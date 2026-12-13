// run.mjs: challenge 20 part 1, Argo CD and two environments.
//   node challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/run.mjs
//
// Context guard first (kind-kc-c20 only). Then: the Argo CD version, your repoURL against your
// origin, both Applications Synced and Healthy, a hand scale in dev (no selfHeal: it stays) and
// three in prod (selfHeal: timed until Argo CD sets it back). Writes facts c20.p1.* and results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, sleep, waitFor, median } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import * as lib from "../lib.mjs"; // pure helpers, no side effects on import

guard(20);

const here = path.dirname(fileURLToPath(import.meta.url));
const { say, lines } = lib.recorder();
const fail = (msg) => {
  console.error(`run.mjs: ${msg}`);
  process.exit(1);
};

// 1. Argo CD.
const server = kubectlRun(["get", "deployment", "argocd-server", "-n", "argocd", "-o", "jsonpath={.spec.template.spec.containers[0].image}"]);
if (server.code !== 0 || !server.stdout.trim()) fail("install Argo CD v3.6.1 first (the Part 1 steps in the README)");
const argocdVersion = lib.imageTag(server.stdout.trim());
say(`argocd: ${server.stdout.trim()}${argocdVersion === "v3.6.1" ? "" : "   (the course pins v3.6.1)"}`);

// 2. repoURL against origin.
const origin = lib.normalizeGitHubUrl(lib.originUrl(here) ?? "");
if (!origin) fail("git remote get-url origin gave no GitHub address: Argo CD reads your repository from GitHub, so push it there first");
const appFiles = ["daftar-dev", "daftar-prod"].map((n) => [n, readYaml(path.join(lib.CHALLENGE_DIR, "gitops", "apps", `${n}.yaml`))?.spec?.source?.repoURL]);
for (const [n, url] of appFiles) {
  if (lib.normalizeGitHubUrl(url ?? "") !== origin) fail(`repoURL does not match your origin: gitops/apps/${n}.yaml has ${url}, origin is ${origin}`);
}
say(`repoURL: both Applications read ${origin}, the same as origin`);

// 3. The prediction, committed before the drift.
const predFile = path.join(here, "prediction.json");
const pred = lib.readPrediction(predFile, "prod_manual_scale_stays");
if (typeof pred.value !== "boolean") fail("prediction.json: write true or false for prod_manual_scale_stays and commit it");
const committed = lib.lastCommitOf(predFile);
if (committed === "") fail("prediction.json is not committed: git add it and commit it before the drift, as the README says");
say(`prediction: prod_manual_scale_stays ${pred.value}${committed ? ` (committed ${committed})` : " (git not available, not checked)"}`);

// 4. Refresh and wait for Synced and Healthy.
const appStatus = (name) => {
  const a = kubectlJson(["get", "application", name, "-n", "argocd"]);
  return { sync: a.status?.sync?.status ?? "Unknown", health: a.status?.health?.status ?? "Unknown", revision: a.status?.sync?.revision ?? "" };
};
const APPS = ["daftar-dev", "daftar-prod"];
for (const name of APPS) kubectl(["annotate", "application", name, "-n", "argocd", "argocd.argoproj.io/refresh=normal", "--overwrite"]);
let seen = {};
try {
  await waitFor(() => {
    seen = Object.fromEntries(APPS.map((n) => [n, appStatus(n)]));
    return APPS.every((n) => seen[n].sync === "Synced" && seen[n].health === "Healthy");
  }, 240000, { intervalMs: 3000, message: "not Synced and Healthy within 240 s" });
} catch {
  fail(`both Applications must be Synced and Healthy within 240 s; saw ${APPS.map((n) => `${n} ${seen[n]?.sync}/${seen[n]?.health}`).join(", ")}`);
}
const appsSynced = APPS.filter((n) => seen[n].sync === "Synced").length;
const appsHealthy = APPS.filter((n) => seen[n].health === "Healthy").length;
const gitRevision = seen["daftar-prod"].revision.slice(0, 7);
for (const n of APPS) say(`${n.padEnd(12)} ${seen[n].sync.padEnd(10)} ${seen[n].health.padEnd(10)} ${seen[n].revision.slice(0, 7)}`);

const deploy = (ns) => kubectlJson(["get", "deployment", "daftar-api", "-n", ns]);
const prodImage = deploy("daftar-prod").spec.template.spec.containers[0].image;
const prodImageTag = lib.imageTag(prodImage);
say(`prod image: ${prodImage}`);

// 5. Dev drift: no selfHeal.
kubectl(["scale", "deployment", "daftar-api", "-n", "daftar-dev", "--replicas=3"]);
say("dev: kubectl scale --replicas=3, then wait 30 s");
await sleep(30000);
const devReplicas = deploy("daftar-dev").spec.replicas;
const devSync = appStatus("daftar-dev").sync;
const devDriftLeft = devReplicas === 3;
say(`dev after 30 s: replicas ${devReplicas}, sync ${devSync} (${devDriftLeft ? "the drift stays" : "the drift was undone"})`);
kubectl(["scale", "deployment", "daftar-api", "-n", "daftar-dev", "--replicas=1"]);
say("dev: scaled back to 1");

// 6. Prod drift: selfHeal, three timed runs.
const waitProdSettled = () => waitFor(() => {
  const d = deploy("daftar-prod");
  return d.spec.replicas === 2 && (d.status?.readyReplicas ?? 0) === 2 && appStatus("daftar-prod").sync === "Synced";
}, 120000, { intervalMs: 1000, message: "prod did not settle at 2 ready replicas and Synced within 120 s" });

const times = [];
let allReverted = true;
for (let run = 1; run <= 3; run += 1) {
  await waitProdSettled();
  const started = Date.now();
  kubectl(["scale", "deployment", "daftar-api", "-n", "daftar-prod", "--replicas=5"]);
  let reverted = false;
  while (Date.now() - started < 120000) {
    await sleep(500);
    if (deploy("daftar-prod").spec.replicas === 2) { reverted = true; break; }
  }
  const s = Math.round((Date.now() - started) / 100) / 10;
  if (reverted) times.push(s);
  else allReverted = false;
  say(`prod run ${run}: kubectl scale --replicas=5, ${reverted ? `back to 2 after ${s} s` : "still not 2 after 120 s"}`);
  if (!reverted) {
    kubectl(["scale", "deployment", "daftar-api", "-n", "daftar-prod", "--replicas=2"]);
    break;
  }
}
const prodRevertS = allReverted ? median(times) : null;
await waitProdSettled().catch(() => {});
const prodReady = deploy("daftar-prod").status?.readyReplicas ?? 0;
say(`prod: median ${prodRevertS ?? "none"} s, ready replicas ${prodReady}`);

const facts = {
  "c20.p1.argocd_version": argocdVersion,
  "c20.p1.apps_synced": appsSynced,
  "c20.p1.apps_healthy": appsHealthy,
  "c20.p1.repo_matches_origin": true,
  "c20.p1.git_revision": gitRevision,
  "c20.p1.prod_image_tag": prodImageTag,
  "c20.p1.prod_ready_replicas": prodReady,
  "c20.p1.dev_drift_left": devDriftLeft,
  "c20.p1.dev_sync_status_after_drift": devSync,
  "c20.p1.prod_drift_reverted": allReverted,
  "c20.p1.prod_revert_s": prodRevertS,
  "c20.p1.prediction_prod_manual_scale_stays": pred.value,
};
writeFacts(facts);
say("facts written: c20.p1");
fs.writeFileSync(path.join(here, "results.md"), lib.resultsMarkdown("Challenge 20 part 1: Argo CD and two environments", lines, facts));
