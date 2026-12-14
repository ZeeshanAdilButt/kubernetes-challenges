// Challenge 12 part 2: the life of an apply and a watch.
//
//   node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs
//
// It deletes deployment/web in c12 (if it is there) so the apply below is a create, applies
// web.yaml with -v=6 and keeps the Response lines for /deployments, reads the events and the
// stored Pod, tries the same apply as the ServiceAccount c12:default (refused), and watches a
// ConfigMap of its own while it creates, labels, annotates and deletes it.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { compareResourceVersions, guard, kubectl, kubectlAsync, kubectlJson, kubectlRun, kubectlSpawn, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { printer, readPrediction, responsePairs, writeResultsSection } from "../common.mjs";

guard(12);

const here = path.dirname(fileURLToPath(import.meta.url));
const P2 = "challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch";
const WEB = path.join(here, "web.yaml");
const facts = {};
const { lines, say } = printer();

const guess = readPrediction(path.join(here, "prediction.json"), "first_request_guess");
if (guess === null || String(guess).trim() === "") {
  console.error("write your guess in prediction.json and commit it first");
  process.exit(1);
}
facts["c12.p2.prediction_first_request"] = String(guess);

// 1. Who you are.
const who = kubectlJson(["auth", "whoami"]);
const user = who.status?.userInfo ?? {};
facts["c12.p2.whoami_username"] = user.username ?? "";
facts["c12.p2.whoami_groups"] = (user.groups ?? []).join(",");
say(`you are:         ${user.username}  (${(user.groups ?? []).join(", ")})`);

// 2. Make the apply a create.
kubectl(["delete", "deployment", "web", "-n", "c12", "--ignore-not-found", "--wait=true"]);
await waitFor(() => kubectlJson(["get", "pods", "-n", "c12", "-l", "app=web"]).items.length === 0, 120000, { message: "the Pods of the old web Deployment were not gone after 120 s" });

// 3. The apply, as HTTP requests.
const apply = kubectlRun(["apply", "-f", WEB, "-v=6"]);
if (apply.code !== 0) {
  console.error(`kubectl apply -f ${P2}/web.yaml failed: ${apply.stderr.trim().split("\n").pop()}`);
  process.exit(1);
}
const pairs = responsePairs(apply.stderr);
facts["c12.p2.apply_requests"] = pairs.join(", ");
say(`apply:           ${pairs.join(", ") || "(no Response lines for /deployments: check -v=6)"}`);

// 4. The rollout, then what the watches did.
kubectl(["rollout", "status", "deployment/web", "-n", "c12", "--timeout=120s"]);
const deploy = kubectlJson(["get", "deployment", "web", "-n", "c12"]);
const rsList = kubectlJson(["get", "replicasets", "-n", "c12", "-l", "app=web"]).items;
const pod = kubectlJson(["get", "pods", "-n", "c12", "-l", "app=web"]).items.filter((p) => !p.metadata.deletionTimestamp)[0];
const controllerUids = new Set([deploy.metadata.uid, ...rsList.map((r) => r.metadata.uid)]);
await waitFor(() => {
  const ev = kubectlJson(["get", "events", "-n", "c12"]).items;
  return ev.some((e) => e.involvedObject?.uid === pod.metadata.uid && e.reason === "Started");
}, 30000).catch(() => false);
const events = kubectlJson(["get", "events", "-n", "c12"]).items
  .sort((a, b) => String(a.metadata.creationTimestamp).localeCompare(String(b.metadata.creationTimestamp))
    || Number(a.metadata.resourceVersion) - Number(b.metadata.resourceVersion));
const uniq = (list) => list.filter((x, i) => list.indexOf(x) === i);
const controllerReasons = uniq(events.filter((e) => controllerUids.has(e.involvedObject?.uid)).map((e) => e.reason));
const podReasons = uniq(events.filter((e) => e.involvedObject?.uid === pod.metadata.uid).map((e) => e.reason));
facts["c12.p2.controller_event_reasons"] = controllerReasons.join(",");
facts["c12.p2.pod_event_reasons"] = podReasons.join(",");
say(`controllers:     ${controllerReasons.join(", ")}`);
say(`Pod events:      ${podReasons.join(", ")}`);

// 5. What admission added to the stored Pod.
const spec = pod.spec ?? {};
const tokenVolume = (spec.volumes ?? []).some((v) => v.name.startsWith("kube-api-access-"));
const tol300 = (spec.tolerations ?? []).filter((t) => t.tolerationSeconds === 300).length;
const memLimit = spec.containers?.[0]?.resources?.limits?.memory ?? "";
const condTrue = (pod.status?.conditions ?? []).filter((c) => c.status === "True").map((c) => c.type);
Object.assign(facts, {
  "c12.p2.admission_service_account": spec.serviceAccountName ?? "",
  "c12.p2.admission_token_volume": tokenVolume,
  "c12.p2.admission_tolerations_300": tol300,
  "c12.p2.admission_memory_limit": memLimit,
  "c12.p2.conditions_true": condTrue.join(","),
});
say(`admission added: serviceAccountName ${spec.serviceAccountName}, token volume ${tokenVolume ? "yes" : "no"}, ${tol300} tolerations of 300 s, memory limit ${memLimit}`);
say(`conditions True: ${condTrue.join(", ")}`);

// 6. The same apply as the namespace's default ServiceAccount: refused by authorization.
const asSa = kubectlRun(["apply", "-f", WEB, "--as=system:serviceaccount:c12:default"]);
const forbidden = asSa.code !== 0 && /forbidden/i.test(asSa.stderr);
facts["c12.p2.as_default_sa_status"] = forbidden ? 403 : asSa.code === 0 ? 200 : asSa.code;
say(`as c12:default:  ${forbidden ? "403 Forbidden" : `not refused (exit ${asSa.code})`}`);

// 7. A watch from a known resource version.
kubectl(["delete", "configmap", "watch-run", "-n", "c12", "--ignore-not-found"]);
const rv = kubectlJson(["get", "configmaps", "-n", "c12"]).metadata.resourceVersion;
const child = kubectlSpawn(["get", "--raw", `/api/v1/namespaces/c12/configmaps?watch=1&resourceVersion=${rv}`]);
const seen = [];
let buf = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    try {
      const ev = JSON.parse(line);
      if (ev.object?.metadata?.name === "watch-run") seen.push({ type: ev.type, rv: ev.object.metadata.resourceVersion });
    } catch { /* a partial line; the rest comes later */ }
  }
});
await kubectlAsync(["create", "configmap", "watch-run", "-n", "c12", "--from-literal=step=one"]);
await kubectlAsync(["label", "configmap", "watch-run", "-n", "c12", "step=two"]);
await kubectlAsync(["annotate", "configmap", "watch-run", "-n", "c12", "note=three"]);
await kubectlAsync(["delete", "configmap", "watch-run", "-n", "c12"]);
await waitFor(() => seen.some((e) => e.type === "DELETED"), 30000, { intervalMs: 200 }).catch(() => false);
child.kill();
const versions = seen.map((e) => e.rv);
const increasing = versions.length > 1 && versions.every((v, i) => i === 0 || compareResourceVersions(versions[i - 1], v) === -1);
facts["c12.p2.watch_types"] = seen.map((e) => e.type).join(",");
facts["c12.p2.watch_versions"] = versions.join(",");
facts["c12.p2.watch_versions_increasing"] = increasing;
say(`watch:           ${seen.map((e) => `${e.type} ${e.rv}`).join(", ") || "no events seen"}   versions increasing: ${increasing ? "yes" : "no"}`);
say(`your guess was:  ${guess}`);

writeFacts(facts);
writeResultsSection(path.join(here, "results.md"), {
  title: "Results: challenge 12 part 2",
  heading: "run.mjs",
  command: `node ${P2}/run.mjs`,
  lines,
  note: "One apply, every step with its evidence, and a watch whose versions only grow.",
});
console.log("facts written: c12.p2 (node toolkit/facts.js c12.p2)");
process.exit(0);
