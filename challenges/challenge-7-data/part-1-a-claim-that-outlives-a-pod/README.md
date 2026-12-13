# Challenge 7, part 1: a claim that outlives a Pod

Chapter 8.1's database came back empty after a routine restart, because its rows lived in the container's own files. In this part you make that happen to three rows on purpose, then fix the two faults that stop a real claim from keeping them, until the same rows survive a deleted Pod.

## The idea

A PersistentVolumeClaim asks for storage by name. On kind, the default StorageClass `standard` (provisioner `rancher.io/local-path`) waits for the first Pod that uses the claim (`WaitForFirstConsumer`), then makes a PersistentVolume as a folder on that Pod's node. A class that does not exist leaves the claim `Pending` with a Warning `ProvisioningFailed`. And Postgres 18 images keep their data in a different place from older images: a volume mounted where older images kept it makes the image refuse to start, and its error message says where to mount instead.

The control, `no-claim.yaml`, is the chapter 8.1 shape: Postgres with no volume at all. Your files are `pvc.yaml` and `postgres.yaml`. `rows.mjs` adds rows to a table `orders`, or counts them, through `kubectl exec` and `psql` inside the Pod.

## The files

| File | What it is | You edit it |
|---|---|---|
| `secret.yaml` | Secret `postgres-auth` with a fake password | no |
| `no-claim.yaml` | the control: Deployment `postgres-no-claim`, no volume | no |
| `pvc.yaml` | the claim `postgres-data`, 1Gi, `ReadWriteOnce` | yes: it names a class that kind does not have |
| `postgres.yaml` | Deployment `postgres`, one replica, `Recreate`, the claim mounted | yes: the mount path is wrong for this Postgres version |
| `rows.mjs` | `node rows.mjs <app-label> add <n>` and `node rows.mjs <app-label> count [--table <name>]` | no |
| `run.mjs` | the measured run; writes the `c7.p1` facts, and `results.md` with `--record` | no |
| `test.mjs` | checks your files and your facts | no |

> **The fake password.** `secret.yaml` holds `fake-password-kind-only` and is committed, which module 5 told you never to do with a real password. It is safe here because it opens nothing but this throwaway cluster. Never copy the pattern to a real password.

## Before you start

The cluster `kc-c7` (one node, `kc-c7-control-plane`) from the setup block:

```bash
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c7
kubectl config current-context
kubectl get storageclass
```

The context must be `kind-kc-c7`; every script stops on any other context. The node pulls `postgres:18.6-alpine` the first time a Pod needs it (size measured in the reference run). Every Pod here sets requests and limits: Postgres asks for 100m CPU and 256Mi and may use up to 500m and 512Mi.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs` | fails: the storage class, the mount path, and the missing facts |
| 2 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/secret.yaml` | `secret/postgres-auth created` |
| 3 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/no-claim.yaml` | `deployment.apps/postgres-no-claim created` |
| 4 | `kubectl rollout status deployment/postgres-no-claim` | `successfully rolled out` |
| 5 | `node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres-no-claim add 3` | `added 3 rows to orders`, `orders: 3 rows` |
| 6 | `kubectl --context kind-kc-c7 delete pod -l app=postgres-no-claim` | the Pod is deleted; the Deployment makes a new one |
| 7 | `node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres-no-claim count` | `orders: no such table` |
| 8 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml` | `persistentvolumeclaim/postgres-data created` |
| 9 | `kubectl get pvc` | `postgres-data   Pending` |
| 10 | `kubectl describe pvc postgres-data` | Warning `ProvisioningFailed`: the StorageClass `fast-ssd` was not found |
| 11 | edit `pvc.yaml` | make the claim ask for a class this cluster has (`kubectl get storageclass` from Before you start lists them), or for none |
| 12 | `kubectl --context kind-kc-c7 delete pvc postgres-data` | a claim's spec cannot be changed, so delete it first |
| 13 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml` | created again |
| 14 | `kubectl get pvc` | still `Pending`, and correct this time |
| 15 | `kubectl describe pvc postgres-data` | Normal `WaitForFirstConsumer`: waiting for first consumer to be created before binding |
| 16 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml` | `deployment.apps/postgres created` |
| 17 | `kubectl get pvc` | `Bound`: a Pod arrived |
| 18 | `kubectl get pods -l app=postgres` | after a few tries, `CrashLoopBackOff` |
| 19 | `kubectl logs deployment/postgres` | starts with `Error: in 18+, these Docker images are configured to store database data in a format which is compatible with pg_ctlcluster` |
| 20 | edit `postgres.yaml` | change the mount path to the one the error in step 19 asks for; read the whole message |
| 21 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml` | `deployment.apps/postgres configured` |
| 22 | `kubectl rollout status deployment/postgres` | `successfully rolled out` |
| 23 | `node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres add 3` | `orders: 3 rows` |
| 24 | `kubectl --context kind-kc-c7 delete pod -l app=postgres` | the Pod is deleted |
| 25 | `node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres count` | `orders: 3 rows`, from a Pod with a new name |
| 26 | `node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record` | the control and yours side by side, `facts written: c7.p1` |
| 27 | `node toolkit/facts.js c7.p1` | your ten `c7.p1` facts |
| 28 | `node --test challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs` | passes |

Before step 5, write a guess in your notes: after the Pod is deleted, how many of the three rows will the new Pod find?

## What run.mjs measures

It checks the context, reads the StorageClass `standard` (provisioner, binding mode, reclaim policy, default or not), adds 3 rows to a fresh `orders` table in `postgres-no-claim`, deletes its Pod and counts again in the new one. Then it counts your `postgres` (adding 3 rows if there are none), deletes its Pod, waits up to 120 s for the new one and counts again, reads your claim and its volume, and deletes `postgres-no-claim` (the Secret stays).

| Fact | Goal or expected |
|---|---|
| `c7.p1.storage_class` | `standard` |
| `c7.p1.provisioner` | `rancher.io/local-path` |
| `c7.p1.binding_mode` | `WaitForFirstConsumer` |
| `c7.p1.control_rows_before` | 3 |
| `c7.p1.control_rows_after` | 0 (the table is gone) |
| `c7.p1.yours_claim_phase` | `Bound` |
| `c7.p1.yours_rows_before` | 1 or more |
| `c7.p1.yours_rows_after` | equal to `yours_rows_before` |
| `c7.p1.yours_pod_replaced` | `true` |
| `c7.p1.yours_reclaim_policy` | `Delete` |

> **Docker Desktop, WSL2 and Codespaces.** The volume folder is inside the node container, under `/var/local-path-provisioner`, in a Docker volume: inside Docker Desktop's virtual machine on a Mac or Windows laptop, inside the WSL2 machine with Docker Engine in WSL2 (run every command in the WSL2 terminal), and inside the codespace in a Codespace. `rows.mjs` reaches Postgres through `kubectl exec`, so no published port or cloud-provider-kind is needed on any path. On a slow connection the first Postgres Pod can sit in `ContainerCreating` while the node pulls the image.

## Commit

Commit your `pvc.yaml`, your `postgres.yaml`, `results.md` and `facts.json`. Part 2 uses the same cluster; delete it only at the end of the challenge with `node toolkit/cluster.mjs delete kc-c7`.
