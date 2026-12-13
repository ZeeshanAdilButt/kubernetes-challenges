// Lab 24.3: the Friday cleanup that went wrong. Run it only after your snapshot is saved and copied.
//
//   node challenges/lab-24-3-back-up-and-restore-etcd/friday-cleanup.mjs
//
// The context guard first (kind-kc-c24 only). Deletes the namespace kapra (and everything in
// it), then writes a ConfigMap note-after-backup in default, which the restore will lose.

import { guard, kubectl } from "../../toolkit/kube.js";
import { MODULE, writeState } from "./run.mjs";

guard(MODULE);
console.log("deleting namespace kapra");
kubectl(["delete", "namespace", "kapra", "--wait=true"]);
kubectl(["create", "configmap", "note-after-backup", "-n", "default", "--from-literal=written=after-the-backup"]);
console.log("wrote configmap note-after-backup in default");
writeState({ cleanup_ran: true });
console.log("next: restore etcd from your snapshot");
