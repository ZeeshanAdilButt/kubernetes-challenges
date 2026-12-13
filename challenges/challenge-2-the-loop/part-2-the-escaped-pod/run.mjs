// Challenge 2, part 2: one relabelled Pod has escaped its ReplicaSet. Record the proof.
//
//   cd challenges/challenge-2-the-loop/part-2-the-escaped-pod && node run.mjs

import { guard, kubectlJson } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { ESCAPED, currentReplicaSet, eventTimeMs, eventsFor, isTerminating, podFromMessage, podsFor, waitForMatching } from "../tools/loop.mjs";

guard("kc-c2");

// 1. Exactly one escaped Pod.
const escaped = podsFor(ESCAPED).filter((p) => !isTerminating(p));
if (escaped.length !== 1) {
  console.error(`found ${escaped.length} Pods with ${ESCAPED}: relabel exactly one Pod with app=daftar-escaped`);
  process.exit(1);
}
const esc = escaped[0];
console.log(`escaped Pod: ${esc.metadata.name}`);

// 2. The ReplicaSet has made up the count.
const matching = await waitForMatching(3, { timeoutMs: 120000 });
console.log(`Pods matching app=daftar-api, Ready: ${matching.length}`);

// 3. Owners, the hash, the ReplicaSet's count and its newest SuccessfulCreate event.
const rs = currentReplicaSet();
if (!rs) {
  console.error("no current ReplicaSet owned by deployment/daftar-api: kubectl get rs");
  process.exit(1);
}
const hash = rs.metadata.labels?.["pod-template-hash"];
const withHash = kubectlJson(["get", "pods", "-l", `pod-template-hash=${hash}`]).items.filter((p) => !isTerminating(p));
const created = eventsFor("ReplicaSet", rs.metadata.name, "SuccessfulCreate").sort((a, b) => eventTimeMs(b) - eventTimeMs(a));
const replacement = created.length ? podFromMessage(created[0].message) : null;
const fresh = kubectlJson(["get", "pod", esc.metadata.name]);

const facts = {
  "c2.p2.escaped_pod_name": esc.metadata.name,
  "c2.p2.escaped_owner_count": (fresh.metadata.ownerReferences ?? []).length,
  "c2.p2.escaped_phase": fresh.status?.phase ?? null,
  "c2.p2.matching_pods_count": matching.length,
  "c2.p2.daftar_pods_total_count": withHash.length,
  "c2.p2.replacement_pod_name": replacement,
  "c2.p2.replicaset_current_count": rs.status?.replicas ?? null,
};
writeFacts(facts);
console.log(`owner references on the escaped Pod: ${facts["c2.p2.escaped_owner_count"]}   phase: ${facts["c2.p2.escaped_phase"]}`);
console.log(`Pods with pod-template-hash=${hash}: ${withHash.length}   ReplicaSet ${rs.metadata.name} counts ${facts["c2.p2.replicaset_current_count"]}`);
console.log(`newest SuccessfulCreate: ${replacement}`);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c2.p2.*)`);
