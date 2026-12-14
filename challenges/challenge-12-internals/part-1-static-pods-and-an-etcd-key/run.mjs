// Challenge 12 part 1: static Pods and an etcd key.
//
//   node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs
//
// It only reads the node: the static Pod files, the file that names --etcd-servers, the mirror
// Pods. It deletes one object in kube-system, the scheduler's mirror Pod, which the kubelet
// recreates, and checks the scheduler's container did not change. Then it reads one etcd key,
// your ConfigMap c12/kapra-settings, with etcdctl get (no put, del, snapshot or defrag).

import path from "node:path";
import { fileURLToPath } from "node:url";
import { dockerExec, guard, kubectl, kubectlJson, kubectlRun, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { printer, writeResultsSection } from "../common.mjs";

guard(12);

const here = path.dirname(fileURLToPath(import.meta.url));
const P1 = "challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key";
const NODE = "kc-c12-control-plane";
const SCHED = "kube-scheduler-kc-c12-control-plane";
const ETCD_POD = "etcd-kc-c12-control-plane";
const ETCDCTL = [
  "exec", "-n", "kube-system", ETCD_POD, "--", "etcdctl",
  "--endpoints=https://127.0.0.1:2379",
  "--cacert=/etc/kubernetes/pki/etcd/ca.crt",
  "--cert=/etc/kubernetes/pki/etcd/server.crt",
  "--key=/etc/kubernetes/pki/etcd/server.key",
];
const KEY = "/registry/configmaps/c12/kapra-settings";

const facts = {};
const { lines, say } = printer();
const lines1 = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function finish(code) {
  writeFacts(facts);
  writeResultsSection(path.join(here, "results.md"), {
    title: "Results: challenge 12 part 1",
    heading: "run.mjs",
    command: `node ${P1}/run.mjs`,
    lines,
    note: code === 0 ? "Static Pods, a mirror Pod deleted and recreated, and one etcd key." : "Stopped early; see the last line.",
  });
  console.log("facts written: c12.p1 (node toolkit/facts.js c12.p1)");
  process.exit(code);
}

// 1. The static Pod files and the one that names etcd-servers.
const files = lines1(dockerExec(NODE, ["ls", "/etc/kubernetes/manifests"]).stdout).sort();
facts["c12.p1.static_pod_files"] = files.length;
facts["c12.p1.static_pod_file_names"] = files.join(",");
say(`static Pod files:     ${files.length}  (${files.join(", ")})`);

const grep = dockerExec(NODE, ["grep", "-l", "-r", "etcd-servers", "/etc/kubernetes/manifests"], { allowFail: true });
const etcdFiles = lines1(grep.stdout).map((f) => path.posix.basename(f)).sort();
facts["c12.p1.etcd_servers_files"] = etcdFiles.join(",");
say(`names etcd-servers:   ${etcdFiles.join(", ") || "none"}`);

// 2. Mirror Pods.
const ks = kubectlJson(["get", "pods", "-n", "kube-system"]);
const mirrors = ks.items.filter((p) => p.metadata?.annotations?.["kubernetes.io/config.mirror"] !== undefined);
facts["c12.p1.mirror_pods"] = mirrors.length;
say(`mirror Pods:          ${mirrors.length}`);

// 3. The mirror Pod drill: delete the copy, the container stays.
const containerId = () => lines1(dockerExec(NODE, ["crictl", "ps", "-q", "--name", "kube-scheduler"], { allowFail: true }).stdout).sort().join(",");
const before = containerId();
const oldUid = kubectlJson(["get", "pod", SCHED, "-n", "kube-system"]).metadata.uid;
kubectl(["delete", "pod", SCHED, "-n", "kube-system", "--wait=false"]);
let recreated = false;
try {
  recreated = await waitFor(() => {
    const r = kubectlRun(["get", "pod", SCHED, "-n", "kube-system", "-o", "json"]);
    if (r.code !== 0) return false;
    return JSON.parse(r.stdout).metadata.uid !== oldUid;
  }, 120000, { intervalMs: 1000 });
} catch {
  recreated = false;
}
const after = containerId();
const unchanged = before !== "" && before === after;
facts["c12.p1.mirror_recreated"] = Boolean(recreated);
facts["c12.p1.scheduler_container_unchanged"] = unchanged;
say(`mirror Pod recreated: ${recreated ? "yes" : "no"}   scheduler container unchanged: ${unchanged ? "yes" : "no"}`);

// 4. etcd: your ConfigMap, read with etcdctl get only.
if (kubectlRun(["get", "configmap", "kapra-settings", "-n", "c12"]).code !== 0) {
  say(`apply settings.yaml first: kubectl apply -f ${P1}/settings.yaml`);
  finish(1);
}
const version = kubectlRun(["exec", "-n", "kube-system", ETCD_POD, "--", "etcdctl", "version"]);
if (/executable file not found/.test(`${version.stdout}\n${version.stderr}`)) {
  facts["c12.p1.etcdctl_present"] = false;
  say("etcdctl is not in this etcd image: tell your mentor, and note it in findings.md");
  finish(1);
}
facts["c12.p1.etcdctl_present"] = version.code === 0;
if (version.code !== 0) {
  say(`etcdctl version failed: ${(version.stderr || version.stdout).trim().split("\n")[0]}`);
  finish(1);
}

const keys = lines1(kubectl([...ETCDCTL, "get", "/registry/configmaps/c12", "--prefix", "--keys-only"]));
facts["c12.p1.etcd_keys_in_c12"] = keys.length;

const got = JSON.parse(kubectl([...ETCDCTL, "get", KEY, "-w", "json"]));
const kv = got.kvs?.[0];
if (!kv) {
  say(`etcd has no key ${KEY}: apply settings.yaml first: kubectl apply -f ${P1}/settings.yaml`);
  finish(1);
}
const key = Buffer.from(kv.key, "base64").toString("utf8");
const value = Buffer.from(kv.value, "base64");
const prefix = value.subarray(0, 3).toString("latin1");
const fourth = value.length > 3 ? value[3] : -1;
const hasGreeting = value.includes(Buffer.from("salam from kapra"));
const modRevision = Number(kv.mod_revision);
const rv = kubectlJson(["get", "configmap", "kapra-settings", "-n", "c12"]).metadata.resourceVersion;
Object.assign(facts, {
  "c12.p1.etcd_key": key,
  "c12.p1.etcd_value_prefix": prefix,
  "c12.p1.etcd_value_fourth_byte": fourth,
  "c12.p1.etcd_value_has_greeting": hasGreeting,
  "c12.p1.etcd_mod_revision": modRevision,
  "c12.p1.configmap_resource_version": String(rv),
  "c12.p1.rv_equals_mod_revision": String(modRevision) === String(rv),
});
say(`keys under /registry/configmaps/c12: ${keys.length}`);
say(`etcd key:             ${key}`);
say(`value starts with:    ${prefix}, then byte ${fourth}   contains salam from kapra: ${hasGreeting ? "yes" : "no"}`);
say(`mod_revision:         ${modRevision}   resourceVersion: ${rv}   (equal: ${String(modRevision) === String(rv) ? "yes" : "no"}; note it, do not build on it)`);
finish(0);
