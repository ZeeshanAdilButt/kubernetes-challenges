# Challenge 2, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none for this challenge. The two fixes of the other challenges (the delete-and-apply step of challenge 1, the DNS check of challenge 3) are not needed here.

Key numbers: scale 3 to 5 created **2** Pods, scale 5 to 2 deleted **3** (the three newest), still **1** ReplicaSet, the escaped Pod untouched, **4 of 4** predictions matched, 3 replicas at the end. The test passes (4 of 4).

```text
Part 3: scale, and read the events
==================================================================

# Step 2: the test fails on purpose: the predictions are null
$ node --test challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/test.mjs
✖ predictions.json holds two whole numbers and two booleans (2.732466ms)
✔ predictions.json is committed, with no change since (8.266226ms)
✖ the c2.p3 facts show the loop scaled one ReplicaSet both ways (0.561416ms)
✖ no escaped Pod is left, and 3 Pods match (145.961615ms)
ℹ tests 4
ℹ suites 0
ℹ pass 1
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 251.824089

✖ failing tests:

test at challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/test.mjs:23:1
✖ predictions.json holds two whole numbers and two booleans (2.732466ms)
  AssertionError [ERR_ASSERTION]: predictions.json still has null for scale_up_created_count, scale_down_deleted_count, escaped_pod_still_running, new_replicaset_on_scale: write your guesses, then commit the file
  + actual - expected
  
  + [
  +   'scale_up_created_count',
  +   'scale_down_deleted_count',
  +   'escaped_pod_still_running',
  +   'new_replicaset_on_scale'
  + ]
  - []
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'scale_up_created_count', 'scale_down_deleted_count', 'escaped_pod_still_running', 'new_replicaset_on_scale' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/test.mjs:36:1
✖ the c2.p3 facts show the loop scaled one ReplicaSet both ways (0.561416ms)
  AssertionError [ERR_ASSERTION]: facts.json has no c2.p3.scale_up_created_count, c2.p3.scale_up_created_names, c2.p3.scale_down_deleted_count, c2.p3.scale_down_deleted_names, c2.p3.deleted_were_newest, c2.p3.replicaset_count, c2.p3.scaling_events_count, c2.p3.escaped_pod_untouched, c2.p3.final_replicas, c2.p3.predictions_matched_count: run node run.mjs in this folder
  + actual - expected
  
  + [
  +   'c2.p3.scale_up_created_count',
  +   'c2.p3.scale_up_created_names',
  +   'c2.p3.scale_down_deleted_count',
  +   'c2.p3.scale_down_deleted_names',
  +   'c2.p3.deleted_were_newest',
  +   'c2.p3.replicaset_count',
  +   'c2.p3.scaling_events_count',
  +   'c2.p3.escaped_pod_untouched',
  +   'c2.p3.final_replicas',
  +   'c2.p3.predictions_matched_count'
  + ]
  - []
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'c2.p3.scale_up_created_count', 'c2.p3.scale_up_created_names', 'c2.p3.scale_down_deleted_count', 'c2.p3.scale_down_deleted_names', 'c2.p3.deleted_were_newest', 'c2.p3.replicaset_count', 'c2.p3.scaling_events_count', 'c2.p3.escaped_pod_untouched', 'c2.p3.final_replicas', 'c2.p3.predictions_matched_count' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/test.mjs:48:1
✖ no escaped Pod is left, and 3 Pods match (145.961615ms)
  AssertionError [ERR_ASSERTION]: the escaped Pod still runs: kubectl delete pod -l app=daftar-escaped
  
  1 !== 0
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# Step 3: the predictions (the reference values), committed on their own first
$ cp -R challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/reference/. challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/ && rm -rf challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/predictions.json
{
  "scale_up_created_count": 2,
  "scale_down_deleted_count": 3,
  "escaped_pod_still_running": true,
  "new_replicaset_on_scale": false
}

$ git add challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/predictions.json && git commit -m "Challenge 2 part 3: my predictions"
[main 870e5d7] Challenge 2 part 3: my predictions
 1 file changed, 4 insertions(+), 4 deletions(-)

# Step 4: scale to 5
$ kubectl --context kind-kc-c2 scale deployment daftar-api --replicas=5
deployment.apps/daftar-api scaled

# Step 5: wait for 5 ready Pods; still one ReplicaSet
$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 3 of 5 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 4 of 5 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl get rs
NAME                    DESIRED   CURRENT   READY   AGE
daftar-api-86f888bdfc   5         5         5       16s

# Step 6: scale to 2
$ kubectl --context kind-kc-c2 scale deployment daftar-api --replicas=2
deployment.apps/daftar-api scaled

# Step 7: wait until the change has settled: two counted Pods, and the escaped one
$ kubectl rollout status deployment/daftar-api
deployment "daftar-api" successfully rolled out

$ kubectl get pods --show-labels
NAME                          READY   STATUS    RESTARTS   AGE   LABELS
daftar-api-86f888bdfc-dfv2b   1/1     Running   0          11s   app=daftar-escaped,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-msm7s   1/1     Running   0          9s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-mwcf2   1/1     Running   0          11s   app=daftar-api,pod-template-hash=86f888bdfc

# Step 8: what the Deployment asked for
$ kubectl events --for deployment/daftar-api
LAST SEEN   TYPE     REASON              OBJECT                  MESSAGE
19s         Normal   ScalingReplicaSet   Deployment/daftar-api   Scaled up replica set daftar-api-86f888bdfc from 0 to 3
3s          Normal   ScalingReplicaSet   Deployment/daftar-api   Scaled up replica set daftar-api-86f888bdfc from 3 to 5
2s          Normal   ScalingReplicaSet   Deployment/daftar-api   Scaled down replica set daftar-api-86f888bdfc from 5 to 2

# Step 9: what the ReplicaSet did: two Created pod lines, then three Deleted pod lines
$ kubectl events --for replicaset/daftar-api-86f888bdfc
LAST SEEN         TYPE     REASON             OBJECT                             MESSAGE
19s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-t86q5
19s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-p8ff2
19s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-cmc94
15s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-fq2bx
11s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-dfv2b
11s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-44wkw
11s               Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-mwcf2
9s                Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-msm7s
7s                Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-7tvlp
3s (x2 over 3s)   Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   (combined from similar events): Created pod: daftar-api-86f888bdfc-bd6rl
2s                Normal   SuccessfulDelete   ReplicaSet/daftar-api-86f888bdfc   Deleted pod: daftar-api-86f888bdfc-7tvlp
2s                Normal   SuccessfulDelete   ReplicaSet/daftar-api-86f888bdfc   Deleted pod: daftar-api-86f888bdfc-qnsbl
2s                Normal   SuccessfulDelete   ReplicaSet/daftar-api-86f888bdfc   Deleted pod: daftar-api-86f888bdfc-bd6rl

# Step 10: back to three
$ kubectl --context kind-kc-c2 scale deployment daftar-api --replicas=3
deployment.apps/daftar-api scaled

$ kubectl get pods --show-labels
NAME                          READY   STATUS    RESTARTS   AGE   LABELS
daftar-api-86f888bdfc-dfv2b   1/1     Running   0          14s   app=daftar-escaped,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-msm7s   1/1     Running   0          12s   app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-mwcf2   1/1     Running   0          14s   app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-t9ck9   1/1     Running   0          3s    app=daftar-api,pod-template-hash=86f888bdfc

# Step 11: run.mjs scales 3, 5, 2 and back to 3 itself
$ node challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/run.mjs
context guard: ok (kind-kc-c2)
escaped Pod: daftar-api-86f888bdfc-dfv2b
scaled to 5: created 2 (daftar-api-86f888bdfc-248bm, daftar-api-86f888bdfc-9h49x), names from the Pod list (the events named 1, some were combined)
scaled to 2: deleted 3 (daftar-api-86f888bdfc-248bm, daftar-api-86f888bdfc-9h49x, daftar-api-86f888bdfc-t9ck9), names from events
the three deleted were the three newest: yes
ScalingReplicaSet events since the first scale: 2   ReplicaSets: 1
escaped Pod untouched: yes   replicas now: 3
  scale_up_created_count     you said 2, measured 2
  scale_down_deleted_count   you said 3, measured 3
  escaped_pod_still_running  you said true, measured true
  new_replicaset_on_scale    you said false, measured false
predictions matched: 4 of 4
wrote 10 facts to facts.json (c2.p3.*)

# Step 12: the escaped Pod's life ends
$ kubectl --context kind-kc-c2 delete pod -l app=daftar-escaped
pod "daftar-api-86f888bdfc-dfv2b" deleted from default namespace

# Step 13: nothing owns it, so it does not come back
$ kubectl get pods -l app=daftar-escaped
No resources found in default namespace.

$ kubectl get pods -l app=daftar-escaped
No resources found in default namespace.

# Step 14: the test passes
$ node --test challenges/challenge-2-the-loop/part-3-scale-and-read-the-events/test.mjs
✔ predictions.json holds two whole numbers and two booleans (1.377397ms)
✔ predictions.json is committed, with no change since (8.799314ms)
✔ the c2.p3 facts show the loop scaled one ReplicaSet both ways (0.196559ms)
✔ no escaped Pod is left, and 3 Pods match (141.494081ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 238.542076

==================================================================
```
