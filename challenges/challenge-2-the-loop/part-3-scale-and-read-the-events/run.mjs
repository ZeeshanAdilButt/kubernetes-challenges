// Challenge 2, part 3: scale 3 -> 5 -> 2 -> 3 and read each decision in the events.
//
//   cd challenges/challenge-2-the-loop/part-3-scale-and-read-the-events && node run.mjs
//
// Events with the same reason and message are merged (the count goes up), and a busy
// ReplicaSet's similar events can be combined into one. So the created and deleted names
// come from the events when they name every Pod, and from the Pod list otherwise; the
// script says which it used.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { ESCAPED, currentReplicaSet, eventTimeMs, eventsFor, isTerminating, ownedReplicaSets, podFromMessage, podsFor, waitForMatching } from "../tools/loop.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

function stop(message) {
  console.error(message);
  process.exit(1);
}

guard("kc-c2");

// 1. The predictions, filled and committed.
const predictions = JSON.parse(fs.readFileSync(path.join(here, "predictions.json"), "utf8"));
if (Object.values(predictions).some((v) => v === null)) stop("fill predictions.json first, and commit it");
const git = (args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });
if (git(["ls-files", "--error-unmatch", "predictions.json"]).status !== 0 || git(["diff", "--quiet", "HEAD", "--", "predictions.json"]).status !== 0) {
  stop("commit predictions.json before you run: git add predictions.json && git commit -m \"Challenge 2 part 3: my predictions\"");
}

// 2. The escaped Pod, if any.
const escapedBefore = podsFor(ESCAPED).filter((p) => !isTerminating(p))[0] ?? null;
console.log(escapedBefore ? `escaped Pod: ${escapedBefore.metadata.name}` : "no escaped Pod found (part 2 leaves one)");

// 3. Start from 3.
kubectl(["scale", "deployment", "daftar-api", "--replicas=3"]);
await waitForMatching(3, { timeoutMs: 120000, noTerminating: true });
const rsCountBefore = ownedReplicaSets().length;
const rs = currentReplicaSet();
if (!rs) stop("no current ReplicaSet owned by deployment/daftar-api: kubectl get rs");
const rsName = rs.metadata.name;

const nameOf = (p) => p.metadata.name;
const sinceMs = (t) => Math.floor(t / 1000) * 1000; // event times have whole seconds
const newerThan = (list, t) => list.filter((e) => eventTimeMs(e) >= sinceMs(t));

// Names from the events when they name the same number of Pods as the Pod list shows, else from the Pod list.
function namesFrom(events, fallback) {
  const fromEvents = [...new Set(events.map((e) => podFromMessage(e.message)).filter(Boolean))].sort();
  const combined = events.some((e) => /combined from similar events/.test(e.message ?? "") || (e.count ?? 1) > 1);
  if (!combined && fromEvents.length === fallback.length) return { names: fromEvents, source: "events" };
  return { names: [...fallback].sort(), source: `the Pod list (the events named ${fromEvents.length}${combined ? ", some were combined" : ""})` };
}

// 4. Scale up to 5.
await sleep(1500);
const three = podsFor().filter((p) => !isTerminating(p)).map(nameOf);
const t1 = Date.now();
kubectl(["scale", "deployment", "daftar-api", "--replicas=5"]);
const five = await waitForMatching(5, { timeoutMs: 120000 });
await sleep(2000);
const createdEvents = newerThan(eventsFor("ReplicaSet", rsName, "SuccessfulCreate"), t1);
const up = namesFrom(createdEvents, five.map(nameOf).filter((n) => !three.includes(n)));
console.log(`scaled to 5: created ${up.names.length} (${up.names.join(", ")}), names from ${up.source}`);

// 5. Scale down to 2.
const fiveByAge = five.map((p) => ({ name: nameOf(p), created: Date.parse(p.metadata.creationTimestamp) }));
await sleep(1500);
const t2 = Date.now();
kubectl(["scale", "deployment", "daftar-api", "--replicas=2"]);
const two = await waitForMatching(2, { timeoutMs: 120000, noTerminating: true });
await sleep(2000);
const deletedEvents = newerThan(eventsFor("ReplicaSet", rsName, "SuccessfulDelete"), t2);
const down = namesFrom(deletedEvents, fiveByAge.map((p) => p.name).filter((n) => !two.map(nameOf).includes(n)));
console.log(`scaled to 2: deleted ${down.names.length} (${down.names.join(", ")}), names from ${down.source}`);

// Were the deleted ones the three newest? Newest first; equal times by name.
const newest3 = [...fiveByAge].sort((a, b) => b.created - a.created || a.name.localeCompare(b.name)).slice(0, 3).map((p) => p.name).sort();
const deletedWereNewest = JSON.stringify(newest3) === JSON.stringify([...down.names].sort());

// 6. The Deployment's side, and the ReplicaSet count.
const scaling = newerThan(eventsFor("Deployment", "daftar-api", "ScalingReplicaSet"), t1);
const rsCount = ownedReplicaSets().length;

// 7. The escaped Pod is untouched.
let untouched = false;
if (escapedBefore) {
  const r = podsFor(ESCAPED).find((p) => p.metadata.uid === escapedBefore.metadata.uid);
  untouched = Boolean(r) && !isTerminating(r) && r.status?.phase === "Running" && (r.metadata.ownerReferences ?? []).length === 0;
}

// 8. Back to 3.
kubectl(["scale", "deployment", "daftar-api", "--replicas=3"]);
await waitForMatching(3, { timeoutMs: 120000 });
const finalReplicas = kubectlJson(["get", "deployment", "daftar-api"]).spec.replicas;

// 9. Your predictions against the facts.
const actual = {
  scale_up_created_count: up.names.length,
  scale_down_deleted_count: down.names.length,
  escaped_pod_still_running: untouched,
  new_replicaset_on_scale: rsCount > rsCountBefore,
};
const matched = Object.keys(actual).filter((k) => predictions[k] === actual[k]).length;

const facts = {
  "c2.p3.scale_up_created_count": up.names.length,
  "c2.p3.scale_up_created_names": up.names,
  "c2.p3.scale_down_deleted_count": down.names.length,
  "c2.p3.scale_down_deleted_names": down.names,
  "c2.p3.deleted_were_newest": deletedWereNewest,
  "c2.p3.replicaset_count": rsCount,
  "c2.p3.scaling_events_count": scaling.length,
  "c2.p3.escaped_pod_untouched": untouched,
  "c2.p3.final_replicas": finalReplicas,
  "c2.p3.predictions_matched_count": matched,
};
writeFacts(facts);
console.log(`the three deleted were the three newest: ${deletedWereNewest ? "yes" : "no"}`);
console.log(`ScalingReplicaSet events since the first scale: ${scaling.length}   ReplicaSets: ${rsCount}`);
console.log(`escaped Pod untouched: ${untouched ? "yes" : "no"}   replicas now: ${finalReplicas}`);
for (const [k, v] of Object.entries(actual)) console.log(`  ${k.padEnd(26)} you said ${JSON.stringify(predictions[k])}, measured ${JSON.stringify(v)}`);
console.log(`predictions matched: ${matched} of 4`);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c2.p3.*)`);
