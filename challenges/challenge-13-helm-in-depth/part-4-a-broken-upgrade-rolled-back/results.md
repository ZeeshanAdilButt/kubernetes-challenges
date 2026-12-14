# Challenge 13, part 4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, chart-testing v3.15.0 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `prediction.json` (`false`) and `diagnosis.md`. This part was run on a release that already had failed revisions from the parts before it (in that run the part 2 dependency lock bug had stopped parts 2 and 3), so the revision numbers are higher than a clean run would give (baseline revision 6, bad revision 7). `stuck.mjs` was run by hand, then again by `run.mjs`. The fix for the old pending revision is now in the course (2026-12-14): `stuck.mjs` only counts revisions newer than the one it read at the start.

Key numbers: the upgrade with `managed-db.yaml` failed with exit 1 and the required message and added **0** revisions; the diff showed `/healthz` (exit 1) and a dry run added no revision; the bad release without `--wait` was `deployed` after **3.4 s**, the Pods restarted (max **3** restarts in 90 s, no CrashLoopBackOff seen yet) and the events showed `Unhealthy` with `Liveness probe failed`; the rollback made revision 8 with **2** ready Pods; the same bad release with `--wait --timeout 120s` exited **0** (Helm does not catch a liveness typo; the guess `false` was right); after the kill the newest revision was `pending-upgrade`, the next upgrade failed with `another operation (install/upgrade/rollback) is in progress`, and a rollback recovered (final status `deployed`). The test passes.

```text
Part 4: break an upgrade, read it, roll it back
==================================================================

# Step 1: the history before
$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS  	CHART           	APP VERSION	DESCRIPTION                                                                                                                                          
1       	Mon Dec 14 11:10:29 2026	deployed	daftar-api-0.2.0	1.0.0      	Install complete                                                                                                                                     
2       	Mon Dec 14 11:10:43 2026	failed  	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...

# Step 2: managed-db.yaml: a required message, before anything is stored
$ helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml -f challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/managed-db.yaml
Error: UPGRADE FAILED: execution error at (daftar-api/templates/migrate-job.yaml:27:24): db.host is required when postgres.enabled is false
(exit 1)

# Step 3: no new line in the history
$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS  	CHART           	APP VERSION	DESCRIPTION                                                                                                                                          
1       	Mon Dec 14 11:10:29 2026	deployed	daftar-api-0.2.0	1.0.0      	Install complete                                                                                                                                     
2       	Mon Dec 14 11:10:43 2026	failed  	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...

# Step 4: the diff of release-1.0.1 before the upgrade (exit 1: there is a difference)
$ helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml -f challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/release-1.0.1.yaml --no-hooks | kubectl diff -n daftar --server-side --force-conflicts -f -
diff -u -N /tmp/LIVE-1430525488/apps.v1.Deployment.daftar.daftar-api /tmp/MERGED-2919425239/apps.v1.Deployment.daftar.daftar-api
--- /tmp/LIVE-1430525488/apps.v1.Deployment.daftar.daftar-api	2026-12-14 11:15:51.299635093 +0000
+++ /tmp/MERGED-2919425239/apps.v1.Deployment.daftar.daftar-api	2026-12-14 11:15:51.300635090 +0000
@@ -6,7 +6,7 @@
     meta.helm.sh/release-name: daftar-api
     meta.helm.sh/release-namespace: daftar
   creationTimestamp: "2026-12-14T11:10:29Z"
-  generation: 1
+  generation: 2
   labels:
     app.kubernetes.io/instance: daftar-api
     app.kubernetes.io/managed-by: Helm
@@ -44,7 +44,7 @@
       containers:
       - env:
         - name: VERSION
-          value: 1.0.0
+          value: 1.0.1
         - name: LOG_LEVEL
           value: debug
         - name: WARMUP_MS
@@ -61,7 +61,7 @@
         livenessProbe:
           failureThreshold: 3
           httpGet:
-            path: /health
+            path: /healthz
             port: 8080
             scheme: HTTP
           periodSeconds: 10
diff -u -N /tmp/LIVE-1430525488/apps.v1.StatefulSet.daftar.daftar-api-postgres /tmp/MERGED-2919425239/apps.v1.StatefulSet.daftar.daftar-api-postgres
--- /tmp/LIVE-1430525488/apps.v1.StatefulSet.daftar.daftar-api-postgres	2026-12-14 11:15:51.312635053 +0000
+++ /tmp/MERGED-2919425239/apps.v1.StatefulSet.daftar.daftar-api-postgres	2026-12-14 11:15:51.313635050 +0000
@@ -0,0 +1,105 @@
+apiVersion: apps/v1
+kind: StatefulSet
+metadata:
+  creationTimestamp: "2026-12-14T11:15:51Z"
+  generation: 1
+  labels:
+    app.kubernetes.io/instance: daftar-api
+    app.kubernetes.io/managed-by: Helm
+    app.kubernetes.io/name: postgres
+    helm.sh/chart: postgres-0.1.0
+    kc.challenge: "13"
+  name: daftar-api-postgres
+  namespace: daftar
+  uid: 9392594f-5563-459b-b231-daf2f02f1362
+spec:
+  persistentVolumeClaimRetentionPolicy:
+    whenDeleted: Retain
+    whenScaled: Retain
+  podManagementPolicy: OrderedReady
+  replicas: 1
+  revisionHistoryLimit: 10
+  selector:
+    matchLabels:
+      app.kubernetes.io/instance: daftar-api
+      app.kubernetes.io/name: postgres
+  serviceName: daftar-api-postgres
+  template:
+    metadata:
+      labels:
+        app.kubernetes.io/instance: daftar-api
+        app.kubernetes.io/managed-by: Helm
+        app.kubernetes.io/name: postgres
+        helm.sh/chart: postgres-0.1.0
+        kc.challenge: "13"
+    spec:
+      containers:
+      - env:
+        - name: POSTGRES_USER
+          value: kapra
+        - name: POSTGRES_DB
+          value: kapra
+        - name: POSTGRES_PASSWORD
+          valueFrom:
+            secretKeyRef:
+              key: POSTGRES_PASSWORD
+              name: kapra-db-auth
+        image: postgres:18.6-alpine
+        imagePullPolicy: IfNotPresent
+        name: postgres
+        ports:
+        - containerPort: 5432
+          protocol: TCP
+        readinessProbe:
+          exec:
+            command:
+            - pg_isready
+            - -U
+            - kapra
+            - -d
+            - kapra
+          failureThreshold: 3
+          periodSeconds: 5
+          successThreshold: 1
+          timeoutSeconds: 1
+        resources:
+          limits:
+            cpu: 500m
+            memory: 512Mi
+          requests:
+            cpu: 100m
+            memory: 256Mi
+        terminationMessagePath: /dev/termination-log
+        terminationMessagePolicy: File
+        volumeMounts:
+        - mountPath: /var/lib/postgresql
+          name: data
+      dnsPolicy: ClusterFirst
+      restartPolicy: Always
+      schedulerName: default-scheduler
+      securityContext: {}
+      terminationGracePeriodSeconds: 30
+  updateStrategy:
+    rollingUpdate:
+      maxUnavailable: 1
+      partition: 0
+    type: RollingUpdate
+  volumeClaimTemplates:
+  - apiVersion: v1
+    kind: PersistentVolumeClaim
+    metadata:
+      labels:
+        kc.challenge: "13"
+      name: data
+    spec:
+      accessModes:
+      - ReadWriteOnce
+      resources:
+        requests:
+          storage: 1Gi
+      volumeMode: Filesystem
+    status:
+      phase: Pending
+status:
+  availableReplicas: 0
+  replicas: 0
diff -u -N /tmp/LIVE-1430525488/v1.Service.daftar.daftar-api-postgres /tmp/MERGED-2919425239/v1.Service.daftar.daftar-api-postgres
--- /tmp/LIVE-1430525488/v1.Service.daftar.daftar-api-postgres	2026-12-14 11:15:51.287635130 +0000
+++ /tmp/MERGED-2919425239/v1.Service.daftar.daftar-api-postgres	2026-12-14 11:15:51.287635130 +0000
@@ -0,0 +1,32 @@
+apiVersion: v1
+kind: Service
+metadata:
+  creationTimestamp: "2026-12-14T11:15:51Z"
+  labels:
+    app.kubernetes.io/instance: daftar-api
+    app.kubernetes.io/managed-by: Helm
+    app.kubernetes.io/name: postgres
+    helm.sh/chart: postgres-0.1.0
+    kc.challenge: "13"
+  name: daftar-api-postgres
+  namespace: daftar
+  uid: a04283d7-864c-4c68-ba9f-099b32e0f805
+spec:
+  clusterIP: 10.96.0.0
+  clusterIPs:
+  - 10.96.0.0
+  internalTrafficPolicy: Cluster
+  ipFamilies:
+  - IPv4
+  ipFamilyPolicy: SingleStack
+  ports:
+  - port: 5432
+    protocol: TCP
+    targetPort: 5432
+  selector:
+    app.kubernetes.io/instance: daftar-api
+    app.kubernetes.io/name: postgres
+  sessionAffinity: None
+  type: ClusterIP
+status:
+  loadBalancer: {}
(exit 1)

# Step 5: the guess (the reference value), committed before the upgrade
$ cp challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/reference/prediction.json challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/prediction.json
{ "wait_catches_liveness_typo": false }

$ git add challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/prediction.json && git commit -m "Challenge 13 part 4: my guess"
[main 87fd1b8] Challenge 13 part 4: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# The revision before the bad upgrade: 2

# Step 6: upgrade to 1.0.1 without --wait: deployed at once
$ helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml -f challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/release-1.0.1.yaml
level=WARN msg="upgrade failed" name=daftar-api error="pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progress\ncontext deadline exceeded"
Error: UPGRADE FAILED: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progress
context deadline exceeded
(exit 1)

# The bad revision: 3

# Step 7: the Pods for about 100 s (kubectl get pods -w, stopped by timeout)
$ timeout 100 kubectl get pods -n daftar -w
NAME                          READY   STATUS        RESTARTS   AGE
daftar-api-5fb7b88bd9-4kz5c   1/1     Running       0          10m
daftar-api-5fb7b88bd9-lvkst   1/1     Running       0          10m
daftar-api-migrate-9wg5s      1/1     Terminating   0          5m
daftar-api-test-items         0/1     Error         0          5m7s
daftar-api-test-ready         0/1     Completed     0          10m
daftar-api-migrate-9wg5s      0/1     Error         0          5m1s
daftar-api-migrate-9wg5s      0/1     Error         0          5m1s
daftar-api-migrate-9wg5s      0/1     Error         0          5m1s
(exit 124)

# Steps 8 to 10: what Helm says, and what the cluster says
$ helm status daftar-api -n daftar
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:15:51 2026
NAMESPACE: daftar
STATUS: failed
REVISION: 3
DESCRIPTION: Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progress
context deadline exceeded
RESOURCES:
==> v1/Service
NAME         TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
daftar-api   ClusterIP   10.96.174.51   <none>        80/TCP    12m

==> v1/Deployment
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/2     2            2           12m

==> v1/Pod(related)
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-5fb7b88bd9-4kz5c   1/1     Running   0          12m
daftar-api-5fb7b88bd9-lvkst   1/1     Running   0          12m



$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS  	CHART           	APP VERSION	DESCRIPTION                                                                                                                                          
1       	Mon Dec 14 11:10:29 2026	deployed	daftar-api-0.2.0	1.0.0      	Install complete                                                                                                                                     
2       	Mon Dec 14 11:10:43 2026	failed  	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...
3       	Mon Dec 14 11:15:51 2026	failed  	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...

$ kubectl events -n daftar --types Warning
LAST SEEN   TYPE      REASON             OBJECT                            MESSAGE
12m         Warning   Unhealthy          Pod/daftar-api-5fb7b88bd9-4kz5c   Readiness probe failed: Get "http://10.244.0.5:8080/ready": dial tcp 10.244.0.5:8080: connect: connection refused
12m         Warning   Unhealthy          Pod/daftar-api-5fb7b88bd9-lvkst   Readiness probe failed: Get "http://10.244.0.6:8080/ready": dial tcp 10.244.0.6:8080: connect: connection refused
6m47s       Warning   DeadlineExceeded   Job/daftar-api-migrate            Job was active longer than specified deadline
99s         Warning   DeadlineExceeded   Job/daftar-api-migrate            Job was active longer than specified deadline

# Step 11: one Secret per revision
$ kubectl get secrets -n daftar -l owner=helm,name=daftar-api -L status,version
NAME                               TYPE                 DATA   AGE     STATUS     VERSION
sh.helm.release.v1.daftar-api.v1   helm.sh/release.v1   1      12m     deployed   1
sh.helm.release.v1.daftar-api.v2   helm.sh/release.v1   1      11m     failed     2
sh.helm.release.v1.daftar-api.v3   helm.sh/release.v1   1      6m41s   failed     3

# Step 12: the values of the bad revision
$ helm get values daftar-api -n daftar --revision 3
USER-SUPPLIED VALUES:
env:
  LOG_LEVEL: debug
  VERSION: 1.0.1
probes:
  liveness:
    path: /healthz

# Steps 13 and 14: roll back to the last good revision (2)
$ helm --kube-context kind-kc-c13 rollback daftar-api 2 -n daftar --wait --timeout 180s
Rollback was a success! Happy Helming!

$ kubectl get pods -n daftar
NAME                          READY   STATUS      RESTARTS   AGE
daftar-api-5fb7b88bd9-4kz5c   1/1     Running     0          12m
daftar-api-5fb7b88bd9-lvkst   1/1     Running     0          12m
daftar-api-postgres-0         1/1     Running     0          10s
daftar-api-test-items         0/1     Error       0          6m58s
daftar-api-test-ready         0/1     Completed   0          12m

# Step 15: stuck.mjs (it may need a second try, as the README says)
$ node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/stuck.mjs
context guard: ok (kind-kc-c13)
newest revision before: 4
stopped helm with SIGKILL while revision 5 was pending-upgrade
revision 5 status label now: pending-upgrade

# Step 16: the next upgrade is refused
$ helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml
Error: UPGRADE FAILED: another operation (install/upgrade/rollback) is in progress
(exit 1)

# Steps 17 and 18: the newest revision is pending-upgrade
$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS         	CHART           	APP VERSION	DESCRIPTION                                                                                                                                          
1       	Mon Dec 14 11:10:29 2026	superseded     	daftar-api-0.2.0	1.0.0      	Install complete                                                                                                                                     
2       	Mon Dec 14 11:10:43 2026	failed         	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...
3       	Mon Dec 14 11:15:51 2026	failed         	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...
4       	Mon Dec 14 11:22:32 2026	deployed       	daftar-api-0.2.0	1.0.0      	Rollback to 2                                                                                                                                        
5       	Mon Dec 14 11:22:42 2026	pending-upgrade	daftar-api-0.2.0	1.0.0      	Preparing upgrade                                                                                                                                    

$ kubectl get secrets -n daftar -l owner=helm,name=daftar-api -L status,version
NAME                               TYPE                 DATA   AGE     STATUS            VERSION
sh.helm.release.v1.daftar-api.v1   helm.sh/release.v1   1      12m     superseded        1
sh.helm.release.v1.daftar-api.v2   helm.sh/release.v1   1      12m     failed            2
sh.helm.release.v1.daftar-api.v3   helm.sh/release.v1   1      6m59s   failed            3
sh.helm.release.v1.daftar-api.v4   helm.sh/release.v1   1      18s     deployed          4
sh.helm.release.v1.daftar-api.v5   helm.sh/release.v1   1      7s      pending-upgrade   5

# The last deployed revision: 4

# Step 19: roll back to it (do not delete the Secret)
$ helm --kube-context kind-kc-c13 rollback daftar-api 4 -n daftar --wait --timeout 180s
Rollback was a success! Happy Helming!

$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS         	CHART           	APP VERSION	DESCRIPTION                                                                                                                                          
1       	Mon Dec 14 11:10:29 2026	superseded     	daftar-api-0.2.0	1.0.0      	Install complete                                                                                                                                     
2       	Mon Dec 14 11:10:43 2026	failed         	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...
3       	Mon Dec 14 11:15:51 2026	failed         	daftar-api-0.2.0	1.0.0      	Upgrade "daftar-api" failed: pre-upgrade hooks failed: resource Job/daftar/daftar-api-migrate not ready. status: InProgress, message: Job in progr...
4       	Mon Dec 14 11:22:32 2026	superseded     	daftar-api-0.2.0	1.0.0      	Rollback to 2                                                                                                                                        
5       	Mon Dec 14 11:22:42 2026	pending-upgrade	daftar-api-0.2.0	1.0.0      	Preparing upgrade                                                                                                                                    
6       	Mon Dec 14 11:22:50 2026	deployed       	daftar-api-0.2.0	1.0.0      	Rollback to 4                                                                                                                                        

# Step 20: diagnosis.md (the reference text)
$ cp challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/reference/diagnosis.md challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/diagnosis.md   (the reference fix of this file)

# Step 21: run.mjs repeats the part cleanly and measures it (including --wait on the bad release)
$ node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/run.mjs
context guard: ok (kind-kc-c13)
baseline: revision 6 deployed
case A: upgrade with managed-db.yaml exit 1, required message yes, revisions added 0
look first: diff exit 1, shows /healthz yes, dry run added a revision no
case B: bad release without --wait: deployed, revision 7, in 3.4 s
watched 90 s: max restarts 3, CrashLoopBackOff not seen
events: Unhealthy with Liveness probe failed seen
rollback to 6: revision 8, ready replicas 2
bad upgrade with --wait: exit 0
stuck.mjs: context guard: ok (kind-kc-c13)
stuck.mjs: newest revision before: 10
stuck.mjs: stopped helm with SIGKILL while revision 5 was pending-upgrade
stuck.mjs: revision 5 status label now: pending-upgrade
case C: newest revision pending-upgrade; next upgrade blocked: another operation is in progress
rollback to 10: ok; final upgrade: deployed
history: 4 superseded Rollback to 2
history: 5 pending-upgrade Preparing upgrade
history: 6 superseded Rollback to 4
history: 7 superseded Upgrade complete
history: 8 superseded Rollback to 6
history: 9 superseded Upgrade complete
history: 10 superseded Rollback to 6
history: 11 pending-upgrade Preparing upgrade
history: 12 superseded Rollback to 10
history: 13 deployed Upgrade complete
facts written: c13.p4

# Steps 22 and 23: the facts and the test
$ node toolkit/facts.js c13.p4
c13.p4.bad_revision                          = 7
c13.p4.baseline_revision                     = 6
c13.p4.blocked_error_seen                    = true
c13.p4.crashloop_seen                        = false
c13.p4.diff_exit_code                        = 1
c13.p4.diff_shows_healthz                    = true
c13.p4.dry_run_added_revision                = false
c13.p4.final_status                          = "deployed"
c13.p4.history                               = [{"revision":4,"status":"superseded","description":"Rollback to 2"},{"revision":5,"status":"pending-upgrade","description":"Preparing upgrade"},{"revision":6,"status":"superseded","description":"Rollback to 4"},{"revision":7,"status":"superseded","description":"Upgrade complete"},{"revision":8,"status":"superseded","description":"Rollback to 6"},{"revision":9,"status":"superseded","description":"Upgrade complete"},{"revision":10,"status":"superseded","description":"Rollback to 6"},{"revision":11,"status":"pending-upgrade","description":"Preparing upgrade"},{"revision":12,"status":"superseded","description":"Rollback to 10"},{"revision":13,"status":"deployed","description":"Upgrade complete"}]
c13.p4.liveness_event_seen                   = true
c13.p4.max_restarts                          = 3
c13.p4.nowait_s                              = 3.4
c13.p4.nowait_status                         = "deployed"
c13.p4.pending_left_in_history               = true
c13.p4.prediction_wait_catches_liveness_typo = false
c13.p4.ready_after_rollback                  = 2
c13.p4.recovered_by_rollback                 = true
c13.p4.release_secret_count                  = 10
c13.p4.required_message_seen                 = true
c13.p4.required_upgrade_exit_code            = 1
c13.p4.revisions_added_by_required_failure   = 0
c13.p4.rollback_revision                     = 8
c13.p4.stuck_status                          = "pending-upgrade"
c13.p4.wait_upgrade_exit_code                = 0

$ node --test challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/test.mjs
✔ diagnosis.md is written from your own commands (0.970955ms)
✔ prediction.json holds your guess (0.20321ms)
▶ facts from run.mjs
  ✔ case A: a failed render stores nothing (0.253074ms)
  ✔ looking first: the diff shows the typo, a dry run stores nothing (0.112877ms)
  ✔ case B: deployed, then crashing, then rolled back (0.148059ms)
  ✔ case C: a pending release, recovered by a rollback (0.105446ms)
✔ facts from run.mjs (1.000009ms)
ℹ tests 6
ℹ suites 1
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 85.296522

$ git add challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back facts.json && git commit -m "Challenge 13 part 4: a broken upgrade, read and rolled back"
[main ebacaaf] Challenge 13 part 4: a broken upgrade, read and rolled back
 3 files changed, 110 insertions(+), 7 deletions(-)
```
