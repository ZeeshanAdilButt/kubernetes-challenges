# Challenge 15, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The starter Job was applied first and watched for a minute (the README says about a minute), then deleted, and the reference `export-job.yaml` (the shipper moved to `initContainers` with `restartPolicy: Always`) was applied.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: the control Job (shipper as a regular container) had not completed after 60 s and its Pod was still Running; yours completed in **44 s** (the export itself sleeps for 10 s, the rest is the image start and the Pod ending), the init container `log-shipper` has `restartPolicy: Always`, and the shipper saw `export line 5`. The test passes (6 of 6).

```text
Part 2: a sidecar that lets a job finish
============================================================


# Step 1: the test fails on the starter
$ node --test challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs
✖ files: export is the only regular container (3.755546ms)
✖ files: log-shipper is a native sidecar (0.966135ms)
✔ files: the Pod restartPolicy stays Never (0.777259ms)
✔ files: every container sets requests and limits (2.203641ms)
✖ facts: the control (shipper as a regular container) never completed (0.5313ms)
✖ facts: your Job completed and the shipper saw the last line (0.313687ms)
ℹ tests 6
ℹ suites 0
ℹ pass 2
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 85.153866

✖ failing tests:

test at challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:33:1
✖ files: export is the only regular container (3.755546ms)
  AssertionError [ERR_ASSERTION]: log-shipper is a regular container, so the Pod never ends and the Job never completes; move it to initContainers with restartPolicy: Always
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:35:10)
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

test at challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:39:1
✖ files: log-shipper is a native sidecar (0.966135ms)
  AssertionError [ERR_ASSERTION]: log-shipper is a regular container, so the Pod never ends and the Job never completes; move it to initContainers with restartPolicy: Always
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:41:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:67:1
✖ facts: the control (shipper as a regular container) never completed (0.5313ms)
  AssertionError [ERR_ASSERTION]: c15.p2.control_complete is missing: run node challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:63:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:68:16)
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

test at challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:71:1
✖ facts: your Job completed and the shipper saw the last line (0.313687ms)
  AssertionError [ERR_ASSERTION]: c15.p2.yours_complete is missing: run node challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:63:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs:72:16)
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

# Steps 2 to 5: apply the starter, watch it for a minute, read the Pod
$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml
job.batch/daily-export created

$ kubectl get jobs
NAME           STATUS    COMPLETIONS   DURATION   AGE
daily-export   Running   0/1           60s        60s

$ kubectl get pods -l job-name=daily-export
NAME                 READY   STATUS     RESTARTS   AGE
daily-export-nwrnj   1/2     NotReady   0          60s

$ kubectl describe pod -l job-name=daily-export | grep -E "^Name:|State:|Reason:|Exit Code:|Ready:" | head -n 20
Name:             daily-export-nwrnj
    State:          Terminated
      Reason:       Completed
      Exit Code:    0
    Ready:          False
    State:          Running
    Ready:          True

# Steps 6 to 8: delete the Job, move the shipper to initContainers with restartPolicy Always (the reference fix), apply
$ kubectl --context kind-kc-c15 delete job daily-export
job.batch "daily-export" deleted from default namespace

$ cp -R challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/reference/. challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/ && rm -rf challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml
diff --git a/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml b/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml
index 3f096f5..bbc7024 100644
--- a/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml
+++ b/challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml
@@ -1,5 +1,4 @@
-# The daily export: export writes five lines and ends, log-shipper follows the file.
-# Fix it so the Job completes when the export does.
+# Reference: log-shipper moved, unchanged, to initContainers with restartPolicy: Always (a native sidecar).
 apiVersion: batch/v1
 kind: Job
 metadata:
@@ -13,22 +12,24 @@ spec:
       volumes:
         - name: logs
           emptyDir: {}
-      containers:
-        - name: export
+      initContainers:
+        - name: log-shipper
           image: daftar-api:1.0.0
           imagePullPolicy: IfNotPresent
-          command: ["sh", "-c", "for i in 1 2 3 4 5; do echo export line $i >> /logs/export.log; sleep 2; done"]
+          restartPolicy: Always
+          command: ["sh", "-c", "touch /logs/export.log; exec tail -F /logs/export.log"]
           resources:
-            requests: { cpu: 50m, memory: 32Mi }
-            limits: { cpu: 200m, memory: 64Mi }
+            requests: { cpu: 20m, memory: 32Mi }
+            limits: { cpu: 50m, memory: 64Mi }
           volumeMounts:
             - { name: logs, mountPath: /logs }
-        - name: log-shipper
+      containers:
+        - name: export
           image: daftar-api:1.0.0
           imagePullPolicy: IfNotPresent
-          command: ["sh", "-c", "touch /logs/export.log; exec tail -F /logs/export.log"]
+          command: ["sh", "-c", "for i in 1 2 3 4 5; do echo export line $i >> /logs/export.log; sleep 2; done"]
           resources:
-            requests: { cpu: 20m, memory: 32Mi }
-            limits: { cpu: 50m, memory: 64Mi }
+            requests: { cpu: 50m, memory: 32Mi }
+            limits: { cpu: 200m, memory: 64Mi }
           volumeMounts:
             - { name: logs, mountPath: /logs }

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml
job.batch/daily-export created

# Steps 9 to 12
$ kubectl wait --for=condition=complete job/daily-export --timeout=120s
job.batch/daily-export condition met

$ kubectl get jobs
NAME           STATUS     COMPLETIONS   DURATION   AGE
daily-export   Complete   1/1           44s        44s

$ kubectl get pods -l job-name=daily-export
NAME                 READY   STATUS      RESTARTS   AGE
daily-export-k9tk7   0/2     Completed   0          44s

$ kubectl logs job/daily-export -c log-shipper
export line 1
export line 2
export line 3
export line 4
export line 5

# Steps 13 to 15: run.mjs --record, the facts, the test
$ node challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/run.mjs --record
context guard: ok (kind-kc-c15)
control daily-export-control applied, waiting 60 s ...
control daily-export-control after 60 s: complete false, Pod Running
your daily-export: complete true in 44 s, log-shipper restartPolicy Always, shipper saw "export line 5": true
facts written: node toolkit/facts.js c15.p2
results.md written

$ node toolkit/facts.js c15.p2
c15.p2.control_complete             = false
c15.p2.control_pod_phase            = "Running"
c15.p2.yours_complete               = true
c15.p2.yours_duration_s             = 44
c15.p2.yours_shipper_saw_last_line  = true
c15.p2.yours_sidecar_restart_policy = "Always"

$ node --test challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs
✔ files: export is the only regular container (7.827959ms)
✔ files: log-shipper is a native sidecar (1.622749ms)
✔ files: the Pod restartPolicy stays Never (4.038955ms)
✔ files: every container sets requests and limits (2.632384ms)
✔ facts: the control (shipper as a regular container) never completed (0.467006ms)
✔ facts: your Job completed and the shipper saw the last line (0.218886ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 93.01838

$ git add challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/results.md facts.json && git commit -m "Challenge 15 part 2: a sidecar that lets a job finish"
[main 0637e4e] Challenge 15 part 2: a sidecar that lets a job finish
 3 files changed, 26 insertions(+), 13 deletions(-)
```
