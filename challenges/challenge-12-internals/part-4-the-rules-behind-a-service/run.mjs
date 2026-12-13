// Challenge 12 part 4: the rules behind a Service, and the node.
//
//   node challenges/challenge-12-internals/part-4-the-rules-behind-a-service/run.mjs
//
// It scales deployment/daftar-api in c12 to 2, 3 and 0 replicas and, after each, reads the
// iptables rules kube-proxy wrote for c12/daftar-api with iptables-save (read only). Then it
// scales back to 2 and reads the kubelet, crictl, CNI and storage facts of the node. Nothing
// edits iptables or a node file.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { dockerExec, guard, kubectl, kubectlJson, kubectlRun, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { printer, readPrediction, readRules, writeResultsSection } from "../common.mjs";

guard(12);

const here = path.dirname(fileURLToPath(import.meta.url));
const P4 = "challenges/challenge-12-internals/part-4-the-rules-behind-a-service";
const NODE = "kc-c12-control-plane";
const facts = {};
const { lines, say } = printer();

const guess = readPrediction(path.join(here, "prediction.json"), "endpoint_rules_at_zero_guess");
if (typeof guess !== "number") {
  console.error("write your guess in prediction.json and commit it first");
  process.exit(1);
}
facts["c12.p4.prediction_endpoint_rules_at_zero"] = guess;

if (kubectlRun(["get", "deployment", "daftar-api", "-n", "c12"]).code !== 0 || kubectlRun(["get", "service", "daftar-api", "-n", "c12"]).code !== 0) {
  console.error(`apply the Deployment and the Service first: kubectl apply -f ${P4}/deployment.yaml -f ${P4}/service.yaml`);
  process.exit(1);
}

const iptables = (table) => dockerExec(NODE, ["iptables-save", ...(table ? ["-t", table] : [])]).stdout;

function sliceEndpoints() {
  const slices = kubectlJson(["get", "endpointslices", "-n", "c12", "-l", "kubernetes.io/service-name=daftar-api"]).items;
  const out = [];
  for (const s of slices) {
    const port = s.ports?.[0]?.port;
    for (const e of s.endpoints ?? []) if (e.conditions?.ready !== false) for (const a of e.addresses ?? []) out.push(`${a}:${port}`);
  }
  return out.sort();
}

const proxyConf = kubectlJson(["get", "configmap", "kube-proxy", "-n", "kube-system"]).data?.["config.conf"] ?? "";
const mode = ((proxyConf.match(/^mode:\s*"?([^"\n]*)"?\s*$/m) ?? [])[1] ?? "").trim() || "iptables (empty mode means the default)";
facts["c12.p4.proxy_mode"] = mode.startsWith("iptables") ? "iptables" : mode;
const clusterIp = kubectlJson(["get", "service", "daftar-api", "-n", "c12"]).spec.clusterIP;
facts["c12.p4.cluster_ip"] = clusterIp;
say(`proxy mode:           ${facts["c12.p4.proxy_mode"]}   cluster IP: ${clusterIp}`);

const at = {};
for (const n of [2, 3, 0]) {
  kubectl(["scale", "deployment/daftar-api", "-n", "c12", `--replicas=${n}`]);
  await waitFor(() => sliceEndpoints().length === n, 90000, { intervalMs: 1000, message: `the EndpointSlice did not list ${n} ready endpoints within 90 s` });
  let rules = null;
  await waitFor(() => {
    rules = readRules(iptables("nat"), n === 0 ? iptables() : "");
    return rules.endpointRules === n && (n !== 0 || rules.reject);
  }, 30000, { intervalMs: 1000 }).catch(() => false);
  at[n] = { ...rules, slice: sliceEndpoints() };
  facts[`c12.p4.endpoint_rules_at_${n}`] = rules.endpointRules;
}
facts["c12.p4.dnat_matches_slice"] = at[2].targets.length === 2 && JSON.stringify(at[2].targets) === JSON.stringify(at[2].slice);
facts["c12.p4.first_probability_at_3"] = at[3].probability ?? "";
facts["c12.p4.no_endpoints_reject_at_0"] = at[0].reject;
kubectl(["scale", "deployment/daftar-api", "-n", "c12", "--replicas=2"]);
say(`endpoint rules:       ${at[2].endpointRules} at 2 replicas, ${at[3].endpointRules} at 3, ${at[0].endpointRules} at 0   DNAT matches the EndpointSlice: ${facts["c12.p4.dnat_matches_slice"] ? "yes" : "no"}`);
say(`first probability:    ${at[3].probability ?? "none"} at 3 replicas`);
say(`no endpoints:         ${at[0].reject ? "REJECT rule present" : "no REJECT rule found"}`);
say(`your guess at 0:      ${guess}`);

// The node.
await waitFor(() => sliceEndpoints().length === 2, 90000, { intervalMs: 1000 }).catch(() => false);
const kubeletActive = dockerExec(NODE, ["systemctl", "is-active", "kubelet"], { allowFail: true }).stdout.trim();
const kubeletPod = kubectlJson(["get", "pods", "-A"]).items.some((p) => p.metadata.name.startsWith("kubelet"));
const crictl = dockerExec(NODE, ["crictl", "ps", "--name", "daftar-api", "-q"], { allowFail: true }).stdout.split("\n").filter((l) => l.trim()).length;
const cniFiles = dockerExec(NODE, ["ls", "/etc/cni/net.d"]).stdout.split("\n").map((s) => s.trim()).filter(Boolean).sort();
let types = [];
let ipam = "";
const conf = dockerExec(NODE, ["cat", "/etc/cni/net.d/10-kindnet.conflist"], { allowFail: true });
if (conf.code === 0) {
  try {
    const list = JSON.parse(conf.stdout);
    types = (list.plugins ?? []).map((p) => p.type);
    ipam = (list.plugins ?? []).map((p) => p.ipam?.type).find(Boolean) ?? "";
  } catch { types = []; }
}
const csi = kubectlJson(["get", "csidrivers"]).items.length;
const classes = kubectlJson(["get", "storageclass"]).items;
const def = classes.find((c) => c.metadata?.annotations?.["storageclass.kubernetes.io/is-default-class"] === "true");
Object.assign(facts, {
  "c12.p4.kubelet_active": kubeletActive,
  "c12.p4.kubelet_is_a_pod": kubeletPod,
  "c12.p4.crictl_daftar_containers": crictl,
  "c12.p4.cni_config_files": cniFiles.join(","),
  "c12.p4.cni_plugin_types": types.join(","),
  "c12.p4.cni_ipam_type": ipam,
  "c12.p4.csi_drivers_count": csi,
  "c12.p4.default_provisioner": def?.provisioner ?? "",
});
say(`kubelet:              ${kubeletActive}, ${kubeletPod ? "and a Pod named kubelet exists" : "not a Pod"}`);
say(`daftar-api containers in crictl: ${crictl}`);
say(`CNI config:           ${cniFiles.join(", ")} (${types.join(", ")}; ipam ${ipam || "none"})`);
say(`CSI drivers:          ${csi}   default provisioner: ${def?.provisioner ?? "none"}`);

writeFacts(facts);
writeResultsSection(path.join(here, "results.md"), {
  title: "Results: challenge 12 part 4",
  heading: "run.mjs",
  command: `node ${P4}/run.mjs`,
  lines,
  note: "The rules kube-proxy wrote at 2, 3 and 0 replicas, and the node's parts.",
});
console.log("facts written: c12.p4 (node toolkit/facts.js c12.p4)");
process.exit(0);
