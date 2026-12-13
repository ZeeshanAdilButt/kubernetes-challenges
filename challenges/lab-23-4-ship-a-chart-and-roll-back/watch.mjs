// Lab 23.4: watch the Pods for a minute after the bad release, and record what you see.
//
//   node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
//
// The context guard first (kind-kc-c23 only), then a Helm 4 check. Reads only.
// Writes l23.4.bad_revision, bad_status_seen, pending_seen, old_ready_min, new_ready_max and
// failed_scheduling_seen.

import { guard, kubectlJson, sleep } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { LAB, MODULE, NS, history, releasePods, requireHelm4, values } from "./run.mjs";

const P = `l${LAB}`;
guard(MODULE, { quiet: true });
console.log("context kind-kc-c23: ok");
requireHelm4();

const h = history();
const newest = h[h.length - 1];
if (values(newest.revision).env?.VERSION !== "1.1.0") {
  console.log("ship release 1.1 first");
  process.exit(1);
}
console.log(`watching the Pods of revision ${newest.revision} for 60 s, a sample every 2 s`);

let pendingSeen = false;
let oldMin = Infinity;
let newMax = 0;
const started = Date.now();
while (Date.now() - started < 60000) {
  const pods = releasePods();
  const pending = pods.filter((p) => p.phase === "Pending").length;
  const oldReady = pods.filter((p) => p.ready && p.version === "1.0.0").length;
  const newReady = pods.filter((p) => p.ready && p.version === "1.1.0").length;
  if (pending > 0) pendingSeen = true;
  oldMin = Math.min(oldMin, oldReady);
  newMax = Math.max(newMax, newReady);
  console.log(`t ${String(Math.round((Date.now() - started) / 1000)).padStart(2)} s   Pending ${pending}   ready 1.0.0 ${oldReady}   ready 1.1.0 ${newReady}`);
  await sleep(2000);
}

const names = new Set(releasePods().map((p) => p.name));
const events = kubectlJson(["get", "events", "-n", NS, "--field-selector", "type=Warning"]).items;
const failedScheduling = events.some((e) => e.reason === "FailedScheduling" && (names.has(e.involvedObject?.name) || String(e.involvedObject?.name).startsWith("daftar-api-")) && /node affinity\/selector/.test(e.message ?? ""));

writeFacts({
  [`${P}.bad_revision`]: newest.revision,
  [`${P}.bad_status_seen`]: newest.status,
  [`${P}.pending_seen`]: pendingSeen,
  [`${P}.old_ready_min`]: oldMin === Infinity ? 0 : oldMin,
  [`${P}.new_ready_max`]: newMax,
  [`${P}.failed_scheduling_seen`]: failedScheduling,
});
console.log(`helm said ${newest.status} for revision ${newest.revision}; Pending seen: ${pendingSeen ? "yes" : "no"}; ready 1.0.0 Pods never fell below ${oldMin === Infinity ? 0 : oldMin}; ready 1.1.0 Pods: ${newMax}`);
