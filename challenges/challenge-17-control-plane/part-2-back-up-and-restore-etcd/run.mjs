// Challenge 17 part 2: back up and restore etcd. This script CHANGES THE CONTROL PLANE.
//
//   node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs [--record]
//
// 1. Checks your guess is in prediction.json and committed.
// 2. Records whether the node's etcd image carries etcdutl (else it uses etcdutl.mjs).
// 3. Checks your restore: daftar-api and kapra-settings back, after-snapshot gone, and
//    /root/etcd-before-restore/member on the node.
// 4. Repeats the drill once with its own ConfigMaps: snapshot, delete drill-before, create
//    drill-after, restore, stop the static Pods, swap the data folder, start them again,
//    restart the kubelet. The static Pod files go back in a finally block. The downtime is
//    measured from the moment the files leave the folder until /readyz answers.
// 5. Checks drill-before is back, drill-after is gone, and the new resourceVersion.
//
// The snapshot stays on the node (/var/lib/etcd/drill.db, then /root/etcd-drill-before).
// Every node command goes through dockerExec, which refuses any container but kc-c17-*.
// Facts: c17.p2.*.

import { guard, kubectl, kubectlRun, dockerExec, moveManifestsOut, moveManifestsBack, waitForApi, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fallbackEtcdutl, FALLBACK_LINE } from "./etcdutl.mjs";
import {
  NODE, NS, ETCD_POD, MOVE_BACK_COMMAND, readListing, parseEtcdFlags, restoreArgs, parseSnapshotStatus,
  readGuess, gitUnavailable, guessCommittedBeforeRun, reporter, writeResults,
} from "../lib.mjs";

guard(17);

const here = path.dirname(fileURLToPath(import.meta.url));
const COMMAND = "node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs";
const out = reporter();
const yes = (b) => (b ? "yes" : "no");
const round1 = (x) => Math.round(x * 10) / 10;

function stop(message) {
  console.error(message);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 1. The guess

const GUESS_MESSAGE = "commit your guess in prediction.json first: { \"after_snapshot_exists_after_restore_guess\": true } or false, then git add and git commit";
const guessFile = path.join(here, "prediction.json");
const guess = readGuess(guessFile, "after_snapshot_exists_after_restore_guess");
if (guess.error || typeof guess.value !== "boolean") stop(GUESS_MESSAGE);
const noGit = gitUnavailable(here);
if (noGit) console.log(`note: ${noGit}, so this script cannot check that your guess is committed`);
else if (!guessCommittedBeforeRun(guessFile, null, "c17.p2").ok) stop(GUESS_MESSAGE);

// ---------------------------------------------------------------------------
// 2. etcdutl in the etcd image?

const inImage = kubectlRun(["exec", "-n", "kube-system", ETCD_POD, "--", "etcdutl", "version"]).code === 0;
if (!inImage) console.log(FALLBACK_LINE);
function etcdutl(args) {
  if (inImage) return kubectlRun(["exec", "-n", "kube-system", ETCD_POD, "--", "etcdutl", ...args]);
  return fallbackEtcdutl(args, { log: () => {} });
}

// ---------------------------------------------------------------------------
// 3. Your restore

const exists = (kind, name) => kubectlRun(["get", kind, name, "-n", NS, "-o", "name"]).code === 0;
const gone = (kind, name) => {
  const r = kubectlRun(["get", kind, name, "-n", NS, "--ignore-not-found", "-o", "name"]);
  return r.code === 0 && r.stdout.trim() === "";
};
const yourBack = exists("deployment", "daftar-api") && exists("configmap", "kapra-settings");
const yourGone = gone("configmap", "after-snapshot");
const yourSwap = dockerExec(NODE, ["test", "-d", "/root/etcd-before-restore/member"], { allowFail: true }).code === 0;
writeFacts({
  "c17.p2.etcdutl_in_etcd_image": inImage,
  "c17.p2.your_restore_deleted_back": yourBack,
  "c17.p2.your_restore_after_snapshot_gone": yourGone,
  "c17.p2.your_restore_swap_done": yourSwap,
});

out.say(`etcdutl in etcd image:  ${yes(inImage)}`);
out.say(`your restore:           deleted objects back: ${yes(yourBack)}   after-snapshot gone: ${yes(yourGone)}   swap done: ${yes(yourSwap)}`);

// ---------------------------------------------------------------------------
// 4. The drill

const configMap = (name, value) => [
  "apiVersion: v1",
  "kind: ConfigMap",
  "metadata:",
  `  name: ${name}`,
  `  namespace: ${NS}`,
  "  labels:",
  "    kc.challenge: \"17\"",
  "data:",
  `  made: ${value}`,
  "",
].join("\n");

if (dockerExec(NODE, ["test", "-e", "/var/lib/etcd/restored"], { allowFail: true }).code === 0) {
  stop(`/var/lib/etcd/restored is left from an earlier restore. Run: docker exec ${NODE} rm -rf /var/lib/etcd/restored, then run this script again`);
}
const manifests = readListing(dockerExec(NODE, ["ls", "-1p", "/etc/kubernetes/manifests"]).stdout).files.filter((f) => f.endsWith(".yaml"));
if (manifests.length !== 4) stop(`/etc/kubernetes/manifests holds ${manifests.length} static Pod files, not 4. Run: ${MOVE_BACK_COMMAND}`);

kubectl(["delete", "configmap", "drill-after", "rv-probe", "-n", NS, "--ignore-not-found"]);
kubectl(["apply", "-f", "-"], { input: configMap("drill-before", "before") });
dockerExec(NODE, ["rm", "-f", "/var/lib/etcd/drill.db"]);
kubectl(["exec", "-n", "kube-system", ETCD_POD, "--", "etcdctl", "--endpoints=https://127.0.0.1:2379",
  "--cacert=/etc/kubernetes/pki/etcd/ca.crt", "--cert=/etc/kubernetes/pki/etcd/server.crt", "--key=/etc/kubernetes/pki/etcd/server.key",
  "snapshot", "save", "/var/lib/etcd/drill.db"]);
const status = etcdutl(["--write-out=json", "snapshot", "status", "/var/lib/etcd/drill.db"]);
if (status.code !== 0) stop(`etcdutl snapshot status failed: ${(status.stderr || status.stdout).trim()}`);
const snap = parseSnapshotStatus(status.stdout);
writeFacts({ "c17.p2.snapshot_revision": snap.revision, "c17.p2.snapshot_total_keys": snap.totalKey ?? undefined });
out.say(`drill snapshot:         revision ${snap.revision}, ${snap.totalKey ?? "?"} keys (kept on the node)`);

kubectl(["delete", "configmap", "drill-before", "-n", NS]);
kubectl(["apply", "-f", "-"], { input: configMap("drill-after", "after") });

const member = parseEtcdFlags(dockerExec(NODE, ["cat", "/etc/kubernetes/manifests/etcd.yaml"]).stdout);
if (!member.name || !member.peerUrl) stop("could not read --name and --initial-advertise-peer-urls from /etc/kubernetes/manifests/etcd.yaml");
const restore = etcdutl(restoreArgs("/var/lib/etcd/drill.db", member));
if (restore.code !== 0) stop(`etcdutl snapshot restore failed: ${(restore.stderr || restore.stdout).trim()}`);
out.say(`drill restore:          member ${member.name}, peer ${member.peerUrl}, revision bumped by 1000000000`);

const SWAP = [
  "set -e",
  "test -d /var/lib/etcd/restored/member",
  "if [ -e /root/etcd-drill-before ]; then mv /root/etcd-drill-before /root/etcd-drill-before-$(date +%s); fi",
  "mkdir -p /root/etcd-drill-before",
  "mv /var/lib/etcd/member /var/lib/etcd/drill.db /root/etcd-drill-before/",
  "mv /var/lib/etcd/restored/member /var/lib/etcd/member",
  "rmdir /var/lib/etcd/restored",
].join("\n");
const UNDO_HALF_SWAP = "if [ ! -d /var/lib/etcd/member ] && [ -d /root/etcd-drill-before/member ]; then mv /root/etcd-drill-before/member /var/lib/etcd/member; fi";

let filesOut = false;
let backOk = true;
function putFilesBack() {
  try {
    moveManifestsBack(NODE);
    const left = readListing(dockerExec(NODE, ["ls", "-1p", "/etc/kubernetes/manifests-off"], { allowFail: true }).stdout).files.filter((f) => f.endsWith(".yaml"));
    if (left.length) throw new Error(`${left.join(", ")} still in manifests-off`);
    filesOut = false;
    out.say("static Pod files are back in /etc/kubernetes/manifests");
  } catch (err) {
    backOk = false;
    console.error(`moving the static Pod files back failed (${err.message}). Run: ${MOVE_BACK_COMMAND}`);
  }
}
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.once(sig, () => {
    if (filesOut) {
      dockerExec(NODE, ["sh", "-c", UNDO_HALF_SWAP], { allowFail: true });
      putFilesBack();
    }
    process.exit(130);
  });
}

let failure = null;
const t0 = Date.now();
try {
  filesOut = true;
  const stopS = await moveManifestsOut(NODE, manifests);
  out.say(`control plane stopped:  ${manifests.length} static Pods gone after ${stopS} s`);
  const swap = dockerExec(NODE, ["sh", "-c", SWAP], { allowFail: true });
  if (swap.code !== 0) {
    dockerExec(NODE, ["sh", "-c", UNDO_HALF_SWAP], { allowFail: true });
    failure = `swapping the data folder failed: ${(swap.stderr || swap.stdout).trim() || `exit ${swap.code}`} (the old member folder is in place)`;
  }
} catch (err) {
  failure = err.message;
} finally {
  putFilesBack();
}
if (!backOk) process.exit(1);

dockerExec(NODE, ["systemctl", "restart", "kubelet"], { allowFail: true });
try {
  await waitForApi(300);
} catch (err) {
  stop(`${err.message}. On the node, ls /etc/kubernetes/manifests must show four files and ls /var/lib/etcd only member`);
}
const apiDownS = round1((Date.now() - t0) / 1000);
if (failure) stop(`the drill did not restore: ${failure}`);

// ---------------------------------------------------------------------------
// 5. After the drill

const drillBefore = await waitFor(() => exists("configmap", "drill-before"), 60000, { intervalMs: 2000 }).catch(() => false);
const drillAfterGone = gone("configmap", "drill-after");
const rv = await waitFor(() => {
  const r = kubectlRun(["create", "-f", "-", "-o", "jsonpath={.metadata.resourceVersion}"], { input: configMap("rv-probe", "probe") });
  return r.code === 0 ? r.stdout.trim() : null;
}, 60000, { intervalMs: 2000 }).catch(() => "");
const appReady = kubectlRun(["rollout", "status", "deployment/daftar-api", "-n", NS, "--timeout=180s"]).code === 0;

out.say(`drill:                  drill-before back: ${yes(drillBefore)}   drill-after gone: ${yes(drillAfterGone)}`);
out.say(`new resourceVersion:    ${rv.length} digits${rv.length >= 10 ? " (revision bumped)" : ""}`);
out.say(`API down for:           ${apiDownS} s`);
out.say(`daftar-api ready again: ${yes(appReady)}`);

writeFacts({
  "c17.p2.drill_before_back": Boolean(drillBefore),
  "c17.p2.drill_after_gone": drillAfterGone,
  "c17.p2.rv_after_restore_digits": rv.length,
  "c17.p2.api_down_s": apiDownS,
  "c17.p2.app_ready_after_restore": appReady,
});
out.say("facts written: c17.p2 (node toolkit/facts.js c17.p2)");

if (process.argv.includes("--record")) {
  writeResults(here, "Challenge 17 part 2: results", COMMAND, out.lines);
  console.log("results.md written");
}
