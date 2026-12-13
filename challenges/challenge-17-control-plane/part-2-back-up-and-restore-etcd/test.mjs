// test.mjs: challenge 17 part 2. Run: node --test challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts, factsPath } from "../../../toolkit/facts.js";
import {
  CHALLENGE_DIR, parseEtcdFlags, restoreArgs, parseSnapshotStatus, etcdPathsIn, dataDirIn,
  missingIgnores, gitUnavailable, trackedSensitiveFiles, guessCommittedBeforeRun,
} from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c17" : false;

const RUN = "node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs";
const noGit = gitUnavailable(here);

function fact(name) {
  const facts = readFacts();
  assert.ok(Object.hasOwn(facts, name), `${name} is missing: run ${RUN} first`);
  return facts[name];
}

// ---------------------------------------------------------------------------
// files

test("files: prediction.json holds your guess", () => {
  const p = file("prediction.json");
  assert.ok(fs.existsSync(p), "prediction.json is missing: write { \"after_snapshot_exists_after_restore_guess\": true } or false");
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  assert.equal(typeof j.after_snapshot_exists_after_restore_guess, "boolean",
    "write your guess in prediction.json: is after-snapshot still there after the restore, true or false? Then commit it before the restore");
});

test("files: kapra.yaml is the given Deployment, ConfigMap and Secret, labelled for challenge 17", () => {
  const docs = readYamlAll(file("kapra.yaml")).filter(Boolean);
  const kinds = docs.map((d) => `${d.kind}/${d.metadata?.name}`).sort();
  assert.deepEqual(kinds, ["ConfigMap/kapra-settings", "Deployment/daftar-api", "Secret/db-password"], "kapra.yaml came with the challenge: restore it with git checkout");
  for (const d of docs) {
    assert.equal(d.metadata?.namespace, "c17", `${d.kind} ${d.metadata?.name} must be in the namespace c17`);
    assert.equal(d.metadata?.labels?.["kc.challenge"], "17", `${d.kind} ${d.metadata?.name} must carry the label kc.challenge: "17"`);
  }
  const c = docs.find((d) => d.kind === "Deployment").spec.template.spec.containers[0];
  assert.ok(c.resources?.requests && c.resources?.limits, "daftar-api must set requests and limits");
});

test("files: the challenge's .gitignore keeps keys and snapshots out of Git", () => {
  const gi = path.join(CHALLENGE_DIR, ".gitignore");
  assert.ok(fs.existsSync(gi), "challenges/challenge-17-control-plane/.gitignore is missing: restore it with git checkout");
  const missing = missingIgnores(fs.readFileSync(gi, "utf8"));
  assert.deepEqual(missing, [], `.gitignore lacks ${missing.join(", ")}: keys, certificates and snapshots must never be committed`);
});

// ---------------------------------------------------------------------------
// git

test("git: your guess was committed before the run", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git history" : process.env.KC_PART_DIR ? "KC_PART_DIR is set: the guess under test is not the committed one" : noGit ?? false }, () => {
  const r = guessCommittedBeforeRun(path.join(here, "prediction.json"), factsPath(), "c17.p2");
  assert.ok(r.ok, r.message);
});

test("git: no key, certificate or snapshot file is tracked", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git" : noGit ?? false }, () => {
  const tracked = trackedSensitiveFiles(CHALLENGE_DIR);
  assert.deepEqual(tracked, [], `these files must never be in Git: ${tracked.join(", ")}. Run git rm --cached on each, and keep the .gitignore`);
});

// ---------------------------------------------------------------------------
// logic: the parsers run.mjs and etcdutl.mjs use (no cluster)

test("logic: the member flags from etcd.yaml and the restore arguments", () => {
  const yaml = [
    "    - --initial-advertise-peer-urls=https://172.18.0.2:2380",
    "    - --initial-cluster=kc-c17-control-plane=https://172.18.0.2:2380",
    "    - --name=kc-c17-control-plane",
  ].join("\n");
  const m = parseEtcdFlags(yaml);
  assert.equal(m.name, "kc-c17-control-plane");
  assert.equal(m.ip, "172.18.0.2");
  const args = restoreArgs("/var/lib/etcd/drill.db", m);
  assert.deepEqual(args.slice(0, 5), ["snapshot", "restore", "/var/lib/etcd/drill.db", "--data-dir", "/var/lib/etcd/restored"]);
  assert.ok(args.includes("kc-c17-control-plane=https://172.18.0.2:2380"));
  assert.ok(args.includes("--mark-compacted") && args.includes("1000000000"));
  assert.deepEqual(etcdPathsIn(args), ["/var/lib/etcd/drill.db", "/var/lib/etcd/restored"]);
  assert.equal(dataDirIn(args), "/var/lib/etcd/restored");
  assert.deepEqual(parseSnapshotStatus('{"hash":1,"revision":2431,"totalKey":640,"totalSize":3194880,"version":"3.6.0"}'), { revision: 2431, totalKey: 640 });
});

// ---------------------------------------------------------------------------
// facts (written by run.mjs)

test("facts: your restore brought back the deleted objects", { skip: needsRun }, () => {
  assert.equal(fact("c17.p2.your_restore_deleted_back"), true, "daftar-api or kapra-settings is missing after your restore: restore the snapshot as in the chapter");
});

test("facts: your restore removed after-snapshot", { skip: needsRun }, () => {
  assert.equal(fact("c17.p2.your_restore_after_snapshot_gone"), true, "after-snapshot still exists: the restore did not happen, or used a later snapshot");
});

test("facts: you swapped the data folder by hand", { skip: needsRun }, () => {
  assert.equal(fact("c17.p2.your_restore_swap_done"), true, "/root/etcd-before-restore/member is not on the node: run the swap line of the chapter");
});

test("facts: the drill restored drill-before and dropped drill-after", { skip: needsRun }, () => {
  assert.equal(fact("c17.p2.drill_before_back"), true, "drill-before did not come back after the drill's restore");
  assert.equal(fact("c17.p2.drill_after_gone"), true, "drill-after survived the drill's restore");
});

test("facts: the revision was bumped", { skip: needsRun }, () => {
  assert.ok(fact("c17.p2.rv_after_restore_digits") >= 10, "a new resourceVersion should have ten digits or more after --bump-revision 1000000000");
});

test("facts: the snapshot and the downtime were measured", { skip: needsRun }, () => {
  assert.ok(fact("c17.p2.snapshot_revision") > 0, "c17.p2.snapshot_revision should be above 0");
  assert.ok(fact("c17.p2.api_down_s") > 0, "c17.p2.api_down_s should be above 0");
});

test("facts: daftar-api was ready again after the restore", { skip: needsRun }, () => {
  assert.equal(fact("c17.p2.app_ready_after_restore"), true, "daftar-api did not become ready within 180 s of the restore: kubectl get pods -n c17");
});
