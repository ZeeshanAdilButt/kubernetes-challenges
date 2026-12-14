# Challenge 5, part 4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. cloud-provider-kind ran with the README's command only: the load balancer was reachable without removing the control-plane node label. `run.mjs` ran in the background as terminal A and the script played terminal B (set env, annotate once two ReplicaSets existed, rollout status, history, undo).

Key numbers: the bad release reported `ProgressDeadlineExceeded` after **60.3 s**, no bad Pod was ever ready, **0** failed requests out of 3483 through the bad release and the undo, final revision 3. The test passes (7 of 7).

```text
==================================================================
Part 4: roll back a bad version
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-5-rollouts/part-4-roll-back/test.mjs
▶ files
  ✖ a progress deadline of 120 s or less (2.310794ms)
  ✔ the readiness probe and the preStop of part 3 are still there (1.42148ms)
✖ files (4.399062ms)
▶ facts
  ✖ the bad release was reported by its deadline (0.152671ms)
  ✖ zero failed requests through the bad day (0.095915ms)
  ✖ the bad version never got a ready Pod (0.065088ms)
✖ facts (0.461748ms)
▶ cluster
  ✖ the live Deployment is back on VERSION=1.0.0 (76.173559ms)
  ✖ the history holds the bad release with its change cause (73.026845ms)
✖ cluster (149.500998ms)
ℹ tests 7
ℹ suites 3
ℹ pass 1
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 225.771623

✖ failing tests:

test at challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:16:3
✖ a progress deadline of 120 s or less (2.310794ms)
  AssertionError [ERR_ASSERTION]: progressDeadlineSeconds is not written, so a stuck rollout is reported only after 600 s: add progressDeadlineSeconds: 60 under spec
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:19:12)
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

test at challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:35:3
✖ the bad release was reported by its deadline (0.152671ms)
  AssertionError [ERR_ASSERTION]: c5.p4.deadline_exceeded_s is missing: run node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:36:25)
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

test at challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:39:3
✖ zero failed requests through the bad day (0.095915ms)
  AssertionError [ERR_ASSERTION]: c5.p4.failed_requests is missing: run node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:40:15)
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

test at challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:44:3
✖ the bad version never got a ready Pod (0.065088ms)
  AssertionError [ERR_ASSERTION]: c5.p4.bad_ready_pods_max is missing: run node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:45:15)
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

test at challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:51:3
✖ the live Deployment is back on VERSION=1.0.0 (76.173559ms)
  AssertionError [ERR_ASSERTION]: the live Deployment has VERSION=1.0.3: run kubectl rollout undo deployment/daftar-api
  
  '1.0.3' !== '1.0.0'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:56:12)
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
    actual: '1.0.3',
    expected: '1.0.0',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:59:3
✖ the history holds the bad release with its change cause (73.026845ms)
  AssertionError [ERR_ASSERTION]: no revision has the change cause 2.0.0 never ready: run the kubectl set env command of part 4, wait until two ReplicaSets exist, then run the kubectl annotate command
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-4-roll-back/test.mjs:64:12)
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

# Step 2: progressDeadlineSeconds: 60 (the reference fix)
$ cp -R challenges/challenge-5-rollouts/part-4-roll-back/reference/. challenges/challenge-5-rollouts/part-4-roll-back/ && rm -rf challenges/challenge-5-rollouts/part-4-roll-back/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-5-rollouts/part-4-roll-back/deployment.yaml
diff --git a/challenges/challenge-5-rollouts/part-4-roll-back/deployment.yaml b/challenges/challenge-5-rollouts/part-4-roll-back/deployment.yaml
index ad37d97..08a4b50 100644
--- a/challenges/challenge-5-rollouts/part-4-roll-back/deployment.yaml
+++ b/challenges/challenge-5-rollouts/part-4-roll-back/deployment.yaml
@@ -9,6 +9,7 @@ metadata:
     kubernetes.io/change-cause: "1.0.0 good"
 spec:
   replicas: 3
+  progressDeadlineSeconds: 60
   strategy:
     type: RollingUpdate
     rollingUpdate:

# Step 3 (terminal A): run.mjs, in the background; its output follows when it ends
$ node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs
(terminal A printed: load running against http://172.18.0.3:80. Ready for the bad release: run the commands of part 4 in a second terminal.)

# Step 4 (terminal B): the bad release
$ kubectl --context kind-kc-c5 set env deployment/daftar-api VERSION=2.0.0 WARMUP_MS=600000
deployment.apps/daftar-api env updated

# Step 5: annotate the bad revision once two ReplicaSets exist
$ kubectl get rs
NAME                    DESIRED   CURRENT   READY   AGE
daftar-api-5b476658c7   1         1         0       0s
daftar-api-99cdfd4cb    3         3         3       8s

$ kubectl --context kind-kc-c5 annotate deployment/daftar-api kubernetes.io/change-cause="2.0.0 never ready" --overwrite
deployment.apps/daftar-api annotated

# Steps 6 and 7: rollout status gives up at the progress deadline (limited to 300 s here)
$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
error: deployment "daftar-api" exceeded its progress deadline
(exit 1)

$ echo $?
1

# Steps 8 to 11
$ kubectl get deployment daftar-api
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   3/3     1            3           69s

$ kubectl get rs
NAME                    DESIRED   CURRENT   READY   AGE
daftar-api-5b476658c7   1         1         0       61s
daftar-api-99cdfd4cb    3         3         3       69s

$ kubectl get pods
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-5b476658c7-jmbs2   0/1     Running   0          61s
daftar-api-99cdfd4cb-266lc    1/1     Running   0          69s
daftar-api-99cdfd4cb-8s4ff    1/1     Running   0          69s
daftar-api-99cdfd4cb-qck7t    1/1     Running   0          69s

$ kubectl rollout history deployment/daftar-api
deployment.apps/daftar-api 
REVISION  CHANGE-CAUSE
1         1.0.0 good
2         2.0.0 never ready


# Step 12: the undo
$ kubectl --context kind-kc-c5 rollout undo deployment/daftar-api
Warning: resource deployments/daftar-api was previously managed with 'kubectl apply'. Rolling back will not update the kubectl.kubernetes.io/last-applied-configuration annotation, which may cause unexpected behavior on future 'kubectl apply' operations. Consider using 'kubectl apply' with your previous configuration file instead.
deployment.apps/daftar-api rolled back

# Steps 13 and 14
$ kubectl rollout status deployment/daftar-api
deployment "daftar-api" successfully rolled out

$ kubectl rollout history deployment/daftar-api
deployment.apps/daftar-api 
REVISION  CHANGE-CAUSE
2         2.0.0 never ready
3         1.0.0 good


# Step 15 (terminal A): the run ends by itself
$ node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs   (the output of terminal A)
context guard: ok (kind-kc-c5)
applied service.yaml and deployment.yaml from part-4-roll-back
load: http://172.18.0.3:80   target 80 requests a second
load running against http://172.18.0.3:80. Ready for the bad release: run the commands of part 4 in a second terminal.
bad release seen: VERSION=2.0.0 image daftar-api:1.0.0
ProgressDeadlineExceeded after 60.3 s
undo seen: template back on VERSION=1.0.0
rollout complete again 0 s after the undo
part 4: requests 3483   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
bad ReplicaSet ready Pods, most at once: 0
revision at the end: 3
facts written: c5.p4

# Step 16: the facts
$ node toolkit/facts.js c5.p4
c5.p4.bad_ready_pods_max  = 0
c5.p4.deadline_exceeded_s = 60.3
c5.p4.failed_requests     = 0
c5.p4.http5xx_requests    = 0
c5.p4.refused_requests    = 0
c5.p4.reset_requests      = 0
c5.p4.revision_final      = 3
c5.p4.timeout_requests    = 0
c5.p4.total_requests      = 3483
c5.p4.undo_complete_s     = 0

# Step 17: the test passes (it reads the live cluster, so it runs before the delete)
$ node --test challenges/challenge-5-rollouts/part-4-roll-back/test.mjs
▶ files
  ✔ a progress deadline of 120 s or less (2.06244ms)
  ✔ the readiness probe and the preStop of part 3 are still there (2.565976ms)
✔ files (5.280932ms)
▶ facts
  ✔ the bad release was reported by its deadline (0.225632ms)
  ✔ zero failed requests through the bad day (0.114223ms)
  ✔ the bad version never got a ready Pod (0.098349ms)
✔ facts (0.63501ms)
▶ cluster
  ✔ the live Deployment is back on VERSION=1.0.0 (73.093027ms)
  ✔ the history holds the bad release with its change cause (80.589063ms)
✔ cluster (153.998517ms)
ℹ tests 7
ℹ suites 3
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 226.119529
```
