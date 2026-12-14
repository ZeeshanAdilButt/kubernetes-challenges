# Challenge 7, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid each part's reference/ folder over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose).

Key numbers: the control (no volume) had 3 rows, then 0 after the Pod was deleted; the StorageClass is `standard` (`rancher.io/local-path`, `WaitForFirstConsumer`, reclaim `Delete`); with the fixed claim and mount path 3 rows before and 3 after, from a new Pod. The test passes (5 of 5).

```text
==================================================================
Part 1: a claim that outlives a Pod
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs
▶ files
  ✖ pvc.yaml: a claim kind can provision (6.891742ms)
  ✖ postgres.yaml: one Postgres with the claim at the Postgres 18 path (4.836686ms)
✖ files (14.005399ms)
▶ facts
  ✖ the control lost its table with its Pod (0.737433ms)
  ✖ your claim is Bound (0.329463ms)
  ✖ your rows survived a new Pod (3.611725ms)
✖ facts (5.438426ms)
ℹ tests 5
ℹ suites 2
ℹ pass 0
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 250.357391

✖ failing tests:

test at challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:18:3
✖ pvc.yaml: a claim kind can provision (6.891742ms)
  AssertionError [ERR_ASSERTION]: storageClassName "fast-ssd" does not exist on kind; leave the line out to use the default class, or name standard
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:28:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9
      at Array.map (<anonymous>) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:31:3
✖ postgres.yaml: one Postgres with the claim at the Postgres 18 path (4.836686ms)
  AssertionError [ERR_ASSERTION]: the claim is mounted at /var/lib/postgresql/data; Postgres 18 images keep their data under /var/lib/postgresql
  + actual - expected
  
  + '/var/lib/postgresql/data'
  - '/var/lib/postgresql'
                        ^
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:44:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Promise.all (index 0)
      at async Suite.run (node:internal/test_runner/test:1905:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '/var/lib/postgresql/data',
    expected: '/var/lib/postgresql',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:66:3
✖ the control lost its table with its Pod (0.737433ms)
  AssertionError [ERR_ASSERTION]: c7.p1.control_rows_after is missing: run node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:62:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:67:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9 {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:70:3
✖ your claim is Bound (0.329463ms)
  AssertionError [ERR_ASSERTION]: c7.p1.yours_claim_phase is missing: run node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:62:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:71:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Promise.all (index 0)
      at async Suite.run (node:internal/test_runner/test:1905:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:74:3
✖ your rows survived a new Pod (3.611725ms)
  AssertionError [ERR_ASSERTION]: c7.p1.yours_rows_before is missing: run node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:62:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs:75:20)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
(exit 1)

# Steps 2 to 4: the secret and the control, Postgres with no volume
$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/secret.yaml
secret/postgres-auth created

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/no-claim.yaml
deployment.apps/postgres-no-claim created

$ kubectl rollout status deployment/postgres-no-claim --timeout=300s
Waiting for deployment "postgres-no-claim" rollout to finish: 0 of 1 updated replicas are available...
deployment "postgres-no-claim" successfully rolled out

# Step 5: three rows (guess: how many will the new Pod find?)
$ node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres-no-claim add 3
context kind-kc-c7: ok
pod postgres-no-claim-674595bd6-qzjb9 (ready)
added 3 rows to orders
orders: 3 rows

# Steps 6 and 7: delete the Pod, count in the new one
$ kubectl --context kind-kc-c7 delete pod -l app=postgres-no-claim
pod "postgres-no-claim-674595bd6-qzjb9" deleted from default namespace

$ node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres-no-claim count
context kind-kc-c7: ok
pod postgres-no-claim-674595bd6-gfgxc (ready)
orders: no such table

# Steps 8 to 10: the claim names a class kind does not have
$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
persistentvolumeclaim/postgres-data created

$ kubectl get pvc
NAME            STATUS    VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
postgres-data   Pending                                      fast-ssd       <unset>                 0s

$ kubectl describe pvc postgres-data
Name:          postgres-data
Namespace:     default
StorageClass:  fast-ssd
Status:        Pending
Volume:        
Labels:        kc.challenge=7
Annotations:   <none>
Finalizers:    [kubernetes.io/pvc-protection]
Capacity:      
Access Modes:  
VolumeMode:    Filesystem
Used By:       <none>
Events:
  Type     Reason              Age   From                         Message
  ----     ------              ----  ----                         -------
  Warning  ProvisioningFailed  1s    persistentvolume-controller  storageclass.storage.k8s.io "fast-ssd" not found

# Steps 11 to 13: a class this cluster has (the reference fix), delete the claim, apply again
$ cp challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/reference/pvc.yaml challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
diff --git a/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml b/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
index 8277686..429ed39 100644
--- a/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
+++ b/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
@@ -7,7 +7,6 @@ metadata:
     kc.challenge: "7"
 spec:
   accessModes: ["ReadWriteOnce"]
-  storageClassName: fast-ssd
   resources:
     requests:
       storage: 1Gi

$ kubectl --context kind-kc-c7 delete pvc postgres-data
persistentvolumeclaim "postgres-data" deleted from default namespace

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
persistentvolumeclaim/postgres-data created

# Steps 14 and 15: still Pending, waiting for the first consumer
$ kubectl get pvc
NAME            STATUS    VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
postgres-data   Pending                                      standard       <unset>                 0s

$ kubectl describe pvc postgres-data
Name:          postgres-data
Namespace:     default
StorageClass:  standard
Status:        Pending
Volume:        
Labels:        kc.challenge=7
Annotations:   <none>
Finalizers:    [kubernetes.io/pvc-protection]
Capacity:      
Access Modes:  
VolumeMode:    Filesystem
Used By:       <none>
Events:
  Type    Reason                Age   From                         Message
  ----    ------                ----  ----                         -------
  Normal  WaitForFirstConsumer  0s    persistentvolume-controller  waiting for first consumer to be created before binding

# Steps 16 to 19: apply Postgres (the wrong mount path), the claim binds, the Pod crashes
$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
deployment.apps/postgres created

$ kubectl get pvc
NAME            STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
postgres-data   Bound    pvc-636548c8-e216-45fb-afef-6115bc17d8e4   1Gi        RWO            standard       <unset>                 4s

$ kubectl get pods -l app=postgres
NAME                        READY   STATUS             RESTARTS     AGE
postgres-867f98ff8f-zn4hn   0/1     CrashLoopBackOff   1 (2s ago)   8s

$ kubectl logs deployment/postgres
Error: in 18+, these Docker images are configured to store database data in a
       format which is compatible with "pg_ctlcluster" (specifically, using
       major-version-specific directory names).  This better reflects how
       PostgreSQL itself works, and how upgrades are to be performed.

       See also https://github.com/docker-library/postgres/pull/1259

       Counter to that, there appears to be PostgreSQL data in:
         /var/lib/postgresql/data (unused mount/volume)

       This is usually the result of upgrading the Docker image without
       upgrading the underlying database using "pg_upgrade" (which requires both
       versions).

       The suggested container configuration for 18+ is to place a single mount
       at /var/lib/postgresql which will then place PostgreSQL data in a
       subdirectory, allowing usage of "pg_upgrade --link" without mount point
       boundary issues.

       See https://github.com/docker-library/postgres/issues/37 for a (long)
       discussion around this process, and suggestions for how to do so.

# Steps 20 to 22: the mount path the error asks for (the reference fix), apply, roll out
$ cp challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/reference/postgres.yaml challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
diff --git a/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml b/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
index 8cb9c2f..d822e5b 100644
--- a/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
+++ b/challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
@@ -50,7 +50,7 @@ spec:
               memory: 512Mi
           volumeMounts:
             - name: data
-              mountPath: /var/lib/postgresql/data
+              mountPath: /var/lib/postgresql
       volumes:
         - name: data
           persistentVolumeClaim:

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
deployment.apps/postgres configured

$ kubectl rollout status deployment/postgres --timeout=300s
Waiting for deployment "postgres" rollout to finish: 0 out of 1 new replicas have been updated...
Waiting for deployment "postgres" rollout to finish: 0 out of 1 new replicas have been updated...
Waiting for deployment "postgres" rollout to finish: 0 out of 1 new replicas have been updated...
Waiting for deployment "postgres" rollout to finish: 0 of 1 updated replicas are available...
deployment "postgres" successfully rolled out

# Steps 23 to 25: three rows, delete the Pod, count in the new one
$ node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres add 3
context kind-kc-c7: ok
pod postgres-b6bf958d8-49l8g (ready)
added 3 rows to orders
orders: 3 rows

$ kubectl --context kind-kc-c7 delete pod -l app=postgres
pod "postgres-b6bf958d8-49l8g" deleted from default namespace

$ node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/rows.mjs postgres count
context kind-kc-c7: ok
pod postgres-b6bf958d8-k7qf7 (ready)
orders: 3 rows

# Steps 26 to 28: run.mjs --record, the facts, the test
$ node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record
context kind-kc-c7: ok
storageclass standard: provisioner rancher.io/local-path, binding WaitForFirstConsumer, reclaim Delete, default yes
control postgres-no-claim-674595bd6-gfgxc: added 3 rows, orders: 3 rows
control after delete, new Pod postgres-no-claim-674595bd6-sjtkj: orders: no such table
yours postgres-b6bf958d8-k7qf7: orders: 3 rows
yours after delete, new Pod postgres-b6bf958d8-fdqmr: orders: 3 rows
claim postgres-data: Bound, class standard, volume pvc-636548c8-e216-45fb-afef-6115bc17d8e4, reclaim Delete
deleted deployment postgres-no-claim
facts written: c7.p1
results.md written

$ node toolkit/facts.js c7.p1
c7.p1.binding_mode         = "WaitForFirstConsumer"
c7.p1.control_rows_after   = 0
c7.p1.control_rows_before  = 3
c7.p1.provisioner          = "rancher.io/local-path"
c7.p1.storage_class        = "standard"
c7.p1.yours_claim_phase    = "Bound"
c7.p1.yours_pod_replaced   = true
c7.p1.yours_reclaim_policy = "Delete"
c7.p1.yours_rows_after     = 3
c7.p1.yours_rows_before    = 3

$ node --test challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs
▶ files
  ✔ pvc.yaml: a claim kind can provision (4.828039ms)
  ✔ postgres.yaml: one Postgres with the claim at the Postgres 18 path (1.994124ms)
✔ files (8.913387ms)
▶ facts
  ✔ the control lost its table with its Pod (0.747222ms)
  ✔ your claim is Bound (0.425012ms)
  ✔ your rows survived a new Pod (0.238434ms)
✔ facts (2.037695ms)
ℹ tests 5
ℹ suites 2
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 211.681168

$ git add -A challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod && git commit -m "Challenge 7 part 1: a claim that outlives the Pod"
[main 3a5074b] Challenge 7 part 1: a claim that outlives the Pod
 5 files changed, 14 insertions(+), 73 deletions(-)
 delete mode 100644 challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/reference/postgres.yaml
 delete mode 100644 challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/reference/pvc.yaml
```
