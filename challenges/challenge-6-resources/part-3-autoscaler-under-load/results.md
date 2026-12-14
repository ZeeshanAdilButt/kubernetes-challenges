# Challenge 6, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276007714 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none to the challenge. The first run (49273679925) stopped in `run.mjs` with `metrics not available yet` because the script started it right after the rollout; the script now waits until `kubectl top pods` and the HPA show a number (challenge-bugs-batch1.md, note 1). README step 12 and chapter 7.7 now say to wait until `kubectl top pods` shows the new Pod before `run.mjs` (2026-12-14).

Key numbers: CPU request 100m, target 50 percent; the HPA first scaled up **41 s** after the load started, reached the maximum of **5** Pods, peak CPU **460** percent of the request; scale back to 1 Pod took **333 s** after the load ended (default window 300 s). The test passes (6 of 6).

```text
==================================================================
Part 3: the autoscaler under load
==================================================================

# Steps 1 to 3: back to one node
$ node toolkit/cluster.mjs delete kc-c6
cluster.mjs: deleting kc-c6
cluster.mjs: done

$ node toolkit/cluster.mjs create kc-c6
cluster.mjs: creating kc-c6 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c6-control-plane is Ready
cluster.mjs: current context is now kind-kc-c6
cluster.mjs: done in 31 s

$ kind load docker-image daftar-api:1.0.0 --name kc-c6
Image: "daftar-api:1.0.0" with ID "sha256:16ba05f8cce3eca4c641860bb20541e29b506160805dfa17d95ac390c1167ee3" not yet present on node "kc-c6-control-plane", loading...

# Step 4: the test fails on purpose
$ node --test challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs
▶ files
  ✖ deployment.yaml: a CPU request from 50m to 500m and a CPU limit (2.660679ms)
  ✔ hpa.yaml: minReplicas 1, maxReplicas 5, averageUtilization 50 (0.39337ms)
  ✔ metrics-server/components-v0.9.1.yaml: the v0.9.1 Deployment (2.520273ms)
✖ files (6.644079ms)
▶ facts
  ✖ the CPU request was recorded (0.279021ms)
  ✖ the HPA scaled above 1 and at most to 5 (0.235377ms)
  ✖ the first scale-up time is a number (0.138734ms)
✖ facts (0.935008ms)
ℹ tests 6
ℹ suites 2
ℹ pass 2
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 98.72551

✖ failing tests:

test at challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:23:3
✖ deployment.yaml: a CPU request from 50m to 500m and a CPU limit (2.660679ms)
  AssertionError [ERR_ASSERTION]: no CPU request: the HPA cannot compute a percentage of a request that does not exist
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:27:12)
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
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:56:3
✖ the CPU request was recorded (0.279021ms)
  AssertionError [ERR_ASSERTION]: c6.p3.cpu_request_m is missing: run node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:57:15)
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

test at challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:61:3
✖ the HPA scaled above 1 and at most to 5 (0.235377ms)
  AssertionError [ERR_ASSERTION]: c6.p3.max_replicas is missing: run node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:62:15)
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

test at challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:67:3
✖ the first scale-up time is a number (0.138734ms)
  AssertionError [ERR_ASSERTION]: c6.p3.first_scale_up_s is missing: run node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs:68:15)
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

# Steps 5 and 6: apply the folder (Deployment, Service, HPA); no CPU request, so no percentage
$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-3-autoscaler-under-load/
deployment.apps/daftar-api created
horizontalpodautoscaler.autoscaling/daftar-api created
service/daftar-api created

$ kubectl get hpa daftar-api
NAME         REFERENCE               TARGETS              MINPODS   MAXPODS   REPLICAS   AGE
daftar-api   Deployment/daftar-api   cpu: <unknown>/50%   1         5         1          30s

# Step 7: no Metrics API
$ kubectl top pods
error: Metrics API not available
(exit 1)

# Step 8: install metrics-server
$ node challenges/challenge-6-resources/part-3-autoscaler-under-load/install-metrics-server.mjs
context kind-kc-c6: ok
applying metrics-server/components-v0.9.1.yaml
added --kubelet-insecure-tls to the arguments (kind only)
metrics-server is rolled out; waiting for kubectl top nodes
kubectl top nodes answered after 0 s
NAME                  CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)   
kc-c6-control-plane   274m         13%      603Mi           7%

# Step 9: kubectl top pods (it needs a minute)
$ kubectl top pods
NAME                          CPU(cores)   MEMORY(bytes)   
daftar-api-57b79dc8d7-4spf7   1m           16Mi            

# Step 10: the HPA names the missing CPU request
$ kubectl describe hpa daftar-api
Name:                                                  daftar-api
Namespace:                                             default
Labels:                                                kc.challenge=6
Annotations:                                           <none>
CreationTimestamp:                                     Mon, 14 Dec 2026 11:34:05 +0000
Reference:                                             Deployment/daftar-api
Metrics:                                               ( current / target )
  resource cpu on pods  (as a percentage of request):  <unknown> / 50%
Min replicas:                                          1
Max replicas:                                          5
Deployment pods:                                       1 current / 0 desired
Conditions:
  Type           Status  Reason                   Message
  ----           ------  ------                   -------
  AbleToScale    True    SucceededGetScale        the HPA controller was able to get the target's current scale
  ScalingActive  False   FailedGetResourceMetric  the HPA was unable to compute the replica count: failed to get cpu utilization: missing request for cpu in container daftar-api of Pod daftar-api-57b79dc8d7-4spf7
Events:
  Type     Reason                        Age                From                       Message
  ----     ------                        ----               ----                       -------
  Warning  FailedGetResourceMetric       31s (x3 over 61s)  horizontal-pod-autoscaler  failed to get cpu utilization: unable to get metrics for resource cpu: unable to fetch metrics from resource metrics API: the server could not find the requested resource (get pods.metrics.k8s.io)
  Warning  FailedComputeMetricsReplicas  31s (x3 over 61s)  horizontal-pod-autoscaler  invalid metrics (1 invalid out of 1), first error is: failed to get cpu resource metric value: failed to get cpu utilization: unable to get metrics for resource cpu: unable to fetch metrics from resource metrics API: the server could not find the requested resource (get pods.metrics.k8s.io)
  Warning  FailedGetResourceMetric       16s                horizontal-pod-autoscaler  failed to get cpu utilization: unable to get metrics for resource cpu: unable to fetch metrics from resource metrics API: the server is currently unable to handle the request (get pods.metrics.k8s.io)
  Warning  FailedComputeMetricsReplicas  16s                horizontal-pod-autoscaler  invalid metrics (1 invalid out of 1), first error is: failed to get cpu resource metric value: failed to get cpu utilization: unable to get metrics for resource cpu: unable to fetch metrics from resource metrics API: the server is currently unable to handle the request (get pods.metrics.k8s.io)
  Warning  FailedGetResourceMetric       1s                 horizontal-pod-autoscaler  failed to get cpu utilization: missing request for cpu in container daftar-api of Pod daftar-api-57b79dc8d7-4spf7
  Warning  FailedComputeMetricsReplicas  1s                 horizontal-pod-autoscaler  invalid metrics (1 invalid out of 1), first error is: failed to get cpu resource metric value: failed to get cpu utilization: missing request for cpu in container daftar-api of Pod daftar-api-57b79dc8d7-4spf7

# Steps 11 and 12: a CPU request and limit (the reference fix: 100m and 500m)
$ cp -R challenges/challenge-6-resources/part-3-autoscaler-under-load/reference/. challenges/challenge-6-resources/part-3-autoscaler-under-load/ && rm -rf challenges/challenge-6-resources/part-3-autoscaler-under-load/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml
diff --git a/challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml b/challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml
index b301edb..54aacc3 100644
--- a/challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml
+++ b/challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml
@@ -1,4 +1,4 @@
-# The api the HPA scales. Memory is set; read kubectl describe hpa daftar-api to see what is missing.
+# Reference: a CPU request, so the HPA has something to take a percentage of, and a CPU limit.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -30,6 +30,8 @@ spec:
             periodSeconds: 2
           resources:
             requests:
+              cpu: 100m
               memory: 256Mi
             limits:
+              cpu: 500m
               memory: 256Mi

$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml
deployment.apps/daftar-api configured

$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl get hpa daftar-api
NAME         REFERENCE               TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
daftar-api   Deployment/daftar-api   cpu: 1%/50%   1         5         1          93s

# Step 13 (second terminal): kubectl get hpa daftar-api --watch, in the background, with the time of each line
# Step 14: run.mjs --record (about 3 minutes of load and up to 7 minutes after; limited to 25 minutes here)
$ node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record
context kind-kc-c6: ok
daftar-api: CPU request 100m, CPU limit 500m
hpa daftar-api: 1 replica(s), cpu 1% of request, target 50%, min 1, max 5
load: GET http://daftar-api:8080/burn?ms=50 at 10 a second for 180 s, from the Pod load

   t_s  replicas  cpu_percent
     0         1            1   load
     5         1            1   load
    10         1            1   load
    15         1            1   load
    21         1            1   load
    26         1          183   load
    31         1          183   load
    36         1          183   load
    41         4          460   load
    46         4          460   load
    51         4          460   load
    56         5          119   load
    62         5          119   load
    67         5          119   load
    72         5          114   load
    77         5          114   load
    82         5          114   load
    87         5          103   load
    92         5          103   load
    97         5          103   load
   103         5          109   load
   108         5          109   load
   113         5          109   load
   118         5           89   load
   123         5           89   load
   128         5          106   load
   133         5          106   load
   139         5          106   load
   144         5           99   load
   149         5           99   load
   154         5           99   load
   159         5           98   load
   164         5           98   load
   169         5           98   load
   174         5          105   load
   180         5          105   load
   185         5          105   load
load ended at 185 s: sent 1800   ok 1800   failed 0
   190         5           96   after
   195         5           96   after
   200         5           96   after
   205         5           74   after
   210         5           74   after
   215         5           74   after
   220         5            1   after
   225         5            1   after
   230         5            1   after
   235         5            1   after
   240         5            1   after
   246         5            1   after
   251         5            1   after
   256         5            1   after
   261         5            1   after
   266         5            1   after
   271         5            1   after
   276         5            1   after
   281         5            1   after
   286         5            1   after
   291         5            1   after
   296         5            1   after
   301         5            1   after
   306         5            1   after
   311         5            1   after
   316         5            1   after
   321         5            1   after
   326         5            1   after
   331         5            1   after
   336         5            1   after
   342         5            1   after
   347         5            1   after
   352         5            1   after
   357         5            1   after
   362         5            1   after
   367         5            1   after
   372         5            1   after
   377         5            1   after
   382         5            1   after
   387         5            1   after
   392         5            1   after
   397         5            1   after
   402         5            1   after
   407         5            1   after
   412         5            1   after
   417         5            1   after
   422         5            1   after
   427         5            1   after
   432         5            1   after
   438         5            1   after
   443         5            1   after
   448         5            1   after
   453         5            1   after
   458         5            1   after
   463         5            1   after
   468         5            1   after
   473         5            1   after
   478         5            1   after
   483         5            1   after
   488         5            1   after
   493         5            1   after
   498         5            1   after
   503         5            1   after
   508         5            1   after
   513         5            1   after
   518         1            1   after

first scale-up at 41 s, most replicas 5, peak cpu 460%, back to 1 replica 333 s after the load
facts written: c6.p3 (node toolkit/facts.js c6.p3)
results.md and chart.svg written

kubectl get hpa daftar-api --watch, as it ran in the second terminal:
11:35:38 NAME         REFERENCE               TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
11:35:38 daftar-api   Deployment/daftar-api   cpu: 1%/50%   1         5         1          93s
11:36:05 daftar-api   Deployment/daftar-api   cpu: 183%/50%   1         5         1          2m
11:36:20 daftar-api   Deployment/daftar-api   cpu: 460%/50%   1         5         4          2m15s
11:36:35 daftar-api   Deployment/daftar-api   cpu: 119%/50%   1         5         5          2m30s
11:36:50 daftar-api   Deployment/daftar-api   cpu: 114%/50%   1         5         5          2m45s
11:37:05 daftar-api   Deployment/daftar-api   cpu: 103%/50%   1         5         5          3m
11:37:20 daftar-api   Deployment/daftar-api   cpu: 109%/50%   1         5         5          3m15s
11:37:35 daftar-api   Deployment/daftar-api   cpu: 89%/50%    1         5         5          3m30s
11:37:50 daftar-api   Deployment/daftar-api   cpu: 106%/50%   1         5         5          3m45s
11:38:05 daftar-api   Deployment/daftar-api   cpu: 99%/50%    1         5         5          4m
11:38:20 daftar-api   Deployment/daftar-api   cpu: 98%/50%    1         5         5          4m15s
11:38:35 daftar-api   Deployment/daftar-api   cpu: 105%/50%   1         5         5          4m30s
11:38:50 daftar-api   Deployment/daftar-api   cpu: 96%/50%    1         5         5          4m45s
11:39:05 daftar-api   Deployment/daftar-api   cpu: 74%/50%    1         5         5          5m
11:39:20 daftar-api   Deployment/daftar-api   cpu: 1%/50%     1         5         5          5m15s
11:44:06 daftar-api   Deployment/daftar-api   cpu: 1%/50%     1         5         5          10m
11:44:21 daftar-api   Deployment/daftar-api   cpu: 1%/50%     1         5         1          10m

# Step 15: the facts
$ node toolkit/facts.js c6.p3
c6.p3.cpu_request_m    = 100
c6.p3.first_scale_up_s = 41
c6.p3.max_replicas     = 5
c6.p3.peak_cpu_percent = 460
c6.p3.samples          = [{"t_s":0,"replicas":1,"cpu_percent":1},{"t_s":5,"replicas":1,"cpu_percent":1},{"t_s":10,"replicas":1,"cpu_percent":1},{"t_s":15,"replicas":1,"cpu_percent":1},{"t_s":21,"replicas":1,"cpu_percent":1},{"t_s":26,"replicas":1,"cpu_percent":183},{"t_s":31,"replicas":1,"cpu_percent":183},{"t_s":36,"replicas":1,"cpu_percent":183},{"t_s":41,"replicas":4,"cpu_percent":460},{"t_s":46,"replicas":4,"cpu_percent":460},{"t_s":51,"replicas":4,"cpu_percent":460},{"t_s":56,"replicas":5,"cpu_percent":119},{"t_s":62,"replicas":5,"cpu_percent":119},{"t_s":67,"replicas":5,"cpu_percent":119},{"t_s":72,"replicas":5,"cpu_percent":114},{"t_s":77,"replicas":5,"cpu_percent":114},{"t_s":82,"replicas":5,"cpu_percent":114},{"t_s":87,"replicas":5,"cpu_percent":103},{"t_s":92,"replicas":5,"cpu_percent":103},{"t_s":97,"replicas":5,"cpu_percent":103},{"t_s":103,"replicas":5,"cpu_percent":109},{"t_s":108,"replicas":5,"cpu_percent":109},{"t_s":113,"replicas":5,"cpu_percent":109},{"t_s":118,"replicas":5,"cpu_percent":89},{"t_s":123,"replicas":5,"cpu_percent":89},{"t_s":128,"replicas":5,"cpu_percent":106},{"t_s":133,"replicas":5,"cpu_percent":106},{"t_s":139,"replicas":5,"cpu_percent":106},{"t_s":144,"replicas":5,"cpu_percent":99},{"t_s":149,"replicas":5,"cpu_percent":99},{"t_s":154,"replicas":5,"cpu_percent":99},{"t_s":159,"replicas":5,"cpu_percent":98},{"t_s":164,"replicas":5,"cpu_percent":98},{"t_s":169,"replicas":5,"cpu_percent":98},{"t_s":174,"replicas":5,"cpu_percent":105},{"t_s":180,"replicas":5,"cpu_percent":105},{"t_s":185,"replicas":5,"cpu_percent":105},{"t_s":190,"replicas":5,"cpu_percent":96},{"t_s":195,"replicas":5,"cpu_percent":96},{"t_s":200,"replicas":5,"cpu_percent":96},{"t_s":205,"replicas":5,"cpu_percent":74},{"t_s":210,"replicas":5,"cpu_percent":74},{"t_s":215,"replicas":5,"cpu_percent":74},{"t_s":220,"replicas":5,"cpu_percent":1},{"t_s":225,"replicas":5,"cpu_percent":1},{"t_s":230,"replicas":5,"cpu_percent":1},{"t_s":235,"replicas":5,"cpu_percent":1},{"t_s":240,"replicas":5,"cpu_percent":1},{"t_s":246,"replicas":5,"cpu_percent":1},{"t_s":251,"replicas":5,"cpu_percent":1},{"t_s":256,"replicas":5,"cpu_percent":1},{"t_s":261,"replicas":5,"cpu_percent":1},{"t_s":266,"replicas":5,"cpu_percent":1},{"t_s":271,"replicas":5,"cpu_percent":1},{"t_s":276,"replicas":5,"cpu_percent":1},{"t_s":281,"replicas":5,"cpu_percent":1},{"t_s":286,"replicas":5,"cpu_percent":1},{"t_s":291,"replicas":5,"cpu_percent":1},{"t_s":296,"replicas":5,"cpu_percent":1},{"t_s":301,"replicas":5,"cpu_percent":1},{"t_s":306,"replicas":5,"cpu_percent":1},{"t_s":311,"replicas":5,"cpu_percent":1},{"t_s":316,"replicas":5,"cpu_percent":1},{"t_s":321,"replicas":5,"cpu_percent":1},{"t_s":326,"replicas":5,"cpu_percent":1},{"t_s":331,"replicas":5,"cpu_percent":1},{"t_s":336,"replicas":5,"cpu_percent":1},{"t_s":342,"replicas":5,"cpu_percent":1},{"t_s":347,"replicas":5,"cpu_percent":1},{"t_s":352,"replicas":5,"cpu_percent":1},{"t_s":357,"replicas":5,"cpu_percent":1},{"t_s":362,"replicas":5,"cpu_percent":1},{"t_s":367,"replicas":5,"cpu_percent":1},{"t_s":372,"replicas":5,"cpu_percent":1},{"t_s":377,"replicas":5,"cpu_percent":1},{"t_s":382,"replicas":5,"cpu_percent":1},{"t_s":387,"replicas":5,"cpu_percent":1},{"t_s":392,"replicas":5,"cpu_percent":1},{"t_s":397,"replicas":5,"cpu_percent":1},{"t_s":402,"replicas":5,"cpu_percent":1},{"t_s":407,"replicas":5,"cpu_percent":1},{"t_s":412,"replicas":5,"cpu_percent":1},{"t_s":417,"replicas":5,"cpu_percent":1},{"t_s":422,"replicas":5,"cpu_percent":1},{"t_s":427,"replicas":5,"cpu_percent":1},{"t_s":432,"replicas":5,"cpu_percent":1},{"t_s":438,"replicas":5,"cpu_percent":1},{"t_s":443,"replicas":5,"cpu_percent":1},{"t_s":448,"replicas":5,"cpu_percent":1},{"t_s":453,"replicas":5,"cpu_percent":1},{"t_s":458,"replicas":5,"cpu_percent":1},{"t_s":463,"replicas":5,"cpu_percent":1},{"t_s":468,"replicas":5,"cpu_percent":1},{"t_s":473,"replicas":5,"cpu_percent":1},{"t_s":478,"replicas":5,"cpu_percent":1},{"t_s":483,"replicas":5,"cpu_percent":1},{"t_s":488,"replicas":5,"cpu_percent":1},{"t_s":493,"replicas":5,"cpu_percent":1},{"t_s":498,"replicas":5,"cpu_percent":1},{"t_s":503,"replicas":5,"cpu_percent":1},{"t_s":508,"replicas":5,"cpu_percent":1},{"t_s":513,"replicas":5,"cpu_percent":1},{"t_s":518,"replicas":1,"cpu_percent":1}]
c6.p3.scale_down_s     = 333
c6.p3.target_percent   = 50

# Step 16: the test passes
$ node --test challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs
▶ files
  ✔ deployment.yaml: a CPU request from 50m to 500m and a CPU limit (2.418002ms)
  ✔ hpa.yaml: minReplicas 1, maxReplicas 5, averageUtilization 50 (0.423794ms)
  ✔ metrics-server/components-v0.9.1.yaml: the v0.9.1 Deployment (2.251767ms)
✔ files (6.051125ms)
▶ facts
  ✔ the CPU request was recorded (0.26525ms)
  ✔ the HPA scaled above 1 and at most to 5 (0.160917ms)
  ✔ the first scale-up time is a number (0.131745ms)
✔ facts (0.839126ms)
ℹ tests 6
ℹ suites 2
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 94.928342
```
