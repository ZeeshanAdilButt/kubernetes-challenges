# Challenge 7, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid each part's reference/ folder over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose). The statefulset fix was laid over before the first apply and the SQL fix only at step 16, so the second run failed first.

Key numbers: the starter SQL ran `Complete` then `Failed` with `BackoffLimitExceeded` and 3 failed Pods; the fixed SQL ran twice and left 3 rows; `postgres-0` came back with the same name and the claim stayed `Bound` at zero replicas; the data is **63 MB** in one folder on `kc-c7-control-plane`, reclaim `Delete`, `/var` is a Docker `volume`. The test passes (8 of 8).

```text
==================================================================
Part 2: a StatefulSet and a migration Job
==================================================================

# Before you start: remove part 1's database (guess: will the volume and its folder still be there?)
$ kubectl --context kind-kc-c7 delete -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/no-claim.yaml --ignore-not-found

$ kubectl --context kind-kc-c7 delete -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml
deployment.apps "postgres" deleted from default namespace

$ kubectl --context kind-kc-c7 delete -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml
persistentvolumeclaim "postgres-data" deleted from default namespace

$ kubectl get pv
No resources found

$ docker exec kc-c7-control-plane ls /var/local-path-provisioner

# Step 1: the test fails on purpose
$ node --test challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs
▶ files
  ✖ statefulset.yaml: postgres-0 gets a claim of its own (5.947615ms)
  ✔ service.yaml: still headless (0.515119ms)
  ✖ migration-sql.yaml: safe to run twice (1.189506ms)
  ✔ migrate-job.yaml: unchanged (1.039135ms)
✖ files (13.506381ms)
▶ facts
  ✖ the control's second run failed (1.21897ms)
  ✖ your migration runs twice and adds nothing the second time (0.228105ms)
  ✖ the rows stay with postgres-0 (0.2687ms)
  ✖ you found the node and the size (0.259053ms)
✖ facts (2.398316ms)
ℹ tests 8
ℹ suites 2
ℹ pass 2
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 99.758065

✖ failing tests:

test at challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:18:3
✖ statefulset.yaml: postgres-0 gets a claim of its own (5.947615ms)
  AssertionError [ERR_ASSERTION]: data is an emptyDir, which is deleted with the Pod
  no volumeClaimTemplates: the StatefulSet gives postgres-0 no claim of its own
  + actual - expected
  
  + [
  +   'data is an emptyDir, which is deleted with the Pod',
  +   'no volumeClaimTemplates: the StatefulSet gives postgres-0 no claim of its own'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:39:12)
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
    actual: [ 'data is an emptyDir, which is deleted with the Pod', 'no volumeClaimTemplates: the StatefulSet gives postgres-0 no claim of its own' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:47:3
✖ migration-sql.yaml: safe to run twice (1.189506ms)
  AssertionError [ERR_ASSERTION]: CREATE TABLE without IF NOT EXISTS fails on the second run
  INSERT without ON CONFLICT adds duplicates or fails on the second run
  + actual - expected
  
  + [
  +   'CREATE TABLE without IF NOT EXISTS fails on the second run',
  +   'INSERT without ON CONFLICT adds duplicates or fails on the second run'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:56:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'CREATE TABLE without IF NOT EXISTS fails on the second run', 'INSERT without ON CONFLICT adds duplicates or fails on the second run' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:75:3
✖ the control's second run failed (1.21897ms)
  AssertionError [ERR_ASSERTION]: c7.p2.control_run2_status is missing: run node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:71:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:76:18)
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

test at challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:79:3
✖ your migration runs twice and adds nothing the second time (0.228105ms)
  AssertionError [ERR_ASSERTION]: c7.p2.yours_run2_status is missing: run node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:71:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:80:18)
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

test at challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:86:3
✖ the rows stay with postgres-0 (0.2687ms)
  AssertionError [ERR_ASSERTION]: c7.p2.yours_rows_after_run2 is missing: run node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:71:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:87:16)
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

test at challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:94:3
✖ you found the node and the size (0.259053ms)
  AssertionError [ERR_ASSERTION]: c7.p2.volume_node is missing: run node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:71:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs:95:25)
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

# Step 2: a claim of its own for every Pod (the reference fix of statefulset.yaml), before the first apply
$ cp challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/reference/statefulset.yaml challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml
diff --git a/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml b/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml
index c04b5ce..3b108bf 100644
--- a/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml
+++ b/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml
@@ -49,6 +49,11 @@ spec:
           volumeMounts:
             - name: data
               mountPath: /var/lib/postgresql
-      volumes:
-        - name: data
-          emptyDir: {}
+  volumeClaimTemplates:
+    - metadata:
+        name: data
+      spec:
+        accessModes: ["ReadWriteOnce"]
+        resources:
+          requests:
+            storage: 1Gi

# Steps 3 to 6: Secret, Service, StatefulSet
$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/secret.yaml -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/service.yaml -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml
secret/postgres-auth configured
service/postgres created
statefulset.apps/postgres created

$ kubectl rollout status statefulset/postgres --timeout=300s
Waiting for 1 pods to be ready...
partitioned roll out complete: 1 new pods have been updated...

$ kubectl get pods -l app=postgres
NAME         READY   STATUS    RESTARTS   AGE
postgres-0   1/1     Running   0          11s

$ kubectl get pvc
NAME              STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
data-postgres-0   Bound    pvc-e4073439-982a-4774-9834-b392ee15d63b   1Gi        RWO            standard       <unset>                 11s

# Steps 7 to 10: the starter migration runs once
$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml
configmap/migration-sql created

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml
job.batch/migrate created

$ kubectl wait --for=condition=Complete job/migrate --timeout=180s
job.batch/migrate condition met

$ node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products
context kind-kc-c7: ok
pod postgres-0 (ready)
products: 3 rows

# Steps 11 to 15: the second run fails (guess: how many Pods before it gives up?)
$ kubectl --context kind-kc-c7 delete job migrate
job.batch "migrate" deleted from default namespace

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml
job.batch/migrate created

$ kubectl wait --for=condition=Failed job/migrate --timeout=180s
job.batch/migrate condition met

$ kubectl describe job migrate
Name:                        migrate
Namespace:                   default
Selector:                    batch.kubernetes.io/controller-uid=98145341-8658-40ae-8248-4fb4d22bb684
Labels:                      kc.challenge=7
Annotations:                 <none>
Parallelism:                 1
Completions:                 1
Completion Mode:             NonIndexed
Suspend:                     false
Backoff Limit:               2
TTL Seconds After Finished:  600
Start Time:                  Mon, 14 Dec 2026 11:18:22 +0000
Active Deadline Seconds:     120s
Pods Statuses:               0 Active (0 Ready) / 0 Succeeded / 3 Failed
Pod Template:
  Labels:  app=migrate
           batch.kubernetes.io/controller-uid=98145341-8658-40ae-8248-4fb4d22bb684
           batch.kubernetes.io/job-name=migrate
           controller-uid=98145341-8658-40ae-8248-4fb4d22bb684
           job-name=migrate
           kc.challenge=7
  Containers:
   psql:
    Image:      postgres:18.6-alpine
    Port:       <none>
    Host Port:  <none>
    Command:
      sh
      -c
      until pg_isready -h postgres-0.postgres -U kapra -d kapra; do sleep 2; done; psql -v ON_ERROR_STOP=1 -h postgres-0.postgres -U kapra -d kapra -f /migrations/001-create-products.sql
    Limits:
      cpu:     250m
      memory:  128Mi
    Requests:
      cpu:     50m
      memory:  64Mi
    Environment:
      PGPASSWORD:  <set to the key 'POSTGRES_PASSWORD' in secret 'postgres-auth'>  Optional: false
    Mounts:
      /migrations from migrations (ro)
  Volumes:
   migrations:
    Type:          ConfigMap (a volume populated by a ConfigMap)
    Name:          migration-sql
    Optional:      false
  Node-Selectors:  <none>
  Tolerations:     <none>
Events:
  Type     Reason                Age   From            Message
  ----     ------                ----  ----            -------
  Normal   SuccessfulCreate      33s   job-controller  Created pod: migrate-m5st4
  Normal   SuccessfulCreate      23s   job-controller  Created pod: migrate-sjcq9
  Normal   SuccessfulCreate      3s    job-controller  Created pod: migrate-df9s4
  Warning  BackoffLimitExceeded  0s    job-controller  Job has reached the specified backoff limit

$ kubectl logs job/migrate
Found 3 pods, using pod/migrate-m5st4
postgres-0.postgres:5432 - accepting connections
psql:/migrations/001-create-products.sql:5: ERROR:  relation "products" already exists

# Steps 16 and 17: SQL that is safe to run twice (the reference fix of migration-sql.yaml), apply
$ cp challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/reference/migration-sql.yaml challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml
diff --git a/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml b/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml
index 3b281fb..cb9e2b2 100644
--- a/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml
+++ b/challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml
@@ -7,7 +7,7 @@ metadata:
     kc.challenge: "7"
 data:
   001-create-products.sql: |
-    CREATE TABLE products (
+    CREATE TABLE IF NOT EXISTS products (
       sku   text PRIMARY KEY,
       name  text NOT NULL,
       price integer NOT NULL
@@ -15,4 +15,5 @@ data:
     INSERT INTO products (sku, name, price) VALUES
       ('KRT-BLU-M', 'Blue kurta, medium', 3200),
       ('SCF-RED',   'Red scarf',           900),
-      ('DUP-GRN',   'Green dupatta',      1500);
+      ('DUP-GRN',   'Green dupatta',      1500)
+    ON CONFLICT (sku) DO NOTHING;

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml
configmap/migration-sql configured

# Steps 18 to 20: the first run with the fixed SQL
$ kubectl --context kind-kc-c7 delete job migrate
job.batch "migrate" deleted from default namespace

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml
job.batch/migrate created

$ kubectl wait --for=condition=Complete job/migrate --timeout=180s
job.batch/migrate condition met

# Steps 21 to 23: the second run changes nothing
$ kubectl --context kind-kc-c7 delete job migrate
job.batch "migrate" deleted from default namespace

$ kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml
job.batch/migrate created

$ kubectl wait --for=condition=Complete job/migrate --timeout=180s
job.batch/migrate condition met

# Step 24
$ node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products
context kind-kc-c7: ok
pod postgres-0 (ready)
products: 3 rows

# Steps 25 to 27: delete postgres-0, same name, same rows
$ kubectl --context kind-kc-c7 delete pod postgres-0
pod "postgres-0" deleted from default namespace

$ kubectl get pods -l app=postgres
NAME         READY   STATUS    RESTARTS   AGE
postgres-0   1/1     Running   0          3s

$ node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products
context kind-kc-c7: ok
pod postgres-0 (ready)
products: 3 rows

# Steps 28 to 33: scale to zero, the claim stays, scale back
$ kubectl --context kind-kc-c7 scale statefulset postgres --replicas=0
statefulset.apps/postgres scaled

$ kubectl get pods -l app=postgres
No resources found in default namespace.

$ kubectl get pvc
NAME              STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
data-postgres-0   Bound    pvc-e4073439-982a-4774-9834-b392ee15d63b   1Gi        RWO            standard       <unset>                 62s

$ kubectl --context kind-kc-c7 scale statefulset postgres --replicas=1
statefulset.apps/postgres scaled

$ kubectl rollout status statefulset/postgres --timeout=300s
Waiting for 1 pods to be ready...
partitioned roll out complete: 1 new pods have been updated...

$ node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products
context kind-kc-c7: ok
pod postgres-0 (ready)
products: 3 rows

# Steps 34 to 39: where the data lives
$ kubectl get pv
NAME                                       CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM                     STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
pvc-e4073439-982a-4774-9834-b392ee15d63b   1Gi        RWO            Delete           Bound    default/data-postgres-0   standard       <unset>                          59s

$ kubectl get pv -o jsonpath='{.items[0].spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].values[0]}'
kc-c7-control-plane

$ kubectl get pv -o jsonpath='{.items[0].spec.hostPath.path}'
/var/local-path-provisioner/pvc-e4073439-982a-4774-9834-b392ee15d63b_default_data-postgres-0

$ docker exec kc-c7-control-plane ls /var/local-path-provisioner
pvc-e4073439-982a-4774-9834-b392ee15d63b_default_data-postgres-0

$ docker exec kc-c7-control-plane du -sh /var/local-path-provisioner
47M	/var/local-path-provisioner

$ docker inspect kc-c7-control-plane --format '{{range .Mounts}}{{.Destination}} {{.Type}}{{println}}{{end}}'
/lib/modules bind
/var volume


# Steps 40 to 42: run.mjs --record, the facts, the test
$ node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record
context kind-kc-c7: ok
statefulset postgres: pod postgres-0, claim data-postgres-0 Bound
job migrate-control-1 (migration-sql-control): Complete, failed Pods 0, 4 s
job migrate-control-2 (migration-sql-control): Failed (BackoffLimitExceeded), failed Pods 3, 35 s
job migrate-check-1 (migration-sql): Complete, failed Pods 0, 4 s
after migrate-check-1: products: 3 rows
job migrate-check-2 (migration-sql): Complete, failed Pods 0, 4 s
after migrate-check-2: products: 3 rows
after delete pod postgres-0: new Pod postgres-0 (uid changed: true), products: 3 rows
at 0 replicas: no Pod, claim data-postgres-0 Bound
back at 1 replica: postgres-0, products: 3 rows
volume pvc-e4073439-982a-4774-9834-b392ee15d63b: node kc-c7-control-plane, path /var/local-path-provisioner/pvc-e4073439-982a-4774-9834-b392ee15d63b_default_data-postgres-0, 63 MB, reclaim Delete
node kc-c7-control-plane: /var is a volume mount
facts written: c7.p2
results.md written

$ node toolkit/facts.js c7.p2
c7.p2.claim_kept_at_zero       = true
c7.p2.claim_name               = "data-postgres-0"
c7.p2.control_run1_status      = "Complete"
c7.p2.control_run2_failed_pods = 3
c7.p2.control_run2_reason      = "BackoffLimitExceeded"
c7.p2.control_run2_status      = "Failed"
c7.p2.node_var_mount_type      = "volume"
c7.p2.pod_name                 = "postgres-0"
c7.p2.reclaim_policy           = "Delete"
c7.p2.rows_after_pod_delete    = 3
c7.p2.rows_after_scale_back    = 3
c7.p2.same_name_after_delete   = true
c7.p2.volume_dir_mb            = 63
c7.p2.volume_node              = "kc-c7-control-plane"
c7.p2.volume_path              = "/var/local-path-provisioner/pvc-e4073439-982a-4774-9834-b392ee15d63b_default_data-postgres-0"
c7.p2.yours_rows_after_run1    = 3
c7.p2.yours_rows_after_run2    = 3
c7.p2.yours_run1_status        = "Complete"
c7.p2.yours_run2_status        = "Complete"

$ node --test challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs
▶ files
  ✔ statefulset.yaml: postgres-0 gets a claim of its own (6.986526ms)
  ✔ service.yaml: still headless (0.683601ms)
  ✔ migration-sql.yaml: safe to run twice (1.142548ms)
  ✔ migrate-job.yaml: unchanged (1.002608ms)
✔ files (12.218017ms)
▶ facts
  ✔ the control's second run failed (0.619183ms)
  ✔ your migration runs twice and adds nothing the second time (0.169285ms)
  ✔ the rows stay with postgres-0 (0.292204ms)
  ✔ you found the node and the size (0.211153ms)
✔ facts (2.777303ms)
ℹ tests 8
ℹ suites 2
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 95.62876
```
