# Lab 23.5: drain and upgrade without downtime

The auditor's last question is about the work that never ends: can you patch a node and move to a newer Kubernetes with the shop open? Every node gets patched and every cluster gets old; a team that cannot do either without an outage stops doing them. This lab measures both, under load. Chapter 23.5 is the full text.

## The task

Kapra's `kapra` namespace runs the api with three copies and `stock-sync`, a worker with one copy that prefers the first worker node. `stock-sync` has a budget with `minAvailable: 1`. The team says it can run two copies safely, because the copies take turns through a lock. The api has no readiness probe, no preStop hook and no budget yet.

Patch one node, then move the app to a cluster one minor version newer, with load running both times. You are done when all of these are true:

- The api's template has a readiness probe on `/ready`, a preStop sleep of a few seconds, and a grace period longer than the sleep, and it has a PodDisruptionBudget that lets one copy move at a time.
- The drained node has no api or `stock-sync` Pod while it is patched (only DaemonSet Pods, such as kindnet and kube-proxy, stay), and it is opened again afterwards. The budget of `stock-sync` is unchanged, and it no longer holds the drain.
- The drain under load fails no request, and the api never had fewer than two ready copies.
- Every manifest passes a check against the new cluster before anything is applied there, including the platform team's files in `upgrade/`, which every new cluster gets.
- The move to the new cluster fails no request, and the old cluster is deleted only after the new one served traffic.

Reread chapter 12.2 (cordon, drain, eviction and budgets), 12.3 (the skew rules, removed APIs and upgrade by replacement), 6.2 and 6.4 (readiness and a graceful stop) and 12.5 (how the load tool counts failures).

## What it uses

- Two clusters, each with **three nodes**, so this lab needs more memory than a one-node lab; delete both at the end. `kc-c23` (context `kind-kc-c23`) runs the 1.36.4 node image, the old cluster. `kc-c23b` (context `kind-kc-c23b`) runs the toolkit's pinned 1.37.0 image, the new one; on a small laptop create it with `--nodes 1`.
- Image `daftar-api:1.0.0`, built and loaded into both clusters. cloud-provider-kind v0.12.0 in a second terminal for the whole lab; one process serves both clusters.
- `app/` (you fix `deployment.yaml` and `stock-sync.yaml` and write `pdb.yaml`) and `upgrade/` (the platform team's files for every new cluster, from an old runbook).
- `drain.mjs` runs the context guard for `kind-kc-c23`. `check-apis.mjs` and `move.mjs` clear only contexts that start with `kind-kc-c23` and name their context on every call. `run.mjs` prints the state of both clusters and changes nothing.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c23
node toolkit/cluster.mjs create kc-c23 --nodes 3 --image kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed
kubectl config current-context
kubectl get nodes
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c23
L=challenges/lab-23-5-drain-and-upgrade
kubectl --context kind-kc-c23 apply -f $L/app/
kubectl rollout status deployment/daftar-api -n kapra
node --test $L/test.mjs
```

`kubectl apply -f $L/app/` reads the files in name order. The Namespace file is named `00-namespace.yaml` so that it comes first: the Deployment then finds the `kapra` namespace on a new cluster. Fix `app/deployment.yaml` and write `app/pdb.yaml`. Every command below that changes the cluster carries `--context kind-kc-c23`. The scripts call the context guard themselves, and the flag protects the commands you type. The drain needs two terminals. In terminal 2, apply the fixed files and look at the budgets:

```bash
kubectl --context kind-kc-c23 apply -f $L/app/
kubectl get pdb -n kapra
kubectl get pods -n kapra -o wide
```

In terminal 1, start the load and the counting. Leave it running until the lab says it is done:

```bash
node $L/drain.mjs
```

Back in terminal 2, drain the node that `drain.mjs` names, restart it, wait until it is Ready and open it again:

```bash
kubectl --context kind-kc-c23 drain kc-c23-worker --ignore-daemonsets --timeout=120s
kubectl get pdb -n kapra
docker restart kc-c23-worker
kubectl wait --for=condition=Ready node/kc-c23-worker --timeout=180s
kubectl --context kind-kc-c23 uncordon kc-c23-worker
```

`drain.mjs` waits for the drain to finish (up to 15 minutes after the first cordon), then for the node to be restarted and opened again, and prints the requests it sent and how many failed. If the drain is held, read the error, fix it the way the task says, apply `app/` and run the drain again while `drain.mjs` keeps measuring.

Build the new cluster and check every manifest against it before you apply anything:

```bash
kubectl --context kind-kc-c23 version
node toolkit/cluster.mjs create kc-c23b --nodes 3
kind load docker-image daftar-api:1.0.0 --name kc-c23b
node $L/check-apis.mjs kind-kc-c23b
kubectl --context kind-kc-c23b apply -f $L/upgrade/
kubectl --context kind-kc-c23b apply -f $L/app/
kubectl --context kind-kc-c23b rollout status deployment/daftar-api -n kapra
node $L/move.mjs
node toolkit/cluster.mjs delete kc-c23
```

`check-apis.mjs` prints `served` or `NOT SERVED` for every document in `app/` and `upgrade/` and exits 1 until all are served. `move.mjs` smoke-tests the new cluster, runs load through a small front on your laptop, switches the front from the old cluster to the new one, and counts the failures. Delete the old cluster only when the move shows zero. Then record and check:

```bash
node toolkit/facts.js l23.5
node --test $L/test.mjs
node toolkit/cluster.mjs delete kc-c23b
git add $L facts.json
git commit -m "Lab 23.5: drain and upgrade without downtime"
git push
```

The test reads `kind get clusters` once, so run it before you delete `kc-c23b`. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Six node containers share the memory you gave Docker Desktop; give it at least 8 GB, or create `kc-c23b` with `--nodes 1`. The load balancer address is reached through a `localhost` port that cloud-provider-kind maps; the scripts find it. Run cloud-provider-kind in an administrator terminal on Windows. |
| Linux, or Docker Engine in WSL2 | Run `sudo cloud-provider-kind`. For three-node clusters you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace will not fit two three-node clusters. Use `--nodes 1` for `kc-c23b`, or a laptop. |

## If it does not work

| You see | Do this |
|---|---|
| `namespaces "kapra" not found` when you apply `app/` | The Namespace file was applied after the Deployment. Keep the name `00-namespace.yaml` (it sorts first), or run the same `apply` once more. |
| A script says `context guard: stopped` | Run `kubectl config use-context kind-kc-c23`. The move scripts name both clusters with `--context` themselves. |
| `drain.mjs` waits for a load balancer address | Start cloud-provider-kind in a second terminal, with `sudo` or as administrator, and leave it open. |
| The drain prints `Cannot evict pod` again and again | Run `kubectl get pdb -n kapra`. A budget with 0 allowed holds it. Fix the app as the task says, then drain again. |
| `cannot delete DaemonSet-managed Pods` | Add `--ignore-daemonsets`. kind runs kindnet and kube-proxy on every node. |
| `drain.mjs` counts failed requests | Check the readiness path, the preStop sleep and the grace period, then run the drain again. |
| `check-apis.mjs` prints `NOT SERVED` | Use the version the Deprecated API Migration Guide names for that kind. |
| `ErrImagePull` on `kc-c23b` | Run `kind load docker-image daftar-api:1.0.0 --name kc-c23b`. |
| The laptop slows down with six node containers | Delete `kc-c23b` and create it again with `--nodes 1`. |

## Cleanup

`node toolkit/cluster.mjs delete kc-c23` after the move, `node toolkit/cluster.mjs delete kc-c23b` after the test, and Ctrl+C in the cloud-provider-kind terminal. The image `daftar-api:1.0.0` stays on the laptop.
