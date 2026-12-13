# Challenge 6 part 2: two Pods that wait

A Pending Pod looks the same whatever the reason, and the fix depends entirely on the reason. In this part two Pods wait for two different reasons on a three-node cluster: one asks for more memory than any node offers, the other is held back by a spread rule that counts a node it can never use. You read both reasons from the scheduler's own events and fix both.

## The idea

The scheduler places a Pod only on a node whose **allocatable** memory, minus what other Pods already requested, covers the Pod's request. When no node fits, the Pod stays `Pending` and the scheduler writes a `FailedScheduling` event that counts the nodes by reason.

A three-node kind cluster has a tainted control-plane node (`node-role.kubernetes.io/control-plane:NoSchedule`) and two workers. A one-node kind cluster has no taint at all, because kind removes it, so this part needs three nodes. A topology spread rule with `maxSkew: 1` over `kubernetes.io/hostname` counts every node as a group. By default the tainted control-plane node counts as a group with 0 Pods, so a second Pod on any worker would make the skew 2, and the third replica waits. The constraint has one setting that decides whether tainted nodes are counted. The Kubernetes page on topology spread constraints names it.

## Files

| File | What it is |
|---|---|
| `big-request.yaml` | you edit it: Pod `report-job`. Starter: memory request and limit `256Gi` |
| `spread.yaml` | you edit it: Deployment `daftar-api`, 3 replicas, `maxSkew: 1`, `DoNotSchedule`. Starter: the default, which counts the tainted node |
| `run.mjs` | reads the nodes, runs controls with the starter settings next to yours, writes the `c6.p2` facts; `--record` also writes `results.md` |
| `test.mjs` | checks your two files (no cluster needed) and your facts |

> **Memory.** Three nodes need more memory than a one-node cluster: each node is a container on your machine. On a laptop with 8 GB, close other programs first. Delete the cluster as soon as this part is done (`node toolkit/cluster.mjs delete kc-c6`). A 2-core Codespace may be slow; give each command more time.

Nothing new is downloaded: a new cluster has no images, so you load `daftar-api:1.0.0` again from your machine.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node toolkit/cluster.mjs delete kc-c6` | the one-node cluster of part 1 is deleted |
| 2 | `node toolkit/cluster.mjs create kc-c6 --nodes 3` | three `is Ready` lines |
| 3 | `kind load docker-image daftar-api:1.0.0 --name kc-c6` | the image is loaded into all three nodes |
| 4 | `kubectl get nodes` | `kc-c6-control-plane`, `kc-c6-worker`, `kc-c6-worker2` |
| 5 | `node --test challenges/challenge-6-resources/part-2-pending/test.mjs` | fails: the memory request is larger than any node offers, and the spread rule counts the tainted control-plane node |
| 6 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/big-request.yaml` | `pod/report-job created` |
| 7 | `kubectl get pods -o wide` | `report-job` is `Pending`, NODE `<none>` |
| 8 | `kubectl describe pod report-job` | `FailedScheduling`: `0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient memory.` |
| 9 | `kubectl describe node kc-c6-worker` | the Allocatable memory line; write it down |
| 10 | `kubectl get node kc-c6-control-plane -o jsonpath='{.spec.taints}'` | the `node-role.kubernetes.io/control-plane` taint with effect `NoSchedule` |
| 11 | edit `big-request.yaml` | a request that fits on a worker, using the Allocatable memory you wrote down in step 9; keep request and limit equal |
| 12 | `kubectl --context kind-kc-c6 delete pod report-job` | a Pod's resources cannot be changed by apply |
| 13 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/big-request.yaml` | `pod/report-job created` |
| 14 | `kubectl get pods -o wide` | `report-job` `Running` on a worker |
| 15 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/spread.yaml` | `deployment.apps/daftar-api created` |
| 16 | `kubectl get pods -l app=daftar-api -o wide` | two `Running`, one on each worker, and one `Pending` |
| 17 | `kubectl describe pod -l app=daftar-api` | the Pending one: `didn't match pod topology spread constraints` |
| 18 | edit `spread.yaml` | change the constraint so the tainted node is left out of the count; keep `maxSkew: 1` and `DoNotSchedule`. Stuck? Open the hint in chapter 7.7 part 2 |
| 19 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/spread.yaml` | `deployment.apps/daftar-api configured` |
| 20 | `kubectl rollout status deployment/daftar-api` | `successfully rolled out` |
| 21 | `kubectl get pods -l app=daftar-api -o wide` | three `Running`, on the two workers |
| 22 | `node challenges/challenge-6-resources/part-2-pending/run.mjs --record` | the nodes, the two controls waiting, yours running |
| 23 | `node toolkit/facts.js c6.p2` | your ten `c6.p2` facts |
| 24 | `node --test challenges/challenge-6-resources/part-2-pending/test.mjs` | passes |

How you know the spread is right: step 21 shows three `Running` Pods on the two workers, the control Pod in `run.mjs` stays Pending, and the test passes. Do not switch the rule off to get there: the test checks that `maxSkew` and `DoNotSchedule` are still set.

## What run.mjs records

`c6.p2.node_count` (3), `c6.p2.control_plane_taint` (expected `node-role.kubernetes.io/control-plane:NoSchedule`), `c6.p2.max_alloc_memory_mb` (the largest allocatable memory of a node, in MiB), `c6.p2.control_big_status` (expected `Pending`), `c6.p2.control_big_event`, `c6.p2.yours_report_request_mb`, `c6.p2.yours_report_status` (goal `Running`), `c6.p2.yours_report_node` (goal a worker), `c6.p2.control_spread_pending_count` (expected 1) and `c6.p2.yours_spread_pending_count` (goal 0). The controls are a Pod `report-job-control` and a Deployment `spread-control` with the starter settings; `run.mjs` deletes both at the end.

## Docker Desktop, WSL2 and Codespaces

> A kind node is a container, so its allocatable memory comes from the machine Docker runs on: the Docker Desktop virtual machine, the WSL2 virtual machine with Docker Engine, or the codespace. All three nodes share that one machine, so check whether they report the same number. Change Docker's memory and the number changes; that is why the run records it. With Docker Engine inside WSL2 you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512` for three nodes.

## If it does not work

| You see | Do this |
|---|---|
| `pod updates may not change fields other than` when you apply `big-request.yaml` | `kubectl --context kind-kc-c6 delete pod report-job`, then apply again |
| The third spread replica stays Pending after your fix | check that your change sits at the same depth as `maxSkew`, inside the constraint, then check the new ReplicaSet with `kubectl get rs` |
| `this part needs three nodes` | delete the cluster and create it with `--nodes 3`, then load the image again |
| The laptop becomes very slow | delete the cluster, close other programs and start again, or use a Codespace |

Commit your `big-request.yaml`, `spread.yaml`, `results.md` and `facts.json`. Then delete the cluster: `node toolkit/cluster.mjs delete kc-c6`.
