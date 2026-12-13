// Challenge 2, part 1: delete one Pod and record who brings it back.
//
//   cd challenges/challenge-2-the-loop/part-1-delete-and-come-back && node run.mjs
//
// Deletes the matching Pod whose name sorts first, waits for 3 Ready Pods again, then reads
// the replacement's owner, the ReplicaSet's SuccessfulCreate events and the ReplicaSet count.

import { guard, kubectl, kubectlJson, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { SELECTOR, currentReplicaSet, eventsFor, isTerminating, ownedReplicaSets, podsFor, waitForMatching, podFromMessage } from "../tools/loop.mjs";

guard("kc-c2");

// 1. The Deployment exists and has 3 ready replicas.
try {
  await waitFor(() => {
    const d = kubectlJson(["get", "deployment", "daftar-api"]);
    return (d.status?.readyReplicas ?? 0) === 3;
  }, 120000, { intervalMs: 2000 });
} catch {
  console.error("deployment/daftar-api does not have 3 ready replicas after 120 s: fix the template label, kubectl apply -f deployment.yaml, kubectl rollout status deployment/daftar-api");
  process.exit(1);
}

// 2. The current ReplicaSet and the three Pods it owns.
const rs = currentReplicaSet();
if (!rs) {
  console.error("no ReplicaSet owned by deployment/daftar-api: kubectl get rs");
  process.exit(1);
}
const rsName = rs.metadata.name;
const ownedBy = (p) => (p.metadata.ownerReferences ?? []).some((o) => o.kind === "ReplicaSet" && o.name === rsName);
const before = podsFor().filter((p) => !isTerminating(p) && ownedBy(p)).map((p) => p.metadata.name).sort();
if (before.length !== 3) {
  console.error(`expected 3 Pods owned by ${rsName}, found ${before.length}: kubectl get pods --show-labels`);
  process.exit(1);
}
console.log(`ReplicaSet ${rsName} owns ${before.join(", ")}`);

// 3. Delete the Pod whose name sorts first, and wait for 3 again.
const deleted = before[0];
kubectl(["delete", "pod", deleted, "--wait=false"]);
console.log(`deleted ${deleted}`);
const after = (await waitForMatching(3, { timeoutMs: 120000 })).map((p) => p.metadata.name).sort();
console.log(`3 Ready Pods again: ${after.join(", ")}`);

// 4. The replacement, its owner, the events and the ReplicaSet count.
const replacement = after.find((n) => !before.includes(n)) ?? null;
const pod = replacement ? kubectlJson(["get", "pod", replacement]) : null;
const owner = pod?.metadata?.ownerReferences?.[0]?.name ?? null;
const survivors = before.filter((n) => n !== deleted);
const reused = after.filter((n) => before.includes(n) && !survivors.includes(n)).length;

// The event for the replacement can arrive a moment after the Pod; wait up to 10 s for it.
let created = [];
try {
  created = await waitFor(() => {
    const list = eventsFor("ReplicaSet", rsName, "SuccessfulCreate");
    return list.some((e) => podFromMessage(e.message) === replacement || /combined from similar events/.test(e.message ?? "")) ? list : false;
  }, 10000, { intervalMs: 1000 });
} catch {
  created = eventsFor("ReplicaSet", rsName, "SuccessfulCreate");
}
const rsCount = ownedReplicaSets().length;

const facts = {
  "c2.p1.replicaset_name": rsName,
  "c2.p1.deleted_pod_name": deleted,
  "c2.p1.replacement_pod_name": replacement,
  "c2.p1.replacement_owner_name": owner,
  "c2.p1.pods_after_delete_count": after.length,
  "c2.p1.names_reused_count": reused,
  "c2.p1.replicaset_created_events_count": created.length,
  "c2.p1.replicaset_count": rsCount,
};
writeFacts(facts);
console.log(`replacement ${replacement}, owner ReplicaSet/${owner}`);
console.log(`SuccessfulCreate events on ${rsName}: ${created.length}   ReplicaSets owned by the Deployment: ${rsCount}`);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c2.p1.*); selector ${SELECTOR}`);
