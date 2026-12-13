// Challenge 17 part 1: what kubeadm built. Reads only; changes nothing on the control plane.
//
//   node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs [--record]
//
// Reads /kind/kubeadm.conf, the kubeadm-config ConfigMap, the folders in /etc/kubernetes and
// the audit flags of the API server, and asks kubeadm for a join command. The join line is
// checked for its shape only: it is never printed, stored or written to a fact, and the
// token the script made is deleted again. Facts: c17.p1.*.

import { guard, dockerExec, kubectl } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NODE, summarizeKubeadmConf, clusterConfigHasAudit, readListing, auditFlagNames, joinShapeOk, joinTokenId, reporter, writeResults } from "../lib.mjs";

guard(17);

const here = path.dirname(fileURLToPath(import.meta.url));
const COMMAND = "node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs";
const out = reporter();
const yes = (b) => (b ? "yes" : "no");

// 1. The file kind wrote for kubeadm
const conf = summarizeKubeadmConf(dockerExec(NODE, ["cat", "/kind/kubeadm.conf"]).stdout);

// 2. What upload-config saved
const clusterConfig = kubectl(["get", "configmap", "kubeadm-config", "-n", "kube-system", "-o", "jsonpath={.data.ClusterConfiguration}"]);
const hasAudit = clusterConfigHasAudit(clusterConfig);

// 3. The files the phases left
const list = (dir) => readListing(dockerExec(NODE, ["ls", "-1p", dir]).stdout);
const etc = list("/etc/kubernetes");
const manifests = list("/etc/kubernetes/manifests");
const pki = list("/etc/kubernetes/pki");
const etcdPki = list("/etc/kubernetes/pki/etcd");
const kubeconfigFiles = etc.files.filter((f) => f.endsWith(".conf"));

// 4. The audit flags in the API server's static Pod file
const flags = auditFlagNames(dockerExec(NODE, ["grep", "-o", "-e", "--audit-[a-z-]*", "/etc/kubernetes/manifests/kube-apiserver.yaml"], { allowFail: true }).stdout);

// 5. The join command: shape only. Its text stays in this function and is never printed.
function checkJoin() {
  const r = dockerExec(NODE, ["kubeadm", "token", "create", "--print-join-command"], { allowFail: true });
  if (r.code !== 0) return { ok: false, deleted: false };
  const ok = joinShapeOk(r.stdout);
  const id = joinTokenId(r.stdout);
  const deleted = id ? dockerExec(NODE, ["kubeadm", "token", "delete", id], { allowFail: true }).code === 0 : false;
  return { ok, deleted };
}
const join = checkJoin();

out.say(`kubeadm config:     ${conf.apiVersion ?? "not found"}, skipPhases: ${conf.skipPhases.join(", ") || "none"}`);
out.say(`documents:          ${conf.kinds.join(", ")}`);
out.say(`kubeadm-config:     apiServer.extraArgs has audit-policy-file: ${yes(hasAudit)}`);
out.say(`kubeconfig files:   ${kubeconfigFiles.length}   static Pod files: ${manifests.files.length}   pki files: ${pki.files.length}   pki/etcd files: ${etcdPki.files.length}`);
out.say(`audit flags:        ${flags.join(", ") || "none"}`);
out.say(`join command:       ${join.ok ? "has --token and a sha256 CA hash (token not recorded)" : "not of the expected shape (token not recorded)"}`);
out.say(`join token:         ${join.deleted ? "the token this script made was deleted again" : "not deleted: it ends by itself in 24 hours (kubeadm token list)"}`);

writeFacts({
  "c17.p1.kubeadm_api_version": conf.apiVersion,
  "c17.p1.init_skip_phases": conf.skipPhases.join(","),
  "c17.p1.kubeadm_conf_kinds": conf.kinds.join(","),
  "c17.p1.kubeadm_config_has_audit": hasAudit,
  "c17.p1.kubeconfig_files": kubeconfigFiles.length,
  "c17.p1.static_pod_files": manifests.files.length,
  "c17.p1.pki_files": pki.files.length,
  "c17.p1.etcd_pki_files": etcdPki.files.length,
  "c17.p1.audit_flags": flags.join(","),
  "c17.p1.join_command_shape_ok": join.ok,
});
out.say("facts written: c17.p1 (node toolkit/facts.js c17.p1)");

if (process.argv.includes("--record")) {
  writeResults(here, "Challenge 17 part 1: results", COMMAND, out.lines);
  console.log("results.md written");
}
