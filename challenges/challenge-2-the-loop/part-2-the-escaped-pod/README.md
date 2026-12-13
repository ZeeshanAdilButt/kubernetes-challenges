# Challenge 2, part 2: the escaped Pod

A Pod can leave its ReplicaSet without being deleted, by one label. The loop then treats it exactly like a deletion: it makes a new Pod, and the old one keeps running with nobody counting it. This part does that on purpose and proves it from the owner references.

## The idea

The ReplicaSet counts only Pods that match its selector. Change the `app` label of one running Pod to `app=daftar-escaped`, and the ReplicaSet sees two matching Pods where it wants three: it creates a replacement and removes itself from the escaped Pod's owner references. Four Pods now run with the same `pod-template-hash`; three are counted.

There is no file to fix. The fault you make is in the cluster, with one `kubectl label` command. The test fails until exactly one Pod carries `app=daftar-escaped`.

## Steps

Keep the cluster from part 1.

| Step | Command | What happens |
|---|---|---|
| 1 | `cd ../part-2-the-escaped-pod` | From the part 1 folder. |
| 2 | `node --test test.mjs` | Fails on purpose: no escaped Pod, no facts. |
| 3 | `kubectl get pods --show-labels` | Three Pods with `app=daftar-api`. |
| 4 | `kubectl --context kind-kc-c2 label pod <one-pod-name> app=daftar-escaped --overwrite` | `pod/<name> labeled`. Without `--overwrite`, kubectl refuses to change a set label. |
| 5 | `kubectl get pods --show-labels` | Four Pods: the escaped one keeps its name and age, a new one is seconds old. |
| 6 | `kubectl get pods -l app=daftar-api` | Still three. |
| 7 | `kubectl get pod <escaped-pod-name> -o jsonpath='{.metadata.ownerReferences[*].name}'` | An empty line: no owner. |
| 8 | `kubectl get rs` | `3` under DESIRED, CURRENT and READY. |
| 9 | `kubectl events --for replicaset/<replicaset-name>` | One more `SuccessfulCreate`, for the replacement. |
| 10 | `node run.mjs` | Writes the `c2.p2` facts. |
| 11 | `node --test test.mjs` | Passes. |

Leave the escaped Pod running: part 3 uses it. Commit `facts.json`.

## Facts

| Name | Goal |
|---|---|
| `c2.p2.escaped_pod_name` | the Pod you relabelled, one of the part 1 ReplicaSet's Pods |
| `c2.p2.escaped_owner_count` | 0 |
| `c2.p2.escaped_phase` | `Running` |
| `c2.p2.matching_pods_count` | 3 |
| `c2.p2.daftar_pods_total_count` | 4 (every Pod with the current `pod-template-hash`) |
| `c2.p2.replacement_pod_name` | from the newest `SuccessfulCreate` event, not the escaped name |
| `c2.p2.replicaset_current_count` | 3 |

The test checks the live cluster (one escaped Pod without owner, three matching) and then the facts. After part 3 has deleted the escaped Pod, the live check is skipped and the test says so; run the tests before you delete the cluster.

## Safety

`run.mjs` starts with the context guard for `kind-kc-c2`. It only reads; the one change is your `kubectl label`.

## What is different on Docker Desktop, WSL2 and Codespaces

Nothing here reaches a Pod or node address, so Docker Desktop's unreachable addresses do not matter. In WSL2, run every command in the WSL2 shell; the single quotes around the jsonpath work in bash and PowerShell, not in the old command prompt. In a Codespace the commands are the same.
