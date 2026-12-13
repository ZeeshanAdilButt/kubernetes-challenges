# Lab 22.4: data that survives

Orders that vanish when a Pod restarts are lost sales and angry customers. On sale day the shop's Postgres must keep every order through a Pod delete and a node change, and its migration must be safe to run on every deploy. Chapter 22.4 is the full text.

## The task

Postgres runs as a StatefulSet, but its data does not outlive its Pod, the name `postgres-0.postgres` does not resolve, the migration fails the second time it runs, and the migration Job would retry for a long time. Fix the four files, prove that the orders survive, and see what happens when the node of the volume cannot take the Pod.

You are done when all of this is true:

- `postgres-0` runs, and its data lives on the claim `data-postgres-0`, made from a claim template and Bound.
- `postgres-0.postgres` resolves to the Pod through a headless Service.
- The migration Job runs twice with Complete both times, and `products` holds 3 rows.
- The Job fails fast: no endless retries, and a deadline.
- After you delete `postgres-0`, a new Pod (a new UID) has the same orders.
- When the node of the volume is cordoned, the new Pod waits for it instead of starting elsewhere, and the orders are still there after the node is back.

The ideas come from chapters 8.2 to 8.6 (volumes, claims and StorageClasses, StatefulSets and headless Services, Postgres 18's data path, Jobs and migrations).

## What it uses

- Cluster `kc-c22` with **three nodes** (one control plane, two workers): `node toolkit/cluster.mjs create kc-c22 --nodes 3`. It needs more memory than a one-node lab; delete it at the end. Two workers let you see a Pod that waits for the node of its volume while another node has room.
- Image `postgres:18.6-alpine`, pulled by the nodes the first time.
- `secret.yaml` (given). Its password is fake on purpose, for a cluster you delete afterwards, and the file says so. You edit `service.yaml`, `statefulset.yaml`, `migration-sql.yaml` and `migrate-job.yaml`.
- `rows.mjs`: `node challenges/lab-22-4-data-that-survives/rows.mjs postgres add <n>` and `... rows.mjs postgres count [--table <name>]`.
- Every script runs the context guard first (`kind-kc-c22` only). Objects carry the label `kc.lab: "22.4"` and live in `default`.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c22
node toolkit/cluster.mjs create kc-c22 --nodes 3
kubectl config current-context
kubectl get nodes
kubectl get storageclass
```

Run the test, then apply the starter and read what Postgres says:

```bash
node --test challenges/lab-22-4-data-that-survives/test.mjs
kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/secret.yaml -f challenges/lab-22-4-data-that-survives/service.yaml -f challenges/lab-22-4-data-that-survives/statefulset.yaml
kubectl get pods -l app=postgres
kubectl logs postgres-0
kubectl get pvc
```

Fix the files, then put them on the cluster. These are the commands you will need, in no particular order of fixes. A StatefulSet's claim templates and a Service's cluster IP cannot change in place, and a Job's Pod template cannot change after it is created.

```bash
kubectl --context kind-kc-c22 delete statefulset postgres
kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/statefulset.yaml
kubectl rollout status statefulset/postgres
kubectl --context kind-kc-c22 delete service postgres
kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/service.yaml
kubectl get pvc
kubectl get pv
```

Run the migration twice, the way a pipeline would on two deploys:

```bash
kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/migration-sql.yaml
kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/migrate-job.yaml
kubectl wait --for=condition=Complete job/migrate --timeout=180s
kubectl --context kind-kc-c22 delete job migrate
kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/migrate-job.yaml
kubectl wait --for=condition=Complete job/migrate --timeout=180s
node challenges/lab-22-4-data-that-survives/rows.mjs postgres count --table products
```

Add orders, note the Pod's UID, delete the Pod and count again. The new Pod has the same name, so the UID is what proves it is new:

```bash
node challenges/lab-22-4-data-that-survives/rows.mjs postgres add 5
kubectl get pod postgres-0 -o jsonpath='{.metadata.uid}'
kubectl --context kind-kc-c22 delete pod postgres-0
kubectl get pods -l app=postgres -o wide
kubectl get pod postgres-0 -o jsonpath='{.metadata.uid}'
node challenges/lab-22-4-data-that-survives/rows.mjs postgres count
```

`run.mjs` repeats all of this and adds the node change: it cordons the node that holds the volume, deletes `postgres-0`, records why the new Pod waits, and always uncordons the node before it ends (also on Ctrl+C). Then it counts the rows a last time.

```bash
node challenges/lab-22-4-data-that-survives/run.mjs
node toolkit/facts.js l22.4
node --test challenges/lab-22-4-data-that-survives/test.mjs
git add challenges/lab-22-4-data-that-survives facts.json
git commit -m "Lab 22.4: data that survives"
git push
node toolkit/cluster.mjs delete kc-c22
```

`run.mjs` writes `l22.4.claim_name`, `claim_phase`, `volume_node`, `migrate_run1_status`, `migrate_run2_status`, `products_count`, `rows_before`, `pod_replaced`, `rows_after_delete`, `pending_on_cordon`, `pending_reason` and `rows_after_node`. The test reads your files and `facts.json` only, so it still passes after you delete the cluster. Deleting the cluster deletes the volume folders inside its node containers, the last lesson of chapter 8.5 again. To check only your files: `KC_STATIC_ONLY=1 node --test challenges/lab-22-4-data-that-survives/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Three nodes share the memory you gave Docker Desktop; give it at least 6 GB for this lab. |
| Linux, or Docker Engine in WSL2 | For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace may not fit three nodes. If the nodes stay NotReady, use a laptop for this lab. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` from a script | Run `kubectl config use-context kind-kc-c22`, or create the cluster again with `--nodes 3`. |
| `postgres-0` is in CrashLoopBackOff and the log starts with `Error: in 18+` | The mount path is the one older images used. Mount the claim at `/var/lib/postgresql`. |
| `apply` says the StatefulSet spec is forbidden to change | Claim templates cannot change in place. Delete the StatefulSet, which keeps its claims, and apply again. |
| `data-postgres-0` stays Pending with a Warning | The claim asks for a class or size that cannot be made. Delete the StatefulSet and the claim, fix, apply again. |
| The Job never finishes and its log repeats `no response` | It cannot reach `postgres-0.postgres`. Check that the Service `postgres` is headless and selects `app: postgres`. |
| The second migration run fails with `already exists` | The SQL is not safe to run twice. Fix `migration-sql.yaml`, apply it, delete the Job and apply the Job again. |
| The row count is 0 after the delete | The data was not on the claim: check the mount path and that the claim was not deleted with the Pod. |
| A node stays cordoned after a failed run | Run `kubectl --context kind-kc-c22 uncordon` with that node's name. The script uncordons on exit, but a killed terminal cannot. |

## Cleanup

`node toolkit/cluster.mjs delete kc-c22` deletes the cluster and the volume folders in its node containers, and nothing else. The image `postgres:18.6-alpine` stays in Docker's cache.
