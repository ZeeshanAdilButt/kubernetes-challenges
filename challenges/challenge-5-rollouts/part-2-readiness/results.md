# Challenge 5, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. cloud-provider-kind ran with the README's command only: the load balancer was reachable without removing the control-plane node label. The starter run did not stop at the liveness trap: each new Pod restarted once, so the watch (it stops after more than 2 restarts) did not fire, and the run finished with 18 restarts and a median of 183 failed requests. The README and the chapter now say this can happen (2026-12-14). Then the reference file was laid over it.

Key numbers (3 trials): failed requests **41, 55 and 76** (median **55**, part 1 had 71), all resets; 0 restarts; rollout 20.8 s. The front gap is closed but the back one is not. The test passes (7 of 7).

```text
==================================================================
Part 2: readiness, and a trap
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-5-rollouts/part-2-readiness/test.mjs
▶ files
  ✖ a readiness probe on /ready, port 8080 (2.570897ms)
  ✖ no liveness probe on /ready (0.584053ms)
  ✖ the rollout limits are written: surge 1 or more, unavailable 0 (0.468148ms)
✖ files (4.443547ms)
▶ facts
  ✖ three trials were recorded (0.257089ms)
  ✖ no container restarted (0.156306ms)
  ✖ the rollout happened under load (0.119861ms)
  ✖ no more failures than part 1 (0.852659ms)
✖ facts (1.796486ms)
ℹ tests 7
ℹ suites 2
ℹ pass 0
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 56.252017

✖ failing tests:

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:14:3
✖ a readiness probe on /ready, port 8080 (2.570897ms)
  AssertionError [ERR_ASSERTION]: no readinessProbe with httpGet on path /ready, port 8080: the cluster cannot tell when a new Pod is ready
      at assertReadiness (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:32:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:15:5)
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
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:18:3
✖ no liveness probe on /ready (0.584053ms)
  AssertionError [ERR_ASSERTION]: the livenessProbe checks /ready, which says 503 during the warm-up, so the kubelet restarts each new container: point it at /health or remove it
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:20:12)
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
    actual: '/ready',
    expected: '/ready',
    operator: 'notStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:23:3
✖ the rollout limits are written: surge 1 or more, unavailable 0 (0.468148ms)
  AssertionError [ERR_ASSERTION]: write the rollout limits under spec.strategy.rollingUpdate: maxSurge: 1 and maxUnavailable: 0
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:26:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:38:3
✖ three trials were recorded (0.257089ms)
  AssertionError [ERR_ASSERTION]: c5.p2.failed_requests_trials is missing: run node challenges/challenge-5-rollouts/part-2-readiness/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:39:15)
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

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:43:3
✖ no container restarted (0.156306ms)
  AssertionError [ERR_ASSERTION]: c5.p2.restarts_count is missing: run node challenges/challenge-5-rollouts/part-2-readiness/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:44:18)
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

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:47:3
✖ the rollout happened under load (0.119861ms)
  AssertionError [ERR_ASSERTION]: c5.p2.versions_seen_count is missing: run node challenges/challenge-5-rollouts/part-2-readiness/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:48:15)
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

test at challenges/challenge-5-rollouts/part-2-readiness/test.mjs:51:3
✖ no more failures than part 1 (0.852659ms)
  AssertionError [ERR_ASSERTION]: c5.p2.failed_requests is missing: run node challenges/challenge-5-rollouts/part-2-readiness/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-2-readiness/test.mjs:53:16)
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

# Step 2: run.mjs on the starter stops at the liveness trap
$ node challenges/challenge-5-rollouts/part-2-readiness/run.mjs
context guard: ok (kind-kc-c5)
applied service.yaml and deployment.yaml from part-2-readiness
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 472   failed 183   (refused 0, reset 183, timeout 0, 5xx 0)
versions: 1.0.0 129, 1.0.1 14
rollout took 1.7 s
trial 2: requests 465   failed 201   (refused 0, reset 201, timeout 0, 5xx 0)
versions: 1.0.1 123, 1.0.2 7
rollout took 1.5 s
trial 3: requests 471   failed 165   (refused 0, reset 165, timeout 0, 5xx 0)
versions: 1.0.2 139, 1.0.3 18
rollout took 1.6 s
restarts during the run: 18
median of 3 trials: failed 183, rollout 1.6 s
facts written: c5.p2

# Step 3: the RESTARTS column
$ kubectl get pods
NAME                          READY   STATUS    RESTARTS      AGE
daftar-api-5d8449769f-kb769   1/1     Running   1 (23s ago)   54s
daftar-api-5d8449769f-kndbk   1/1     Running   1 (24s ago)   55s
daftar-api-5d8449769f-tngps   1/1     Running   1 (23s ago)   55s

# Step 4: the three changes (the reference fix)
$ cp -R challenges/challenge-5-rollouts/part-2-readiness/reference/. challenges/challenge-5-rollouts/part-2-readiness/ && rm -rf challenges/challenge-5-rollouts/part-2-readiness/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-5-rollouts/part-2-readiness/deployment.yaml
diff --git a/challenges/challenge-5-rollouts/part-2-readiness/deployment.yaml b/challenges/challenge-5-rollouts/part-2-readiness/deployment.yaml
index 8f66327..925b196 100644
--- a/challenges/challenge-5-rollouts/part-2-readiness/deployment.yaml
+++ b/challenges/challenge-5-rollouts/part-2-readiness/deployment.yaml
@@ -7,6 +7,11 @@ metadata:
     kc.challenge: "5"
 spec:
   replicas: 3
+  strategy:
+    type: RollingUpdate
+    rollingUpdate:
+      maxSurge: 1
+      maxUnavailable: 0
   selector:
     matchLabels:
       app: daftar-api
@@ -28,10 +33,12 @@ spec:
               value: "1.0.0"
             - name: WARMUP_MS
               value: "2000"
-          # A teammate's change from last week.
-          livenessProbe:
+          readinessProbe:
             httpGet:
               path: /ready
               port: 8080
-            periodSeconds: 1
-            failureThreshold: 1
+            periodSeconds: 2
+          livenessProbe:
+            httpGet:
+              path: /health
+              port: 8080

# Step 5: run.mjs again
$ node challenges/challenge-5-rollouts/part-2-readiness/run.mjs
context guard: ok (kind-kc-c5)
applied service.yaml and deployment.yaml from part-2-readiness
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 1073   failed 41   (refused 0, reset 41, timeout 0, 5xx 0)
versions: 1.0.0 382, 1.0.1 134
rollout took 20.9 s
trial 2: requests 1184   failed 55   (refused 0, reset 55, timeout 0, 5xx 0)
versions: 1.0.1 394, 1.0.2 168
rollout took 20.8 s
trial 3: requests 1074   failed 76   (refused 0, reset 76, timeout 0, 5xx 0)
versions: 1.0.2 369, 1.0.3 125
rollout took 20.8 s
restarts during the run: 0
median of 3 trials: failed 55, rollout 20.8 s
facts written: c5.p2

# Step 6: the facts
$ node toolkit/facts.js c5.p2
c5.p2.failed_requests        = 55
c5.p2.failed_requests_trials = [41,55,76]
c5.p2.http5xx_requests       = 0
c5.p2.refused_requests       = 0
c5.p2.reset_requests         = 55
c5.p2.restarts_count         = 0
c5.p2.rollout_s              = 20.8
c5.p2.timeout_requests       = 0
c5.p2.total_requests         = 1074
c5.p2.versions_seen_count    = 2

# Step 7: the test passes
$ node --test challenges/challenge-5-rollouts/part-2-readiness/test.mjs
▶ files
  ✔ a readiness probe on /ready, port 8080 (2.071963ms)
  ✔ no liveness probe on /ready (0.498829ms)
  ✔ the rollout limits are written: surge 1 or more, unavailable 0 (0.584974ms)
✔ files (3.928746ms)
▶ facts
  ✔ three trials were recorded (0.156747ms)
  ✔ no container restarted (0.74692ms)
  ✔ the rollout happened under load (0.088474ms)
  ✔ no more failures than part 1 (0.195496ms)
✔ facts (1.577546ms)
ℹ tests 7
ℹ suites 2
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 58.716936

$ git add -A challenges/challenge-5-rollouts/part-2-readiness && git commit -m "Challenge 5 part 2: readiness probe, liveness on /health, no unavailable Pods"
[main 57afbd2] Challenge 5 part 2: readiness probe, liveness on /health, no unavailable Pods
 3 files changed, 32 insertions(+), 50 deletions(-)
 delete mode 100644 challenges/challenge-5-rollouts/part-2-readiness/reference/deployment.yaml
```
