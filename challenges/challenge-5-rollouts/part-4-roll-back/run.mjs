// run.mjs: challenge 5 part 4, a bad version under load and its roll back (terminal A).
//   node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs
// It applies your files, starts the load and waits for you to release the bad version in
// terminal B, then watches the Deployment every 500 ms until the undo is complete:
//   the bad template (VERSION=2.0.0 or an image other than daftar-api:1.0.0)
//   the condition Progressing=False with reason ProgressDeadlineExceeded
//   the template back on VERSION=1.0.0 and daftar-api:1.0.0 (your undo)
//   the rollout complete again
// Then 3 s more load, the summary line, facts c5.p4.* and results.md. Gives up after 8 minutes.

import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlAsync, sleep } from "../../../toolkit/kube.js";
import { startLoad, summaryLine } from "../../../toolkit/load.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { makeSay, freshApply, loadAddress, writeResults } from "../trials.mjs";

guard(5);

const dir = fileURLToPath(new URL(".", import.meta.url));
const COMMAND = "node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs";
const GOOD_IMAGE = "daftar-api:1.0.0";
const TIMEOUT_MS = 8 * 60 * 1000;
const { say, lines } = makeSay();

/** VERSION and image of the daftar-api container in a Pod template. */
function templateInfo(template) {
  const c = (template?.spec?.containers ?? []).find((x) => x.name === "daftar-api") ?? {};
  const env = Object.fromEntries((c.env ?? []).map((e) => [e.name, e.value]));
  return { version: env.VERSION, image: c.image };
}

const isBad = (t) => t.version === "2.0.0" || (t.image !== undefined && t.image !== GOOD_IMAGE);
const isGood = (t) => t.version === "1.0.0" && t.image === GOOD_IMAGE;
const seconds = (a, b) => Math.round((b - a) / 100) / 10;

writeFacts(Object.fromEntries(["total_requests", "failed_requests", "refused_requests", "reset_requests", "timeout_requests", "http5xx_requests", "deadline_exceeded_s", "undo_complete_s", "bad_ready_pods_max", "revision_final"].map((n) => [`c5.p4.${n}`, undefined])));

freshApply(dir);
say("applied service.yaml and deployment.yaml from part-4-roll-back");
kubectl(["rollout", "status", "deployment/daftar-api", "--timeout=180s"]);
const url = await loadAddress(say);
const load = startLoad(url, { workers: 8, everyMs: 100, slowMs: 200, timeoutMs: 3000 });
say(`load running against ${url.replace(/\/$/, "")}. Ready for the bad release: run the commands of part 4 in a second terminal.`);

const t = { bad: null, deadline: null, undo: null, complete: null };
let badReadyMax = 0;
let revision = null;
const started = Date.now();
let lastError = null;

const waitingFor = () => {
  if (t.bad === null) return "the bad release (kubectl set env deployment/daftar-api VERSION=2.0.0 WARMUP_MS=600000 in terminal B)";
  if (t.deadline === null && t.undo === null) return "the progress deadline report (is progressDeadlineSeconds: 60 in your deployment.yaml?)";
  if (t.undo === null) return "the undo (kubectl rollout undo deployment/daftar-api in terminal B)";
  return "the rollout to complete after the undo (kubectl get pods)";
};

while (t.complete === null) {
  if (Date.now() - started > TIMEOUT_MS) break;
  const began = Date.now();
  try {
    const d = JSON.parse(await kubectlAsync(["get", "deployment", "daftar-api", "-o", "json"]));
    const rsList = JSON.parse(await kubectlAsync(["get", "rs", "-l", "app=daftar-api", "-o", "json"])).items ?? [];
    const now = Date.now();
    const tpl = templateInfo(d.spec?.template);
    revision = Number(d.metadata?.annotations?.["deployment.kubernetes.io/revision"] ?? NaN);
    for (const rs of rsList) {
      if (isBad(templateInfo(rs.spec?.template))) badReadyMax = Math.max(badReadyMax, rs.status?.readyReplicas ?? 0);
    }
    if (t.bad === null && isBad(tpl)) {
      t.bad = now;
      say(`bad release seen: VERSION=${tpl.version} image ${tpl.image}`);
    }
    const progressing = (d.status?.conditions ?? []).find((c) => c.type === "Progressing");
    if (t.bad !== null && t.deadline === null && t.undo === null && progressing?.status === "False" && progressing?.reason === "ProgressDeadlineExceeded") {
      t.deadline = now;
      say(`ProgressDeadlineExceeded after ${seconds(t.bad, t.deadline)} s`);
    }
    if (t.bad !== null && t.undo === null && isGood(tpl)) {
      t.undo = now;
      say(t.deadline === null ? "undo seen before the deadline report: next time wait for rollout status to exit first" : "undo seen: template back on VERSION=1.0.0");
    }
    if (t.undo !== null) {
      const s = d.status ?? {};
      const others = rsList.filter((rs) => rs.metadata?.name && (rs.status?.replicas ?? 0) > 0 && !isGood(templateInfo(rs.spec?.template)));
      const done = (s.observedGeneration ?? 0) >= (d.metadata?.generation ?? 0) && s.updatedReplicas === 3 && s.availableReplicas === 3 && (s.replicas ?? 0) === 3 && others.length === 0;
      if (done) {
        t.complete = now;
        say(`rollout complete again ${seconds(t.undo, t.complete)} s after the undo`);
      }
    }
  } catch (err) {
    lastError = err;
  }
  const wait = 500 - (Date.now() - began);
  if (wait > 0) await sleep(wait);
}

if (t.complete !== null) await sleep(3000);
const counts = await load.stop();
say(summaryLine(counts, "part 4:"));

const facts = {
  "c5.p4.total_requests": counts.total,
  "c5.p4.failed_requests": counts.failed,
  "c5.p4.refused_requests": counts.refused,
  "c5.p4.reset_requests": counts.reset,
  "c5.p4.timeout_requests": counts.timeout,
  "c5.p4.http5xx_requests": counts.http5xx,
  "c5.p4.bad_ready_pods_max": badReadyMax,
  "c5.p4.revision_final": Number.isNaN(revision) ? null : revision,
};
if (t.bad !== null && t.deadline !== null) facts["c5.p4.deadline_exceeded_s"] = seconds(t.bad, t.deadline);
if (t.undo !== null && t.complete !== null) facts["c5.p4.undo_complete_s"] = seconds(t.undo, t.complete);

if (t.complete === null) {
  say(`timed out after 8 minutes waiting for ${waitingFor()}${lastError ? ` (last kubectl error: ${lastError.message.split("\n")[0]})` : ""}`);
  writeFacts(facts);
  writeResults(dir, "challenge 5 part 4", COMMAND, lines, "The run timed out. Read the last line, then run again.");
  process.exit(1);
}

say(`bad ReplicaSet ready Pods, most at once: ${badReadyMax}`);
say(`revision at the end: ${facts["c5.p4.revision_final"]}`);
say("facts written: c5.p4");
writeFacts(facts);
writeResults(dir, "challenge 5 part 4", COMMAND, lines, "Facts written: run `node toolkit/facts.js c5.p4` to see them.");
