# Challenge 2, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none for this challenge. The two fixes of the other challenges (the delete-and-apply step of challenge 1, the DNS check of challenge 3) are not needed here.

Key numbers: the starter is refused by the API server (selector does not match template labels); after the fix 3 Pods Ready under one ReplicaSet. After deleting one Pod the replacement is owned by the same ReplicaSet, 3 Pods again, no name reused, **8** SuccessfulCreate events, 1 ReplicaSet. The test passes (5 of 5).

```text
Part 1: fix the selector, then delete and watch
==================================================================

# Step 2: the test fails on purpose on the starter
$ node --test challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs
✖ the template labels match the selector (1.422863ms)
✔ the selector is still app: daftar-api (0.698487ms)
✖ the API server accepts deployment.yaml (114.307943ms)
✖ deployment/daftar-api has 3 ready replicas (85.847167ms)
✖ the c2.p1 facts show a replacement owned by the same ReplicaSet (0.905703ms)
ℹ tests 5
ℹ suites 0
ℹ pass 1
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 303.086411

✖ failing tests:

test at challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs:22:1
✖ the template labels match the selector (1.422863ms)
  AssertionError [ERR_ASSERTION]: the selector asks for app=daftar-api and spec.template.metadata.labels has app=daftar: make the template labels match the selector
  + actual - expected
  
  + 'daftar'
  - 'daftar-api'
           ^
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'daftar',
    expected: 'daftar-api',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs:35:1
✖ the API server accepts deployment.yaml (114.307943ms)
  AssertionError [ERR_ASSERTION]: The Deployment "daftar-api" is invalid: spec.template.metadata.labels: Invalid value: {"app":"daftar"}: `selector` does not match template `labels`
    make the template labels match the selector
  
  1 !== 0
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs:42:1
✖ deployment/daftar-api has 3 ready replicas (85.847167ms)
  Error [CommandError]: kubectl get deployment daftar-api -o json failed (exit 1): Error from server (NotFound): deployments.apps "daftar-api" not found
    code: 1,
    stdout: '',
    stderr: 'Error from server (NotFound): deployments.apps "daftar-api" not found\n'
  }

test at challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs:48:1
✖ the c2.p1 facts show a replacement owned by the same ReplicaSet (0.905703ms)
  AssertionError [ERR_ASSERTION]: facts.json has no c2.p1.replicaset_name, c2.p1.deleted_pod_name, c2.p1.replacement_pod_name, c2.p1.replacement_owner_name, c2.p1.pods_after_delete_count, c2.p1.names_reused_count, c2.p1.replicaset_created_events_count, c2.p1.replicaset_count: run node run.mjs in this folder
  + actual - expected
  
  + [
  +   'c2.p1.replicaset_name',
  +   'c2.p1.deleted_pod_name',
  +   'c2.p1.replacement_pod_name',
  +   'c2.p1.replacement_owner_name',
  +   'c2.p1.pods_after_delete_count',
  +   'c2.p1.names_reused_count',
  +   'c2.p1.replicaset_created_events_count',
  +   'c2.p1.replicaset_count'
  + ]
  - []
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'c2.p1.replicaset_name', 'c2.p1.deleted_pod_name', 'c2.p1.replacement_pod_name', 'c2.p1.replacement_owner_name', 'c2.p1.pods_after_delete_count', 'c2.p1.names_reused_count', 'c2.p1.replicaset_created_events_count', 'c2.p1.replicaset_count' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

# Step 3: apply the starter: the API server refuses it
$ kubectl --context kind-kc-c2 apply -f challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml
The Deployment "daftar-api" is invalid: spec.template.metadata.labels: Invalid value: {"app":"daftar"}: `selector` does not match template `labels`
(exit 1)

# Step 4: fix spec.template.metadata.labels.app to daftar-api
$ cp -R challenges/challenge-2-the-loop/part-1-delete-and-come-back/reference/. challenges/challenge-2-the-loop/part-1-delete-and-come-back/ && rm -rf challenges/challenge-2-the-loop/part-1-delete-and-come-back/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml
diff --git a/challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml b/challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml
index 94845c8..29cbf89 100644
--- a/challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml
+++ b/challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml
@@ -10,7 +10,7 @@ spec:
   template:
     metadata:
       labels:
-        app: daftar
+        app: daftar-api
     spec:
       containers:
         - name: daftar-api

# Step 5: apply the fixed file
$ kubectl --context kind-kc-c2 apply -f challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml
deployment.apps/daftar-api created

# Step 6: rollout status
$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 0 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Step 7: three Pods with app=daftar-api and one pod-template-hash
$ kubectl get pods --show-labels
NAME                          READY   STATUS    RESTARTS   AGE   LABELS
daftar-api-86f888bdfc-cmc94   1/1     Running   0          1s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-p8ff2   1/1     Running   0          1s    app=daftar-api,pod-template-hash=86f888bdfc
daftar-api-86f888bdfc-t86q5   1/1     Running   0          1s    app=daftar-api,pod-template-hash=86f888bdfc

# Step 8 (second terminal): kubectl get pods --watch, in the background, with the time of each line
# Step 9: delete one Pod
$ kubectl --context kind-kc-c2 delete pod daftar-api-86f888bdfc-cmc94
pod "daftar-api-86f888bdfc-cmc94" deleted from default namespace

# Step 10: three again
$ kubectl get pods
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-86f888bdfc-fq2bx   1/1     Running   0          4s
daftar-api-86f888bdfc-p8ff2   1/1     Running   0          8s
daftar-api-86f888bdfc-t86q5   1/1     Running   0          8s

# Step 11: the owner of the new Pod
$ kubectl get pod daftar-api-86f888bdfc-fq2bx -o jsonpath='{.metadata.ownerReferences[0].kind}/{.metadata.ownerReferences[0].name}'
ReplicaSet/daftar-api-86f888bdfc
# Step 12: delete every Pod with the label, three new names
$ kubectl --context kind-kc-c2 delete pods -l app=daftar-api
pod "daftar-api-86f888bdfc-fq2bx" deleted from default namespace
pod "daftar-api-86f888bdfc-p8ff2" deleted from default namespace
pod "daftar-api-86f888bdfc-t86q5" deleted from default namespace

$ kubectl get pods
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-86f888bdfc-44wkw   1/1     Running   0          2s
daftar-api-86f888bdfc-dfv2b   1/1     Running   0          2s
daftar-api-86f888bdfc-mwcf2   1/1     Running   0          2s

kubectl get pods --watch, as it ran in the second terminal:
09:28:19 NAME                          READY   STATUS    RESTARTS   AGE
09:28:19 daftar-api-86f888bdfc-cmc94   1/1     Running   0          1s
09:28:19 daftar-api-86f888bdfc-p8ff2   1/1     Running   0          1s
09:28:19 daftar-api-86f888bdfc-t86q5   1/1     Running   0          1s
09:28:22 daftar-api-86f888bdfc-cmc94   1/1     Terminating   0          4s
09:28:22 daftar-api-86f888bdfc-fq2bx   0/1     Pending       0          0s
09:28:22 daftar-api-86f888bdfc-cmc94   1/1     Terminating   0          4s
09:28:22 daftar-api-86f888bdfc-fq2bx   0/1     Pending       0          0s
09:28:23 daftar-api-86f888bdfc-fq2bx   0/1     ContainerCreating   0          1s
09:28:24 daftar-api-86f888bdfc-fq2bx   0/1     ContainerCreating   0          2s
09:28:25 daftar-api-86f888bdfc-fq2bx   1/1     Running             0          3s
09:28:25 daftar-api-86f888bdfc-cmc94   0/1     Completed           0          7s
09:28:25 daftar-api-86f888bdfc-cmc94   0/1     Completed           0          7s
09:28:25 daftar-api-86f888bdfc-cmc94   0/1     Completed           0          7s
09:28:25 daftar-api-86f888bdfc-cmc94   0/1     Completed           0          7s
09:28:26 daftar-api-86f888bdfc-fq2bx   1/1     Terminating         0          4s
09:28:26 daftar-api-86f888bdfc-p8ff2   1/1     Terminating         0          8s
09:28:26 daftar-api-86f888bdfc-dfv2b   0/1     Pending             0          0s
09:28:26 daftar-api-86f888bdfc-dfv2b   0/1     Pending             0          0s
09:28:26 daftar-api-86f888bdfc-p8ff2   1/1     Terminating         0          8s
09:28:26 daftar-api-86f888bdfc-t86q5   1/1     Terminating         0          8s
09:28:26 daftar-api-86f888bdfc-44wkw   0/1     Pending             0          0s
09:28:26 daftar-api-86f888bdfc-dfv2b   0/1     ContainerCreating   0          0s
09:28:26 daftar-api-86f888bdfc-44wkw   0/1     Pending             0          0s
09:28:26 daftar-api-86f888bdfc-mwcf2   0/1     Pending             0          0s
09:28:26 daftar-api-86f888bdfc-t86q5   1/1     Terminating         0          8s
09:28:26 daftar-api-86f888bdfc-mwcf2   0/1     Pending             0          0s
09:28:26 daftar-api-86f888bdfc-44wkw   0/1     ContainerCreating   0          0s
09:28:26 daftar-api-86f888bdfc-mwcf2   0/1     ContainerCreating   0          0s
09:28:26 daftar-api-86f888bdfc-t86q5   0/1     Completed           0          8s
09:28:26 daftar-api-86f888bdfc-p8ff2   0/1     Completed           0          8s
09:28:26 daftar-api-86f888bdfc-dfv2b   0/1     ContainerCreating   0          0s
09:28:26 daftar-api-86f888bdfc-fq2bx   1/1     Terminating         0          4s
09:28:26 daftar-api-86f888bdfc-t86q5   0/1     Completed           0          8s
09:28:26 daftar-api-86f888bdfc-t86q5   0/1     Completed           0          8s
09:28:26 daftar-api-86f888bdfc-dfv2b   1/1     Running             0          0s
09:28:27 daftar-api-86f888bdfc-p8ff2   0/1     Completed           0          9s
09:28:27 daftar-api-86f888bdfc-p8ff2   0/1     Completed           0          9s
09:28:27 daftar-api-86f888bdfc-44wkw   0/1     ContainerCreating   0          1s
09:28:27 daftar-api-86f888bdfc-mwcf2   0/1     ContainerCreating   0          1s
09:28:27 daftar-api-86f888bdfc-44wkw   1/1     Running             0          1s
09:28:27 daftar-api-86f888bdfc-mwcf2   1/1     Running             0          1s
09:28:27 daftar-api-86f888bdfc-fq2bx   0/1     Completed           0          5s
09:28:27 daftar-api-86f888bdfc-fq2bx   0/1     Completed           0          5s
09:28:27 daftar-api-86f888bdfc-fq2bx   0/1     Completed           0          5s
09:28:27 daftar-api-86f888bdfc-fq2bx   0/1     Completed           0          5s

# Step 13: run.mjs
$ node challenges/challenge-2-the-loop/part-1-delete-and-come-back/run.mjs
context guard: ok (kind-kc-c2)
ReplicaSet daftar-api-86f888bdfc owns daftar-api-86f888bdfc-44wkw, daftar-api-86f888bdfc-dfv2b, daftar-api-86f888bdfc-mwcf2
deleted daftar-api-86f888bdfc-44wkw
3 Ready Pods again: daftar-api-86f888bdfc-dfv2b, daftar-api-86f888bdfc-msm7s, daftar-api-86f888bdfc-mwcf2
replacement daftar-api-86f888bdfc-msm7s, owner ReplicaSet/daftar-api-86f888bdfc
SuccessfulCreate events on daftar-api-86f888bdfc: 8   ReplicaSets owned by the Deployment: 1
wrote 8 facts to facts.json (c2.p1.*); selector app=daftar-api

# Step 14: the test passes
$ node --test challenges/challenge-2-the-loop/part-1-delete-and-come-back/test.mjs
✔ the template labels match the selector (0.67309ms)
✔ the selector is still app: daftar-api (0.554456ms)
✔ the API server accepts deployment.yaml (147.444277ms)
✔ deployment/daftar-api has 3 ready replicas (86.68499ms)
✔ the c2.p1 facts show a replacement owned by the same ReplicaSet (0.343085ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 326.873966

$ git add challenges/challenge-2-the-loop/part-1-delete-and-come-back/deployment.yaml && git commit -m "Challenge 2: fixed Deployment"
[main d066d17] Challenge 2: fixed Deployment
 1 file changed, 1 insertion(+), 1 deletion(-)

==================================================================
```
