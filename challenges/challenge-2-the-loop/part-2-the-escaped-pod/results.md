# Challenge 2, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none for this challenge. The two fixes of the other challenges (the delete-and-apply step of challenge 1, the DNS check of challenge 3) are not needed here.

Key numbers: the relabelled Pod keeps running with **0** owner references, **3** Pods still match app=daftar-api, **4** Pods carry the template hash, the ReplicaSet still counts 3 and made one extra Pod. The test passes (2 of 2; after part 3 it checks the recorded facts, because the escaped Pod is deleted on purpose).

```text
Part 2: the escaped Pod
==================================================================

# Step 2: the test fails on purpose: no escaped Pod, no facts
$ node --test challenges/challenge-2-the-loop/part-2-the-escaped-pod/test.mjs
✖ exactly one Pod has escaped, with no owner, and 3 still match (89.754636ms)
✖ the c2.p2 facts show the Pod escaped and was replaced (1.278325ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 177.816286

✖ failing tests:

test at challenges/challenge-2-the-loop/part-2-the-escaped-pod/test.mjs:20:1
✖ exactly one Pod has escaped, with no owner, and 3 still match (89.754636ms)
  AssertionError [ERR_ASSERTION]: 0 Pods have app=daftar-escaped: relabel exactly one with kubectl label pod <name> app=daftar-escaped --overwrite
  
  0 !== 1
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-2-the-loop/part-2-the-escaped-pod/test.mjs:28:1
✖ the c2.p2 facts show the Pod escaped and was replaced (1.278325ms)
  AssertionError [ERR_ASSERTION]: facts.json has no c2.p2.escaped_pod_name, c2.p2.escaped_owner_count, c2.p2.escaped_phase, c2.p2.matching_pods_count, c2.p2.daftar_pods_total_count, c2.p2.replacement_pod_name, c2.p2.replicaset_current_count: run node run.mjs in this folder after the relabel
  + actual - expected
  
  + [
  +   'c2.p2.escaped_pod_name',
  +   'c2.p2.escaped_owner_count',
  +   'c2.p2.escaped_phase',
  +   'c2.p2.matching_pods_count',
  +   'c2.p2.daftar_pods_total_count',
  +   'c2.p2.replacement_pod_name',
  +   'c2.p2.replicaset_current_count'
  + ]
  - []
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'c2.p2.escaped_pod_name', 'c2.p2.escaped_owner_count', 'c2.p2.escaped_phase', 'c2.p2.matching_pods_count', 'c2.p2.daftar_pods_total_count', 'c2.p2.replacement_pod_name', 'c2.p2.replicaset_current_count' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

# Step 3: three Pods with app=daftar-api
$ kubectl get pods --show-labels
NAME                          READY   STATUS    RESTARTS   AGE   LABELS
daftar-api-86f888bdfc-dfv2b   1/1     Running   0          4s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-msm7s   1/1     Running   0          2s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-mwcf2   1/1     Running   0          4s    app=daftar-api,pod-template-hash=86f888bdfc

# Step 4: relabel one Pod so it escapes its ReplicaSet
$ kubectl --context kind-kc-c2 label pod daftar-api-86f888bdfc-dfv2b app=daftar-escaped --overwrite
pod/daftar-api-86f888bdfc-dfv2b labeled

# Step 5: four Pods, the escaped one keeps its name and age
$ kubectl get pods --show-labels
NAME                          READY   STATUS    RESTARTS   AGE   LABELS
daftar-api-86f888bdfc-7tvlp   1/1     Running   0          2s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-dfv2b   1/1     Running   0          6s    app=daftar-escaped,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-msm7s   1/1     Running   0          4s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-mwcf2   1/1     Running   0          6s    app=daftar-api,pod-template-hash=86f888bdfc

# Step 6: still three counted
$ kubectl get pods -l app=daftar-api
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-86f888bdfc-7tvlp   1/1     Running   0          2s
daftar-api-86f888bdfc-msm7s   1/1     Running   0          4s
daftar-api-86f888bdfc-mwcf2   1/1     Running   0          6s

# Step 7: the escaped Pod has no owner
$ kubectl get pod daftar-api-86f888bdfc-dfv2b -o jsonpath='{.metadata.ownerReferences[*].name}'

# Step 8: the ReplicaSet still wants and has three
$ kubectl get rs
NAME                    DESIRED   CURRENT   READY   AGE
daftar-api-86f888bdfc   3         3         3       14s

# Step 9: one more SuccessfulCreate, for the replacement
$ kubectl events --for replicaset/daftar-api-86f888bdfc
LAST SEEN   TYPE     REASON             OBJECT                             MESSAGE
15s         Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-t86q5
15s         Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-p8ff2
15s         Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-cmc94
11s         Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-fq2bx
7s          Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-dfv2b
7s          Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-44wkw
7s          Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-mwcf2
5s          Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-msm7s
3s          Normal   SuccessfulCreate   ReplicaSet/daftar-api-86f888bdfc   Created pod: daftar-api-86f888bdfc-7tvlp

# Step 10: run.mjs
$ node challenges/challenge-2-the-loop/part-2-the-escaped-pod/run.mjs
context guard: ok (kind-kc-c2)
escaped Pod: daftar-api-86f888bdfc-dfv2b
Pods matching app=daftar-api, Ready: 3
owner references on the escaped Pod: 0   phase: Running
Pods with pod-template-hash=86f888bdfc: 4   ReplicaSet daftar-api-86f888bdfc counts 3
newest SuccessfulCreate: daftar-api-86f888bdfc-7tvlp
wrote 7 facts to facts.json (c2.p2.*)

# Step 11: the test passes (the escaped Pod is still running, so the live check runs)
$ cp -R challenges/challenge-2-the-loop/part-2-the-escaped-pod/reference/. challenges/challenge-2-the-loop/part-2-the-escaped-pod/ && rm -rf challenges/challenge-2-the-loop/part-2-the-escaped-pod/reference   (the reference fix, laid over its parent)

$ node --test challenges/challenge-2-the-loop/part-2-the-escaped-pod/test.mjs
✔ exactly one Pod has escaped, with no owner, and 3 still match (142.898022ms)
✔ the c2.p2 facts show the Pod escaped and was replaced (0.785626ms)
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 224.89819

==================================================================
```
