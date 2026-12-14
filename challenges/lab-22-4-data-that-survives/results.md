# Lab 22.4: data that survives: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: All four files were fixed with the reference answer. The README says `delete statefulset` and `delete service` before applying again, and the script did.

Key numbers: Claim data-postgres-0 Bound on kc-c22-worker. The migration Job ran twice, Complete both times, products holds 3 rows. After deleting postgres-0 a new Pod (new UID) still had the 5 orders. With the volume node cordoned the new Pod waited Pending ("0/3 nodes are available: 1 node(s) didn't match PersistentVolume's node affinity, ..."), and after uncordon the 5 orders were still there. The test passes (7 of 7).

```text
Before the lab: a three-node cluster
==================================================================

$ node toolkit/cluster.mjs delete kc-c22
cluster.mjs: no cluster kc-c22, nothing to delete

$ node toolkit/cluster.mjs create kc-c22 --nodes 3
cluster.mjs: creating kc-c22 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c22-control-plane is Ready
cluster.mjs: node kc-c22-worker is Ready
cluster.mjs: node kc-c22-worker2 is Ready
cluster.mjs: current context is now kind-kc-c22
cluster.mjs: done in 62 s

$ kubectl config current-context
kind-kc-c22

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c22-control-plane   Ready    control-plane   25s   v1.37.0
kc-c22-worker          Ready    <none>          15s   v1.37.0
kc-c22-worker2         Ready    <none>          15s   v1.37.0

$ kubectl get storageclass
NAME                 PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
standard (default)   rancher.io/local-path   Delete          WaitForFirstConsumer   false                  21s


==================================================================
The starter
==================================================================

# Run the test, then apply the starter and read what Postgres says
$ node --test challenges/lab-22-4-data-that-survives/test.mjs
✖ statefulset.yaml: the data lives on a claim template, mounted at /var/lib/postgresql (2.392225ms)
✖ service.yaml: a headless Service for app=postgres on 5432 (0.466381ms)
✖ migration-sql.yaml: the migration is safe to run twice (2.253299ms)
✖ migrate-job.yaml: the Job fails fast and does not retry forever (0.972001ms)
✖ facts: the claim is Bound, and the migration ran twice with 3 products (0.273773ms)
✖ facts: the rows survived a Pod delete (0.157824ms)
✖ facts: the Pod waited for the node of its volume, and the rows survived (0.131173ms)
ℹ tests 7
ℹ suites 0
ℹ pass 0
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 82.006508

✖ failing tests:

test at challenges/lab-22-4-data-that-survives/test.mjs:30:1
✖ statefulset.yaml: the data lives on a claim template, mounted at /var/lib/postgresql (2.392225ms)
  AssertionError [ERR_ASSERTION]: statefulset.yaml: the volume data is an emptyDir, which goes with the Pod (chapter 8.2)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:33:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-22-4-data-that-survives/test.mjs:49:1
✖ service.yaml: a headless Service for app=postgres on 5432 (0.466381ms)
  AssertionError [ERR_ASSERTION]: service.yaml: without clusterIP: None, postgres-0.postgres does not resolve (chapter 8.4)
  + actual - expected
  
  + undefined
  - 'None'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:51:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'None',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-22-4-data-that-survives/test.mjs:56:1
✖ migration-sql.yaml: the migration is safe to run twice (2.253299ms)
  AssertionError [ERR_ASSERTION]: migration-sql.yaml: a second run fails with relation "products" already exists (chapter 8.6)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:59:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: "CREATE TABLE products (\n  sku   text PRIMARY KEY,\n  name  text NOT NULL,\n  price integer NOT NULL\n);\nINSERT INTO products (sku, name, price) VALUES\n  ('KRT-BLU-M', 'Blue kurta, medium', 3200),\n  ('SCF-RED',   'Red scarf',           900),\n  ('DUP-GRN',   'Green dupatta',      1500);\n",
    expected: /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+products/i,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/lab-22-4-data-that-survives/test.mjs:63:1
✖ migrate-job.yaml: the Job fails fast and does not retry forever (0.972001ms)
  AssertionError [ERR_ASSERTION]: migrate-job.yaml: restartPolicy should be Never, so each try is a new Pod you can read (chapter 8.6)
  + actual - expected
  
  + 'OnFailure'
  - 'Never'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:65:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'OnFailure',
    expected: 'Never',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-22-4-data-that-survives/test.mjs:76:1
✖ facts: the claim is Bound, and the migration ran twice with 3 products (0.273773ms)
  AssertionError [ERR_ASSERTION]: l22.4.claim_phase is missing: node challenges/lab-22-4-data-that-survives/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:72:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:77:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-22-4-data-that-survives/test.mjs:83:1
✖ facts: the rows survived a Pod delete (0.157824ms)
  AssertionError [ERR_ASSERTION]: l22.4.rows_before is missing: node challenges/lab-22-4-data-that-survives/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:72:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:84:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-22-4-data-that-survives/test.mjs:90:1
✖ facts: the Pod waited for the node of its volume, and the rows survived (0.131173ms)
  AssertionError [ERR_ASSERTION]: l22.4.pending_on_cordon is missing: node challenges/lab-22-4-data-that-survives/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:72:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-4-data-that-survives/test.mjs:91:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
(exit 1)

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/secret.yaml -f challenges/lab-22-4-data-that-survives/service.yaml -f challenges/lab-22-4-data-that-survives/statefulset.yaml
secret/postgres-auth created
service/postgres created
statefulset.apps/postgres created

$ kubectl get pods -l app=postgres
NAME         READY   STATUS              RESTARTS   AGE
postgres-0   0/1     ContainerCreating   0          0s

$ kubectl logs postgres-0
Error from server (BadRequest): container "postgres" in pod "postgres-0" is waiting to start: ContainerCreating
(exit 1)

$ kubectl get pvc
No resources found in default namespace.


==================================================================
The four fixes
==================================================================

# Fix service.yaml, statefulset.yaml, migration-sql.yaml and migrate-job.yaml (the reference fix)
$ cp -R challenges/lab-22-4-data-that-survives/reference/. challenges/lab-22-4-data-that-survives/ && rm -rf challenges/lab-22-4-data-that-survives/reference   (the reference fix, laid over its parent)

$ git diff --stat -- challenges/lab-22-4-data-that-survives
 .../lab-22-4-data-that-survives/migrate-job.yaml   |  7 +--
 .../lab-22-4-data-that-survives/migration-sql.yaml |  7 +--
 .../reference/migrate-job.yaml                     | 44 ----------------
 .../reference/migration-sql.yaml                   | 19 -------
 .../reference/service.yaml                         | 15 ------
 .../reference/statefulset.yaml                     | 60 ----------------------
 .../lab-22-4-data-that-survives/service.yaml       |  3 +-
 .../lab-22-4-data-that-survives/statefulset.yaml   | 16 ++++--
 8 files changed, 21 insertions(+), 150 deletions(-)

$ git diff -- challenges/lab-22-4-data-that-survives/service.yaml challenges/lab-22-4-data-that-survives/statefulset.yaml
diff --git a/challenges/lab-22-4-data-that-survives/service.yaml b/challenges/lab-22-4-data-that-survives/service.yaml
index 8f18c5f..4fa30e9 100644
--- a/challenges/lab-22-4-data-that-survives/service.yaml
+++ b/challenges/lab-22-4-data-that-survives/service.yaml
@@ -1,4 +1,4 @@
-# The Service the StatefulSet names. postgres-0.postgres must resolve to the Pod.
+# Reference answer for lab 22.4: a headless Service, so postgres-0.postgres resolves to the Pod.
 apiVersion: v1
 kind: Service
 metadata:
@@ -7,6 +7,7 @@ metadata:
     app: postgres
     kc.lab: "22.4"
 spec:
+  clusterIP: None
   selector:
     app: postgres
   ports:
diff --git a/challenges/lab-22-4-data-that-survives/statefulset.yaml b/challenges/lab-22-4-data-that-survives/statefulset.yaml
index 957e5de..df739a8 100644
--- a/challenges/lab-22-4-data-that-survives/statefulset.yaml
+++ b/challenges/lab-22-4-data-that-survives/statefulset.yaml
@@ -1,4 +1,5 @@
-# Postgres as a StatefulSet: a fixed name, postgres-0. Does its data outlive the Pod?
+# Reference answer for lab 22.4: the data lives on a claim made from a template, mounted where
+# Postgres 18 expects it.
 apiVersion: apps/v1
 kind: StatefulSet
 metadata:
@@ -48,7 +49,12 @@ spec:
               memory: 512Mi
           volumeMounts:
             - name: data
-              mountPath: /var/lib/postgresql/data
-      volumes:
-        - name: data
-          emptyDir: {}
+              mountPath: /var/lib/postgresql
+  volumeClaimTemplates:
+    - metadata:
+        name: data
+      spec:
+        accessModes: ["ReadWriteOnce"]
+        resources:
+          requests:
+            storage: 1Gi

# A StatefulSet's claim templates and a Service's cluster IP cannot change in place
$ kubectl --context kind-kc-c22 delete statefulset postgres
statefulset.apps "postgres" deleted from default namespace

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/statefulset.yaml
statefulset.apps/postgres created

$ kubectl rollout status statefulset/postgres
Waiting for 1 pods to be ready...
Waiting for 1 pods to be ready...
partitioned roll out complete: 1 new pods have been updated...

$ kubectl --context kind-kc-c22 delete service postgres
service "postgres" deleted from default namespace

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/service.yaml
service/postgres created

$ kubectl get pvc
NAME              STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
data-postgres-0   Bound    pvc-c6f2a4eb-86a3-41ae-9460-6cf7a6cb6178   1Gi        RWO            standard       <unset>                 21s

$ kubectl get pv
NAME                                       CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM                     STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
pvc-c6f2a4eb-86a3-41ae-9460-6cf7a6cb6178   1Gi        RWO            Delete           Bound    default/data-postgres-0   standard       <unset>                          7s

# Run the migration twice, the way a pipeline would on two deploys
$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/migration-sql.yaml
configmap/migration-sql created

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/migrate-job.yaml
job.batch/migrate created

$ kubectl wait --for=condition=Complete job/migrate --timeout=180s
job.batch/migrate condition met

$ kubectl --context kind-kc-c22 delete job migrate
job.batch "migrate" deleted from default namespace

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-4-data-that-survives/migrate-job.yaml
job.batch/migrate created

$ kubectl wait --for=condition=Complete job/migrate --timeout=180s
job.batch/migrate condition met

$ node challenges/lab-22-4-data-that-survives/rows.mjs postgres count --table products
context kind-kc-c22: ok
pod postgres-0 (ready)
products: 3 rows

# Add orders, note the Pod's UID, delete the Pod and count again
$ node challenges/lab-22-4-data-that-survives/rows.mjs postgres add 5
context kind-kc-c22: ok
pod postgres-0 (ready)
added 5 rows to orders
orders: 5 rows

$ kubectl get pod postgres-0 -o jsonpath='{.metadata.uid}'
a365a7df-5402-4734-b795-057d24b192e9

$ kubectl --context kind-kc-c22 delete pod postgres-0
pod "postgres-0" deleted from default namespace

$ kubectl get pods -l app=postgres -o wide
NAME         READY   STATUS    RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
postgres-0   1/1     Running   0          3s    10.244.3.5   kc-c22-worker   <none>           <none>

$ kubectl get pod postgres-0 -o jsonpath='{.metadata.uid}'
9764eab9-0041-45a5-9147-8758dd8b868e

$ node challenges/lab-22-4-data-that-survives/rows.mjs postgres count
context kind-kc-c22: ok
pod postgres-0 (ready)
orders: 5 rows


==================================================================
run.mjs: the same again, and the node change
==================================================================

$ node challenges/lab-22-4-data-that-survives/run.mjs
context kind-kc-c22: ok
claim data-postgres-0 Bound to pvc-c6f2a4eb-86a3-41ae-9460-6cf7a6cb6178 on kc-c22-worker; postgres-0 uid 9764eab9-0041-45a5-9147-8758dd8b868e
migration run 1: Complete   products: 3
migration run 2: Complete   products: 3
orders before the delete: 5
postgres-0 replaced (uid 7d8b9236-249e-411d-8620-9b849fdd35c6); orders: 5
volume of data-postgres-0 is on kc-c22-worker
cordoned kc-c22-worker, deleted postgres-0
postgres-0 Pending after 30 s: didn't match PersistentVolume's node affinity
uncordoned kc-c22-worker
orders after the node change: 5
facts written: node toolkit/facts.js l22.4

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE    VERSION
kc-c22-control-plane   Ready    control-plane   113s   v1.37.0
kc-c22-worker          Ready    <none>          103s   v1.37.0
kc-c22-worker2         Ready    <none>          103s   v1.37.0

$ node toolkit/facts.js l22.4
l22.4.claim_name          = "data-postgres-0"
l22.4.claim_phase         = "Bound"
l22.4.migrate_run1_status = "Complete"
l22.4.migrate_run2_status = "Complete"
l22.4.pending_on_cordon   = true
l22.4.pending_reason      = "0/3 nodes are available: 1 node(s) didn't match PersistentVolume's node affinity, 1 node(s) had untolerated taint(s), 1 node(s) were unschedulable. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling."
l22.4.pod_replaced        = true
l22.4.products_count      = 3
l22.4.rows_after_delete   = 5
l22.4.rows_after_node     = 5
l22.4.rows_before         = 5
l22.4.volume_node         = "kc-c22-worker"

$ cat challenges/lab-22-4-data-that-survives/results.md
# Lab 22.4 results

Written by run.mjs on 2026-12-14T12:13:01.961Z: your own run, not the reference run.

```text
context kind-kc-c22: ok
claim data-postgres-0 Bound to pvc-c6f2a4eb-86a3-41ae-9460-6cf7a6cb6178 on kc-c22-worker; postgres-0 uid 9764eab9-0041-45a5-9147-8758dd8b868e
migration run 1: Complete   products: 3
migration run 2: Complete   products: 3
orders before the delete: 5
postgres-0 replaced (uid 7d8b9236-249e-411d-8620-9b849fdd35c6); orders: 5
volume of data-postgres-0 is on kc-c22-worker
cordoned kc-c22-worker, deleted postgres-0
postgres-0 Pending after 30 s: didn't match PersistentVolume's node affinity
uncordoned kc-c22-worker
orders after the node change: 5
facts written: node toolkit/facts.js l22.4
```


==================================================================
Test, commit, facts.json
==================================================================

$ node --test challenges/lab-22-4-data-that-survives/test.mjs
✔ statefulset.yaml: the data lives on a claim template, mounted at /var/lib/postgresql (2.184777ms)
✔ service.yaml: a headless Service for app=postgres on 5432 (0.664375ms)
✔ migration-sql.yaml: the migration is safe to run twice (0.9957ms)
✔ migrate-job.yaml: the Job fails fast and does not retry forever (0.388213ms)
✔ facts: the claim is Bound, and the migration ran twice with 3 products (0.492442ms)
✔ facts: the rows survived a Pod delete (0.182639ms)
✔ facts: the Pod waited for the node of its volume, and the rows survived (0.173946ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 76.898254

$ git add challenges/lab-22-4-data-that-survives facts.json

$ git commit -m "Lab 22.4: data that survives"
[main 05e2bd1] Lab 22.4: data that survives
 10 files changed, 50 insertions(+), 152 deletions(-)
 delete mode 100644 challenges/lab-22-4-data-that-survives/reference/migrate-job.yaml
 delete mode 100644 challenges/lab-22-4-data-that-survives/reference/migration-sql.yaml
 delete mode 100644 challenges/lab-22-4-data-that-survives/reference/service.yaml
 delete mode 100644 challenges/lab-22-4-data-that-survives/reference/statefulset.yaml
 create mode 100644 facts.json
```
