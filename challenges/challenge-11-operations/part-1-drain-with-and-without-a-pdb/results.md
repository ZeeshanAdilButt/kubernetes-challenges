# Challenge 11, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0; kc-c11 on v1.36.4), kubectl v1.37.2, cloud-provider-kind v0.12.0 and Node.js 24, Docker Engine 28.0.4. Run 49276113994 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `prediction.json` (guess 40) first, then after the first drain the reference `deployment.yaml` (readiness probe, preStop sleep, grace period) and `pdb.yaml`. The script played terminal B: it ran each `kubectl drain`, then `docker restart` and `uncordon` after run.mjs had printed its summary line (the load had stopped by then). The three nodes of kc-c11 are 3 Pods on 2 workers.

Key numbers: the first drain (no probe, no budget) took **1.3 s**, the fewest Ready Pods was **1**, and **66 of 301** requests failed (65 resets, 1 timeout) against the guess of 40. The second drain (probe, preStop 5, budget with 1 allowed) took **17.5 s**, the budget allowed 0 at its lowest, the fewest Ready Pods was **2**, and **0 of 1244** requests failed. The drained node was back and schedulable 7.6 s after the drain finished. The test passes.

Note for anyone copying these numbers: an earlier run of this script restarted the node container while the load was still running, which gave 55 failures in the safe drain. That was a mistake of the script (run.mjs says to patch the node after its summary), not of the challenge.

```text
Part 1: drain with and without a budget
==================================================================

# Step 2: the test fails on purpose
$ node --test challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs
✖ prediction.json holds your guess (1.555986ms)
✖ deployment.yaml has a readiness probe, a preStop sleep and a grace period (3.005121ms)
✖ pdb.yaml keeps 2 of 3 Pods and allows 1 (1.019941ms)
✖ the naive drain ran and the node came back (0.327894ms)
✖ the safe drain failed no request (0.349285ms)
✖ the budget held at least 2 Pods Ready and made the drain wait (0.233558ms)
✖ after the safe drain the node was patched and uncordoned (0.237405ms)
ℹ tests 7
ℹ suites 0
ℹ pass 0
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 95.253624

✖ failing tests:

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:44:1
✖ prediction.json holds your guess (1.555986ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json as a whole number, for example { "failed_requests_guess": 30 }, and commit it before the first drain
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:46:10)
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

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:50:1
✖ deployment.yaml has a readiness probe, a preStop sleep and a grace period (3.005121ms)
  AssertionError [ERR_ASSERTION]: the container has no readinessProbe: add httpGet on /ready, port 8080
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:56:10)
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

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:74:1
✖ pdb.yaml keeps 2 of 3 Pods and allows 1 (1.019941ms)
  AssertionError [ERR_ASSERTION]: write pdb.yaml: a PodDisruptionBudget for app: daftar-api
  + actual - expected
  
  + 'write pdb.yaml: a PodDisruptionBudget for app: daftar-api'
  - null
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:77:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'write pdb.yaml: a PodDisruptionBudget for app: daftar-api',
    expected: null,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:80:1
✖ the naive drain ran and the node came back (0.327894ms)
  AssertionError [ERR_ASSERTION]: c11.p1.naive_total_requests is missing: run node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs naive first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:40:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:81:13)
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

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:85:1
✖ the safe drain failed no request (0.349285ms)
  AssertionError [ERR_ASSERTION]: c11.p1.safe_failed_requests is missing: run node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs safe
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:40:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:86:13)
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

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:90:1
✖ the budget held at least 2 Pods Ready and made the drain wait (0.233558ms)
  AssertionError [ERR_ASSERTION]: c11.p1.safe_ready_pods_min is missing: run node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs safe
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:40:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:91:17)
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

test at challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:97:1
✖ after the safe drain the node was patched and uncordoned (0.237405ms)
  AssertionError [ERR_ASSERTION]: c11.p1.safe_node_restarted is missing: run node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs safe
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:40:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs:98:16)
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

# Steps 3 and 4: the guess (the reference value), committed before any drain
$ cp challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/reference/prediction.json challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/prediction.json
{ "failed_requests_guess": 40 }

$ git add challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/prediction.json && git commit -m "Challenge 11 part 1: my guess"
[main 1e6ad4a] Challenge 11 part 1: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Steps 5 to 7: the Service and the starter Deployment
$ kubectl --context kind-kc-c11 apply -f challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/service.yaml -f challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml
service/daftar-api created
deployment.apps/daftar-api created

$ kubectl --context kind-kc-c11 rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c11 get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-78f9759db8-6lpbv   1/1     Running   0          1s    10.244.2.2   kc-c11-worker    <none>           <none>
daftar-api-78f9759db8-7phf9   1/1     Running   0          1s    10.244.1.2   kc-c11-worker2   <none>           <none>
daftar-api-78f9759db8-xrtdl   1/1     Running   0          1s    10.244.2.3   kc-c11-worker    <none>           <none>

# Steps 8 to 14: the first drain, with the starter Deployment and no budget
$ node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs naive
context guard: ok (kind-kc-c11)
load: http://172.18.0.5:80/   target 80 requests a second
drain this node now, in terminal B: kubectl drain kc-c11-worker --ignore-daemonsets --context kind-kc-c11
$ kubectl --context kind-kc-c11 drain kc-c11-worker --ignore-daemonsets   (terminal B)
node/kc-c11-worker cordoned
Warning: ignoring DaemonSet-managed Pods: kube-system/kindnet-7sk6s, kube-system/kube-proxy-jxmbr
evicting pod default/daftar-api-78f9759db8-xrtdl
evicting pod default/daftar-api-78f9759db8-6lpbv
pod/daftar-api-78f9759db8-xrtdl evicted
pod/daftar-api-78f9759db8-6lpbv evicted
node/kc-c11-worker drained

$ kubectl --context kind-kc-c11 get nodes
NAME                   STATUS                     ROLES           AGE   VERSION
kc-c11-control-plane   Ready                      control-plane   59s   v1.36.4
kc-c11-worker          Ready,SchedulingDisabled   <none>          49s   v1.36.4
kc-c11-worker2         Ready                      <none>          49s   v1.36.4

$ kubectl --context kind-kc-c11 get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-78f9759db8-7phf9   1/1     Running   0          10s   10.244.1.2   kc-c11-worker2   <none>           <none>
daftar-api-78f9759db8-rr9q8   1/1     Running   0          2s    10.244.1.3   kc-c11-worker2   <none>           <none>
daftar-api-78f9759db8-w74g9   1/1     Running   0          2s    10.244.1.4   kc-c11-worker2   <none>           <none>

trial naive: requests 301   failed 66   (refused 0, reset 65, timeout 1, 5xx 0)
drained node:            kc-c11-worker (2 daftar-api Pods on it)
drain took:              1.3 s
fewest Ready Pods:       1
next: patch the node with docker restart kc-c11-worker, then kubectl uncordon kc-c11-worker --context kind-kc-c11
$ docker restart kc-c11-worker
kc-c11-worker

$ kubectl --context kind-kc-c11 get nodes
NAME                   STATUS                     ROLES           AGE   VERSION
kc-c11-control-plane   Ready                      control-plane   66s   v1.36.4
kc-c11-worker          Ready,SchedulingDisabled   <none>          56s   v1.36.4
kc-c11-worker2         Ready                      <none>          56s   v1.36.4

$ kubectl --context kind-kc-c11 uncordon kc-c11-worker
node/kc-c11-worker uncordoned

node kc-c11-worker: restarted yes, Ready and schedulable 7.8 s after the drain finished
facts written: c11.p1 (node toolkit/facts.js c11.p1)

# Step 15: the facts of the first drain
$ node toolkit/facts.js c11.p1
c11.p1.naive_drain_s              = 1.3
c11.p1.naive_drained_node         = "kc-c11-worker"
c11.p1.naive_failed_requests      = 66
c11.p1.naive_http5xx_requests     = 0
c11.p1.naive_node_back_s          = 7.8
c11.p1.naive_node_restarted       = true
c11.p1.naive_pods_on_drained_node = 2
c11.p1.naive_ready_pods_min       = 1
c11.p1.naive_refused_requests     = 0
c11.p1.naive_reset_requests       = 65
c11.p1.naive_timeout_requests     = 1
c11.p1.naive_total_requests       = 301
c11.p1.naive_uncordoned           = true
c11.p1.prediction_failed_requests = 40

# Steps 16 to 18: the fixed Deployment (readiness, preStop, grace period) and the budget
$ cp challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/reference/deployment.yaml challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml   (the reference fix of this file)

$ cp challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/reference/pdb.yaml challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/pdb.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml
diff --git a/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml b/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml
index 9e956cf..28a373c 100644
--- a/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml
+++ b/challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml
@@ -1,5 +1,4 @@
-# The api as it was before module 6: no probe, no preStop hook, no grace period.
-# The first drain (node run.mjs naive) uses this file as it is.
+# The api after modules 6 and 12: a readiness probe, a preStop sleep and a grace period.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -18,6 +17,7 @@ spec:
         app: daftar-api
         kc.challenge: "11"
     spec:
+      terminationGracePeriodSeconds: 15
       topologySpreadConstraints:
         - maxSkew: 1
           topologyKey: kubernetes.io/hostname
@@ -37,6 +37,15 @@ spec:
               value: "1.0.0"
             - name: WARMUP_MS
               value: "2000"
+          readinessProbe:
+            httpGet:
+              path: /ready
+              port: 8080
+            periodSeconds: 2
+          lifecycle:
+            preStop:
+              sleep:
+                seconds: 5
           resources:
             requests:
               cpu: 100m

$ kubectl --context kind-kc-c11 apply -f challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml -f challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/pdb.yaml
deployment.apps/daftar-api configured
poddisruptionbudget.policy/daftar-api created

$ kubectl --context kind-kc-c11 rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

# Steps 19 and 20: the budget and the Pods
$ kubectl --context kind-kc-c11 get pdb daftar-api
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     23s

$ kubectl --context kind-kc-c11 get pods -l app=daftar-api -o wide
NAME                          READY   STATUS      RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-6d7f6cc66-bpc9d    1/1     Running     0          23s   10.244.2.2   kc-c11-worker    <none>           <none>
daftar-api-6d7f6cc66-mjvkq    1/1     Running     0          14s   10.244.2.3   kc-c11-worker    <none>           <none>
daftar-api-6d7f6cc66-rnmf7    1/1     Running     0          7s    10.244.1.5   kc-c11-worker2   <none>           <none>
daftar-api-78f9759db8-w74g9   0/1     Completed   0          33s   10.244.1.4   kc-c11-worker2   <none>           <none>

# Steps 21 to 25: the second drain
$ node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs safe
context guard: ok (kind-kc-c11)
load: http://172.18.0.5:80/   target 80 requests a second
drain this node now, in terminal B: kubectl drain kc-c11-worker --ignore-daemonsets --context kind-kc-c11
$ kubectl --context kind-kc-c11 drain kc-c11-worker --ignore-daemonsets   (terminal B)
node/kc-c11-worker cordoned
Warning: ignoring DaemonSet-managed Pods: kube-system/kindnet-7sk6s, kube-system/kube-proxy-jxmbr
evicting pod default/daftar-api-6d7f6cc66-mjvkq
evicting pod default/daftar-api-6d7f6cc66-bpc9d
error when evicting pods/"daftar-api-6d7f6cc66-bpc9d" -n "default" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod default/daftar-api-6d7f6cc66-bpc9d
error when evicting pods/"daftar-api-6d7f6cc66-bpc9d" -n "default" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
pod/daftar-api-6d7f6cc66-mjvkq evicted
evicting pod default/daftar-api-6d7f6cc66-bpc9d
pod/daftar-api-6d7f6cc66-bpc9d evicted
node/kc-c11-worker drained

$ kubectl --context kind-kc-c11 get nodes
NAME                   STATUS                     ROLES           AGE    VERSION
kc-c11-control-plane   Ready                      control-plane   112s   v1.36.4
kc-c11-worker          Ready,SchedulingDisabled   <none>          102s   v1.36.4
kc-c11-worker2         Ready                      <none>          102s   v1.36.4

$ kubectl --context kind-kc-c11 get pods -l app=daftar-api -o wide
NAME                         READY   STATUS    RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-6d7f6cc66-9h2rh   0/1     Running   0          6s    10.244.1.7   kc-c11-worker2   <none>           <none>
daftar-api-6d7f6cc66-dlk6j   1/1     Running   0          16s   10.244.1.6   kc-c11-worker2   <none>           <none>
daftar-api-6d7f6cc66-rnmf7   1/1     Running   0          29s   10.244.1.5   kc-c11-worker2   <none>           <none>

trial safe: requests 1244   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
drained node:            kc-c11-worker (2 daftar-api Pods on it)
drain took:              17.5 s
fewest Ready Pods:       2
budget allowed, lowest:  0
next: patch the node with docker restart kc-c11-worker, then kubectl uncordon kc-c11-worker --context kind-kc-c11
$ docker restart kc-c11-worker
kc-c11-worker

$ kubectl --context kind-kc-c11 get nodes
NAME                   STATUS                     ROLES           AGE    VERSION
kc-c11-control-plane   Ready                      control-plane   2m     v1.36.4
kc-c11-worker          Ready,SchedulingDisabled   <none>          110s   v1.36.4
kc-c11-worker2         Ready                      <none>          110s   v1.36.4

$ kubectl --context kind-kc-c11 uncordon kc-c11-worker
node/kc-c11-worker uncordoned

node kc-c11-worker: restarted yes, Ready and schedulable 7.6 s after the drain finished
facts written: c11.p1 (node toolkit/facts.js c11.p1)

# Step 26: the facts
$ node toolkit/facts.js c11.p1
c11.p1.naive_drain_s              = 1.3
c11.p1.naive_drained_node         = "kc-c11-worker"
c11.p1.naive_failed_requests      = 66
c11.p1.naive_http5xx_requests     = 0
c11.p1.naive_node_back_s          = 7.8
c11.p1.naive_node_restarted       = true
c11.p1.naive_pods_on_drained_node = 2
c11.p1.naive_ready_pods_min       = 1
c11.p1.naive_refused_requests     = 0
c11.p1.naive_reset_requests       = 65
c11.p1.naive_timeout_requests     = 1
c11.p1.naive_total_requests       = 301
c11.p1.naive_uncordoned           = true
c11.p1.prediction_failed_requests = 40
c11.p1.safe_drain_s               = 17.5
c11.p1.safe_drained_node          = "kc-c11-worker"
c11.p1.safe_failed_requests       = 0
c11.p1.safe_http5xx_requests      = 0
c11.p1.safe_node_back_s           = 7.6
c11.p1.safe_node_restarted        = true
c11.p1.safe_pdb_allowed_min       = 0
c11.p1.safe_pods_on_drained_node  = 2
c11.p1.safe_ready_pods_min        = 2
c11.p1.safe_refused_requests      = 0
c11.p1.safe_reset_requests        = 0
c11.p1.safe_timeout_requests      = 0
c11.p1.safe_total_requests        = 1244
c11.p1.safe_uncordoned            = true

# Step 27: the test
$ node --test challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs
✔ prediction.json holds your guess (1.363075ms)
✔ deployment.yaml has a readiness probe, a preStop sleep and a grace period (3.142199ms)
✔ pdb.yaml keeps 2 of 3 Pods and allows 1 (0.44295ms)
✔ the naive drain ran and the node came back (0.343564ms)
✔ the safe drain failed no request (0.393226ms)
✔ the budget held at least 2 Pods Ready and made the drain wait (0.386896ms)
✔ after the safe drain the node was patched and uncordoned (0.358813ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 139.486565

$ git add challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/deployment.yaml challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/pdb.yaml challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/results.md facts.json && git commit -m "Challenge 11 part 1: a drain that drops nothing"
[main c7a6d6c] Challenge 11 part 1: a drain that drops nothing
 4 files changed, 76 insertions(+), 2 deletions(-)
 create mode 100644 challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/pdb.yaml
 create mode 100644 facts.json
```
