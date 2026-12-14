# Challenge 5, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: the reference file (preStop sleep 5 s, grace period 15 s) gave failed requests **5, 3 and 5** (median 5) on this runner and the test failed. As the README says, the script raised both together: sleep **8 s**, grace period **20 s** gave **0, 0 and 0**. This fix is now in the course (2026-12-14): the reference is sleep 8 s and grace period 20 s, and the README and chapter 6.7 say that 5 s and 15 s are a starting point that a shared machine may need to raise. One run on one machine: check the reference again on a laptop. See challenge-bugs-batch1.md, bug 2.

Key numbers: with 8 s and 20 s, 0 failed requests in 3 trials (about 1430 requests each), 0 restarts, old Pods took **9 s** from Terminating to gone, rollout 21 s. The test passes (4 of 4). The record below holds both runs.

```text
==================================================================
Part 3: preStop and the grace period
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs
▶ files
  ✖ a preStop sleep of 3 s or more and a grace period longer than it (2.262862ms)
  ✔ the readiness probe of part 2 is still there (0.465534ms)
✖ files (3.430809ms)
▶ facts
  ✖ zero failed requests (0.1584ms)
  ✖ no container restarted (0.128825ms)
✖ facts (0.444602ms)
ℹ tests 4
ℹ suites 2
ℹ pass 1
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 53.468354

✖ failing tests:

test at challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:14:3
✖ a preStop sleep of 3 s or more and a grace period longer than it (2.262862ms)
  AssertionError [ERR_ASSERTION]: no lifecycle.preStop on the container: add preStop sleep seconds: 5, so the old Pod waits before SIGTERM
      at assertPreStopAndGrace (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:54:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:16:5)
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

test at challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:27:3
✖ zero failed requests (0.1584ms)
  AssertionError [ERR_ASSERTION]: c5.p3.failed_requests is missing: run node challenges/challenge-5-rollouts/part-3-prestop-and-grace/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:28:15)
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

test at challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:32:3
✖ no container restarted (0.128825ms)
  AssertionError [ERR_ASSERTION]: c5.p3.restarts_count is missing: run node challenges/challenge-5-rollouts/part-3-prestop-and-grace/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:33:18)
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
(exit 1)

# Step 2: the lifecycle and the grace period (the reference fix: sleep 5, grace 15)
$ cp -R challenges/challenge-5-rollouts/part-3-prestop-and-grace/reference/. challenges/challenge-5-rollouts/part-3-prestop-and-grace/ && rm -rf challenges/challenge-5-rollouts/part-3-prestop-and-grace/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
diff --git a/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml b/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
index 925b196..4082e6a 100644
--- a/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
+++ b/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
@@ -21,6 +21,7 @@ spec:
         app: daftar-api
         kc.challenge: "5"
     spec:
+      terminationGracePeriodSeconds: 15
       containers:
         - name: daftar-api
           image: daftar-api:1.0.0
@@ -42,3 +43,7 @@ spec:
             httpGet:
               path: /health
               port: 8080
+          lifecycle:
+            preStop:
+              sleep:
+                seconds: 5

# Step 3: run.mjs
$ node challenges/challenge-5-rollouts/part-3-prestop-and-grace/run.mjs
context guard: ok (kind-kc-c5)
applied service.yaml and deployment.yaml from part-3-prestop-and-grace
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 1398   failed 5   (refused 0, reset 5, timeout 0, 5xx 0)
versions: 1.0.0 455, 1.0.1 242
rollout took 21 s
trial 2: requests 1437   failed 3   (refused 0, reset 3, timeout 0, 5xx 0)
versions: 1.0.1 459, 1.0.2 258
rollout took 21.3 s
trial 3: requests 1416   failed 5   (refused 0, reset 5, timeout 0, 5xx 0)
versions: 1.0.2 462, 1.0.3 244
rollout took 21.3 s
restarts during the run: 0
old Pods, Terminating to gone: 6 s each (median of 9 Pods)
median of 3 trials: failed 5, rollout 21.3 s
facts written: c5.p3

# Step 4: the facts
$ node toolkit/facts.js c5.p3
c5.p3.failed_requests        = 5
c5.p3.failed_requests_trials = [5,3,5]
c5.p3.http5xx_requests       = 0
c5.p3.old_pod_stop_s         = 6
c5.p3.refused_requests       = 0
c5.p3.reset_requests         = 5
c5.p3.restarts_count         = 0
c5.p3.rollout_s              = 21.3
c5.p3.timeout_requests       = 0
c5.p3.total_requests         = 1416
c5.p3.versions_seen_count    = 2

# Step 5: the test passes when c5.p3.failed_requests is 0
$ node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs
▶ files
  ✔ a preStop sleep of 3 s or more and a grace period longer than it (1.93089ms)
  ✔ the readiness probe of part 2 is still there (0.413435ms)
✔ files (3.041209ms)
▶ facts
  ✖ zero failed requests (0.60807ms)
  ✔ no container restarted (0.081383ms)
✖ facts (0.884177ms)
ℹ tests 4
ℹ suites 2
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 49.913797

✖ failing tests:

test at challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:27:3
✖ zero failed requests (0.60807ms)
  AssertionError [ERR_ASSERTION]: c5.p3.failed_requests is 5, the goal is 0. Raise the preStop sleep and the grace period, then run again.
  
  5 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs:29:12)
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
    actual: 5,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# DIAGNOSTIC (the README says raise both and run again): preStop sleep 8 s, grace period 20 s
$ git diff -- challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
diff --git a/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml b/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
index 925b196..5ee5f67 100644
--- a/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
+++ b/challenges/challenge-5-rollouts/part-3-prestop-and-grace/deployment.yaml
@@ -21,6 +21,7 @@ spec:
         app: daftar-api
         kc.challenge: "5"
     spec:
+      terminationGracePeriodSeconds: 20
       containers:
         - name: daftar-api
           image: daftar-api:1.0.0
@@ -42,3 +43,7 @@ spec:
             httpGet:
               path: /health
               port: 8080
+          lifecycle:
+            preStop:
+              sleep:
+                seconds: 8

$ node challenges/challenge-5-rollouts/part-3-prestop-and-grace/run.mjs
context guard: ok (kind-kc-c5)
applied service.yaml and deployment.yaml from part-3-prestop-and-grace
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 1436   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.0 471, 1.0.1 245
rollout took 21 s
trial 2: requests 1464   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.1 456, 1.0.2 276
rollout took 21.4 s
trial 3: requests 1432   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.2 462, 1.0.3 254
rollout took 20.8 s
restarts during the run: 0
old Pods, Terminating to gone: 9 s each (median of 9 Pods)
median of 3 trials: failed 0, rollout 21 s
facts written: c5.p3

$ node toolkit/facts.js c5.p3
c5.p3.failed_requests        = 0
c5.p3.failed_requests_trials = [0,0,0]
c5.p3.http5xx_requests       = 0
c5.p3.old_pod_stop_s         = 9
c5.p3.refused_requests       = 0
c5.p3.reset_requests         = 0
c5.p3.restarts_count         = 0
c5.p3.rollout_s              = 21
c5.p3.timeout_requests       = 0
c5.p3.total_requests         = 1436
c5.p3.versions_seen_count    = 2

$ node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs
▶ files
  ✔ a preStop sleep of 3 s or more and a grace period longer than it (2.061358ms)
  ✔ the readiness probe of part 2 is still there (0.778413ms)
✔ files (3.563365ms)
▶ facts
  ✔ zero failed requests (0.127403ms)
  ✔ no container restarted (0.083876ms)
✔ facts (0.351632ms)
ℹ tests 4
ℹ suites 2
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 54.513022

$ git add -A challenges/challenge-5-rollouts/part-3-prestop-and-grace && git commit -m "Challenge 5 part 3: preStop sleep and grace period"
[main 8f4362c] Challenge 5 part 3: preStop sleep and grace period
 3 files changed, 27 insertions(+), 51 deletions(-)
 delete mode 100644 challenges/challenge-5-rollouts/part-3-prestop-and-grace/reference/deployment.yaml
```
