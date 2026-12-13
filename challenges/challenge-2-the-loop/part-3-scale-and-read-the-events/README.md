# Challenge 2, part 3: scale, and read the events

The only record of what the loop decided is a short line in a list of events. This part changes the count up and down and reads each decision: which Pods were made, which were removed, and whether anything else changed.

## The idea

The Deployment records what it asked for, `ScalingReplicaSet` with a message such as `Scaled up replica set daftar-api-6d4f9c7b8d from 3 to 5`. The ReplicaSet records what it did: `SuccessfulCreate` with `Created pod: <name>` and `SuccessfulDelete` with `Deleted pod: <name>`. `kubectl events` prints them in five columns: LAST SEEN, TYPE, REASON, OBJECT and MESSAGE. A change of count is not a rollout: only a template change makes a new ReplicaSet. The escaped Pod from part 2 has no owner, so scaling does not touch it.

Before you scale, open `predictions.json` and replace the four `null` values: how many Pods are created from 3 to 5, how many are deleted from 5 to 2, whether the escaped Pod still runs after that, and whether scaling makes a new ReplicaSet. Commit the file on its own first: the test checks that it is committed and unchanged since.

## Steps

Keep the cluster from part 2, with the escaped Pod still running.

| Step | Command | What happens |
|---|---|---|
| 1 | `cd ../part-3-scale-and-read-the-events` | From the part 2 folder. |
| 2 | `node --test test.mjs` | Fails on purpose: the predictions are `null`. |
| 3 | `git add predictions.json` and `git commit -m "Challenge 2 part 3: my predictions"` | Your guesses come first in the history. |
| 4 | `kubectl --context kind-kc-c2 scale deployment daftar-api --replicas=5` | `deployment.apps/daftar-api scaled`. |
| 5 | `kubectl rollout status deployment/daftar-api` then `kubectl get rs` | Wait for 5 ready Pods first. Still one ReplicaSet. |
| 6 | `kubectl --context kind-kc-c2 scale deployment daftar-api --replicas=2` | |
| 7 | `kubectl rollout status deployment/daftar-api` then `kubectl get pods --show-labels` | Wait until the change has settled. Two counted Pods, and the escaped one. |
| 8 | `kubectl events --for deployment/daftar-api` | What the Deployment asked for. |
| 9 | `kubectl events --for replicaset/<replicaset-name>` | Two `Created pod:` lines, then three `Deleted pod:` lines. |
| 10 | `kubectl --context kind-kc-c2 scale deployment daftar-api --replicas=3` | |
| 11 | `node run.mjs` | Scales 3, 5, 2 and back to 3 itself, reads the events after each step, writes the `c2.p3` facts. |
| 12 | `kubectl --context kind-kc-c2 delete pod -l app=daftar-escaped` | The escaped Pod's life ends. |
| 13 | `kubectl get pods -l app=daftar-escaped` | `No resources found in default namespace.`, and it keeps saying so: nothing owns it. |
| 14 | `node --test test.mjs` | Passes. |

Then, from the repository root, run the three tests before you delete the cluster (part 2's test reads the cluster until part 3's facts exist):

```bash
node --test challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs
node --test challenges/challenge-2-the-loop/part-2-the-escaped-pod/test.mjs
node --test challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/test.mjs
git add challenges/challenge-2-the-loop facts.json
git commit -m "Challenge 2: the loop, my three parts"
git push
node toolkit/cluster.mjs delete kc-c2
```

## Facts

| Name | Goal |
|---|---|
| `c2.p3.scale_up_created_count` and `c2.p3.scale_up_created_names` | 2, and their names |
| `c2.p3.scale_down_deleted_count` and `c2.p3.scale_down_deleted_names` | 3, and their names |
| `c2.p3.deleted_were_newest` | recorded, not judged: creation times are grouped on a log scale and ties are random |
| `c2.p3.replicaset_count` | 1 |
| `c2.p3.scaling_events_count` | at least 2 |
| `c2.p3.escaped_pod_untouched` | `true`: same UID, Running, no owner |
| `c2.p3.final_replicas` | 3 |
| `c2.p3.predictions_matched_count` | recorded, not judged |

`run.mjs` takes the created and deleted names from the ReplicaSet's events when they name every Pod. The API server merges events with the same reason and message, and the event recorder can combine many similar events of one object into one line; when that happens, `run.mjs` takes the names from the Pod list instead and says so.

## Safety

`run.mjs` starts with the context guard for `kind-kc-c2` and only scales `deployment/daftar-api` in `default`. It never deletes the escaped Pod: you do that with the label selector above.

## What is different on Docker Desktop, WSL2 and Codespaces

Nothing here reaches a Pod or node address. In WSL2, run Git, kubectl and kind in the same WSL2 shell, in the folder of your repository, so the commit check sees your commit. In a Codespace the commands are the same; delete the cluster when you finish the challenge.
