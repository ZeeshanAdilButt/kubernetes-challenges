// Lab 23.5: drain kc-c23-worker under load, then wait for the patch (docker restart) and the uncordon.
//
//   node challenges/lab-23-5-drain-and-upgrade/drain.mjs        (terminal A)
//   kubectl drain kc-c23-worker --ignore-daemonsets --timeout=120s   (terminal B, when it says so)
//
// The context guard first (kind-kc-c23 only). As challenge 11 part 1's safe trial, plus
// stock-sync: it samples its Ready Pods and its budget, and keeps measuring for up to 15 minutes
// after the first cordon, so a held drain can be fixed and run again. Facts: l23.5.drain_*,
// l23.5.node_restarted, l23.5.uncordoned.

import fs from "node:fs";
import path from "node:path";
import { dockerRun, dockerRunAsync, guard, httpGet, kubectl, kubectlAsync, kubectlJson, serviceAddress, sleep, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { startLoad, summaryLine } from "../../toolkit/load.js";
import { LAB, MODULE, NS, here, isReady, nodeReady, selects } from "./run.mjs";

guard(MODULE);
const P = `l${LAB}`;
const TARGET = "kc-c23-worker";
const WORKERS = ["kc-c23-worker", "kc-c23-worker2"];

function stop(message) {
  console.error(message);
  process.exit(1);
}

// Preconditions
const deploy = kubectlJson(["get", "deployment", "daftar-api", "-n", NS]);
const c = deploy.spec.template.spec.containers[0];
const pdbs = kubectlJson(["get", "pdb", "-n", NS]).items;
if (!c.readinessProbe || !c.lifecycle?.preStop) stop("the live api has no readiness probe or no preStop hook: fix app/deployment.yaml and apply app/");
if (pdbs.filter((b) => selects(b, "daftar-api")).length !== 1) stop("exactly one PodDisruptionBudget must select app=daftar-api: write app/pdb.yaml and apply app/");
if (!pdbs.some((b) => b.metadata.name === "stock-sync")) stop("the budget stock-sync is missing: apply app/stock-sync.yaml");
for (const name of WORKERS) {
  const n = kubectlJson(["get", "node", name]);
  if (!nodeReady(n) || n.spec?.unschedulable) stop(`${name} is not Ready or still cordoned: kubectl uncordon ${name}`);
}
kubectl(["rollout", "status", "deployment/daftar-api", "-n", NS, "--timeout=180s"]);
await waitFor(() => kubectlJson(["get", "pods", "-n", NS, "-l", "app=daftar-api"]).items.filter(isReady).length === 3, 120000, { message: "3 daftar-api Pods did not become Ready within 120 s" });

const addr = await serviceAddress("daftar-api", { namespace: NS });
const url = `${addr.url}/`;
console.log(`load: ${url}   target 80 requests a second`);
await waitFor(async () => (await httpGet(url, { timeoutMs: 3000 })).status === 200, 60000, { message: `GET ${url} did not answer 200 within 60 s` });
const startedAtBefore = dockerRun(["inspect", "-f", "{{.State.StartedAt}}", TARGET]).stdout.trim();

const load = startLoad(url);
console.log(`drain this node now, in terminal B: kubectl drain ${TARGET} --ignore-daemonsets --timeout=120s`);

let tCordon = null;
let tEmpty = null;
let readyMin = null;
let allowedMin = null;
let syncReadyMin = null;
let syncBlocked = false;
const started = Date.now();

async function poll() {
  const [nodeText, podsText, pdbText] = await Promise.all([
    kubectlAsync(["get", "node", TARGET, "-o", "json"]),
    kubectlAsync(["get", "pods", "-n", NS, "-o", "json"]),
    kubectlAsync(["get", "pdb", "-n", NS, "-o", "json"]),
  ]);
  const node = JSON.parse(nodeText);
  const pods = JSON.parse(podsText).items;
  if (tCordon === null && node.spec?.unschedulable) tCordon = Date.now();
  if (tCordon === null) return;
  const api = pods.filter((p) => p.metadata.labels?.app === "daftar-api");
  const sync = pods.filter((p) => p.metadata.labels?.app === "stock-sync");
  const apiReady = api.filter(isReady);
  readyMin = readyMin === null ? apiReady.length : Math.min(readyMin, apiReady.length);
  const syncReady = sync.filter(isReady).length;
  syncReadyMin = syncReadyMin === null ? syncReady : Math.min(syncReadyMin, syncReady);
  const budgets = JSON.parse(pdbText).items;
  const apiAllowed = budgets.find((b) => selects(b, "daftar-api"))?.status?.disruptionsAllowed;
  if (typeof apiAllowed === "number") allowedMin = allowedMin === null ? apiAllowed : Math.min(allowedMin, apiAllowed);
  const syncAllowed = budgets.find((b) => b.metadata.name === "stock-sync")?.status?.disruptionsAllowed;
  const syncOnTarget = sync.filter((p) => p.spec.nodeName === TARGET && !p.metadata.deletionTimestamp).length;
  if (syncAllowed === 0 && syncOnTarget > 0) syncBlocked = true;
  const onTarget = pods.filter((p) => ["daftar-api", "stock-sync"].includes(p.metadata.labels?.app) && p.spec.nodeName === TARGET).length;
  const apiElsewhere = apiReady.filter((p) => p.spec.nodeName !== TARGET).length;
  if (onTarget === 0 && apiElsewhere >= 3) tEmpty = Date.now();
}

while (tEmpty === null) {
  const loopStart = Date.now();
  try {
    await poll();
  } catch (err) {
    console.error(`poll: ${err.message.split("\n")[0]}`);
  }
  if (tCordon === null && Date.now() - started > 5 * 60000) {
    await load.stop();
    stop("no drain seen in 5 minutes");
  }
  if (tCordon !== null && Date.now() - tCordon > 15 * 60000) {
    const counts = await load.stop();
    writeFacts({ [`${P}.drain_total_requests`]: counts.total, [`${P}.drain_failed_requests`]: counts.failed, [`${P}.drain_ready_api_min`]: readyMin, [`${P}.drain_api_pdb_allowed_min`]: allowedMin, [`${P}.drain_stock_sync_blocked`]: syncBlocked, [`${P}.drain_stock_sync_ready_min`]: syncReadyMin });
    stop("the node still has api or stock-sync Pods 15 minutes after the cordon: read kubectl get pdb -n kapra and the drain's output");
  }
  const wait = 500 - (Date.now() - loopStart);
  if (wait > 0) await sleep(wait);
}

await sleep(5000);
const counts = await load.stop();
const summary = [
  summaryLine(counts, "drain:"),
  `drained node:            ${TARGET}`,
  `fewest Ready api Pods:   ${readyMin}`,
  `api budget allowed, lowest:  ${allowedMin}`,
  `stock-sync Ready, lowest:    ${syncReadyMin}`,
];
for (const l of summary) console.log(l);
writeFacts({
  [`${P}.drain_total_requests`]: counts.total,
  [`${P}.drain_failed_requests`]: counts.failed,
  [`${P}.drain_ready_api_min`]: readyMin,
  [`${P}.drain_api_pdb_allowed_min`]: allowedMin,
  [`${P}.drain_stock_sync_blocked`]: syncBlocked,
  [`${P}.drain_stock_sync_ready_min`]: syncReadyMin,
});
console.log(`next: patch the node with docker restart ${TARGET}, then kubectl uncordon ${TARGET}`);

let back = false;
const waitStart = Date.now();
while (Date.now() - waitStart < 10 * 60000) {
  try {
    const n = JSON.parse(await kubectlAsync(["get", "node", TARGET, "-o", "json"]));
    const after = (await dockerRunAsync(["inspect", "-f", "{{.State.StartedAt}}", TARGET])).stdout.trim();
    if (nodeReady(n) && !n.spec?.unschedulable && after !== startedAtBefore) {
      back = true;
      break;
    }
  } catch {
    // the API server may not answer for a moment while a node restarts
  }
  await sleep(2000);
}
const startedAtAfter = (await dockerRunAsync(["inspect", "-f", "{{.State.StartedAt}}", TARGET])).stdout.trim();
const restarted = Boolean(startedAtAfter) && startedAtAfter !== startedAtBefore;
const uncordoned = !kubectlJson(["get", "node", TARGET]).spec?.unschedulable;
writeFacts({ [`${P}.node_restarted`]: restarted, [`${P}.uncordoned`]: uncordoned });
const last = `node restarted and uncordoned: ${restarted && uncordoned ? "yes" : "no"}`;
console.log(last);
if (!back) console.log(`run docker restart ${TARGET}, wait until it is Ready, then kubectl uncordon ${TARGET}, and run drain.mjs again`);

const resultsFile = path.join(here, "results.md");
let text = fs.existsSync(resultsFile) && !/Not recorded yet/.test(fs.readFileSync(resultsFile, "utf8")) ? fs.readFileSync(resultsFile, "utf8") : "# Lab 23.5 results\n\nYour own run, not the reference run.\n";
const section = `## The drain\n\n\`\`\`text\n${[...summary, last].join("\n")}\n\`\`\`\n`;
const re = /## The drain\n[\s\S]*?(?=\n## |$)/;
text = re.test(text) ? text.replace(re, section.trimEnd()) : `${text.trimEnd()}\n\n${section}`;
fs.writeFileSync(resultsFile, `${text.trimEnd()}\n`);
console.log("facts written: node toolkit/facts.js l23.5");
