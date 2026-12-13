# Challenge 2, part 1: fix the selector, then delete and watch

You delete a Pod and it comes back with another name. If you cannot say what brought it back, you cannot tell a healthy loop from one that is fighting you. This part fixes a Deployment the API server refuses, then deletes Pods and records who replaced them.

## The idea

A Deployment owns a ReplicaSet, and the ReplicaSet owns the Pods. The ReplicaSet counts the Pods that match its selector (your `app` label plus the `pod-template-hash` label the Deployment adds) and asks for more or fewer when the count is wrong. Each decision leaves an event, kept one hour by default.

The starter `deployment.yaml` has one fault: the selector asks for `app: daftar-api` and the template labels say `app: daftar`. The API server refuses it with an error that ends in `` `selector` does not match template `labels` ``. Fix the template label, not the selector: a Deployment's selector cannot be changed after it is created.

## Before part 1: the cluster

From the root of your repository:

```bash
node toolkit/cluster.mjs create kc-c2
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c2
kubectl config current-context
```

The last line must print `kind-kc-c2`. `cluster.mjs` also applies the toolkit's LimitRange `kc-defaults` in `default`, which caps each container's memory.

## Steps

| Step | Command | What happens |
|---|---|---|
| 1 | `cd challenges/challenge-2-the-loop/part-1-delete-and-come-back` | |
| 2 | `node --test test.mjs` | Fails on purpose: the labels do not match, and no facts yet. |
| 3 | `kubectl --context kind-kc-c2 apply -f deployment.yaml` | Refused: `` `selector` does not match template `labels` ``. |
| 4 | Fix `spec.template.metadata.labels.app` to `daftar-api` | |
| 5 | `kubectl --context kind-kc-c2 apply -f deployment.yaml` | `deployment.apps/daftar-api created`. |
| 6 | `kubectl rollout status deployment/daftar-api` | `successfully rolled out`. |
| 7 | `kubectl get pods --show-labels` | Three Pods, each with `app=daftar-api` and one `pod-template-hash`. |
| 8 | `kubectl get pods --watch` | In a second terminal; stop it with Ctrl+C after step 12. |
| 9 | `kubectl --context kind-kc-c2 delete pod <one-pod-name>` | The old Pod goes `Terminating`, a new name appears. |
| 10 | `kubectl get pods` | Three again. |
| 11 | `kubectl get pod <new-pod-name> -o jsonpath='{.metadata.ownerReferences[0].kind}/{.metadata.ownerReferences[0].name}'` | `ReplicaSet/` and its name. |
| 12 | `kubectl --context kind-kc-c2 delete pods -l app=daftar-api` then `kubectl get pods` | Three new names. |
| 13 | `node run.mjs` | Deletes the Pod whose name sorts first, waits for 3 Ready, writes the `c2.p1` facts. |
| 14 | `node --test test.mjs` | Passes. |

Commit `deployment.yaml` and `facts.json`.

## Facts

| Name | Goal |
|---|---|
| `c2.p1.replicaset_name` | the ReplicaSet that owns the Pods |
| `c2.p1.deleted_pod_name` | the Pod `run.mjs` deleted |
| `c2.p1.replacement_pod_name` | a new name, not the deleted one |
| `c2.p1.replacement_owner_name` | the same as `replicaset_name` |
| `c2.p1.pods_after_delete_count` | 3 |
| `c2.p1.names_reused_count` | 0 |
| `c2.p1.replicaset_created_events_count` | at least 1 |
| `c2.p1.replicaset_count` | 1: deleting Pods never makes a new ReplicaSet |

The test checks the file without a cluster (labels match, selector unchanged), then with the guard: `kubectl --context kind-kc-c2 apply --dry-run=server` accepts the file and the Deployment has 3 ready replicas. Then the facts.

## Safety

Every script starts with the context guard: it stops unless the current context is `kind-kc-c2`, and prints the context it found and the command to switch. Everything here is in the namespace `default`; no script deletes across namespaces. Never run `docker system prune`.

## What is different on Docker Desktop, WSL2 and Codespaces

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | Node and Pod addresses are not reachable from your computer; nothing here needs them, every step goes through `kubectl`. |
| WSL2 | Run every command in your WSL2 shell. The jsonpath in single quotes works in bash and PowerShell, not in the old command prompt. |
| Codespace | The image build runs inside the codespace and uses your free core hours. Stop the codespace between parts. |

Pod names and ages are random. The counts and owners should match the goals.
