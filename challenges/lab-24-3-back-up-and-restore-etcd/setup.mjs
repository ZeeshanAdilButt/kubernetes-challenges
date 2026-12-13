// Lab 24.3: put Kapra on the cluster and record what the restore must bring back.
//
//   node challenges/lab-24-3-back-up-and-restore-etcd/setup.mjs
//
// The context guard first (kind-kc-c24 only). Applies crd.yaml (waits for Established) and
// kapra.yaml (waits for daftar-api), records the UIDs of the namespace kapra, the ConfigMap,
// the Secret and the SaleDay, and the SaleDay's resourceVersion, in .lab-state.json, and writes
// .lab-start.json. Both files are in .gitignore.

import fs from "node:fs";
import path from "node:path";
import { guard, kubectl } from "../../toolkit/kube.js";
import { MODULE, OBJECTS, STATE, here, uidOf } from "./run.mjs";

guard(MODULE);
kubectl(["apply", "-f", path.join(here, "crd.yaml")]);
kubectl(["wait", "--for=condition=Established", "crd/saledays.kapra.example.com", "--timeout=60s"]);
console.log("CRD saledays.kapra.example.com is Established");
kubectl(["apply", "-f", path.join(here, "kapra.yaml")]);
kubectl(["rollout", "status", "deployment/daftar-api", "-n", "kapra", "--timeout=180s"]);
console.log("applied kapra.yaml; daftar-api is ready");
const uids = Object.fromEntries(OBJECTS.map(([k, args]) => [k, uidOf(args)]));
const rv = kubectl(["get", "saledays.kapra.example.com", "eid-sale", "-n", "kapra", "-o", "jsonpath={.metadata.resourceVersion}"]);
fs.writeFileSync(STATE, `${JSON.stringify({ uids, saleday_resource_version: rv }, null, 2)}\n`);
for (const [k] of OBJECTS) console.log(`${k.padEnd(10)} uid ${uids[k]}`);
console.log(`SaleDay eid-sale resourceVersion ${rv}`);
const start = path.join(here, ".lab-start.json");
if (!fs.existsSync(start)) fs.writeFileSync(start, `${JSON.stringify({ started_at: new Date().toISOString() })}\n`);
console.log("recorded in .lab-state.json; next: read etcd's flags and save a snapshot");
