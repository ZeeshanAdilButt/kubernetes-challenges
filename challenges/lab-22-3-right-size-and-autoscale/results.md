# Lab 22.3: right-size and autoscale: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: The reference deployment.yaml has numbers from sample facts, so the script rewrote its resources with the rule applied to the numbers this run measured. hpa.yaml is the reference file. Now in the course (2026-12-14): reference/deployment.yaml and reference/facts-sample.json hold the numbers this run measured (23 Mi, 208m, so memory 128Mi, CPU request 210m, limit 420m). The command `node toolkit/facts.js l22.3.measured` printed `no facts named ...` in the log below, because the fact names have an underscore; the README, measure.mjs and the spec now say `node toolkit/facts.js l22.3`.

Key numbers: Measured on the runner: highest working set 23 Mi, 95th percentile CPU 208 m at 10 requests a second. By the rule: memory 128Mi for request and limit (the floor), CPU request 210m, limit 420m. The rush (6000 requests) took the HPA from 2 to 4 replicas, first scale-up after 47 s, peak 116 percent of the request, 4 replicas still there 60 s after the load, 0 failed requests, 0 restarts, 0 OOMKilled. The test passes (7 of 7).

```text
Before the lab: the cluster and the image
==================================================================

$ node toolkit/cluster.mjs delete kc-c22
cluster.mjs: no cluster kc-c22, nothing to delete

$ node toolkit/cluster.mjs create kc-c22
cluster.mjs: creating kc-c22 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c22-control-plane is Ready
cluster.mjs: current context is now kind-kc-c22
cluster.mjs: done in 50 s

$ kubectl config current-context
kind-kc-c22

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.4s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 46.14MB / 50.91MB 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.2s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.7s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.4s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 8.0s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 1.0s done
#9 writing image sha256:ae68e890396f113a812c1c185a16d7e2dc040ef30ec2e67ef28b0c2257328023 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 1.0s

$ kind load docker-image daftar-api:1.0.0 --name kc-c22
Image: "daftar-api:1.0.0" with ID "sha256:ae68e890396f113a812c1c185a16d7e2dc040ef30ec2e67ef28b0c2257328023" not yet present on node "kc-c22-control-plane", loading...


==================================================================
The starter: Pods that cannot be placed
==================================================================

# Run the test, apply the starter and read why its Pods do not start
$ node --test challenges/lab-22-3-right-size-and-autoscale/test.mjs
context guard: ok (kind-kc-c22)
✖ memory request equals the limit, and follows the rule from your measured peak (3.400416ms)
✖ CPU request follows the rule from your measured 95th percentile, and the limit is twice it (0.553859ms)
✖ hpa.yaml: autoscaling/v2 for daftar-api, 2 to 6, CPU at 60 percent, scale-down window 600 s (0.208029ms)
✔ live: the context guard passes (42.940013ms)
✖ live: the cluster ran the CPU request your file says (1.868173ms)
✖ live: the rush scaled daftar-api above its floor, and not above 6 (0.348274ms)
✖ live: 0 failed requests, 0 restarts, no OOMKilled container (0.297737ms)
ℹ tests 7
ℹ suites 0
ℹ pass 1
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 146.312362

✖ failing tests:

test at challenges/lab-22-3-right-size-and-autoscale/test.mjs:49:1
✖ memory request equals the limit, and follows the rule from your measured peak (3.400416ms)
  AssertionError [ERR_ASSERTION]: l22.3.measured_peak_mem_mi and l22.3.measured_p95_cpu_m are missing: run measure.mjs first
      at measured (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:43:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:51:26)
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

test at challenges/lab-22-3-right-size-and-autoscale/test.mjs:58:1
✖ CPU request follows the rule from your measured 95th percentile, and the limit is twice it (0.553859ms)
  AssertionError [ERR_ASSERTION]: l22.3.measured_peak_mem_mi and l22.3.measured_p95_cpu_m are missing: run measure.mjs first
      at measured (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:43:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:60:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-22-3-right-size-and-autoscale/test.mjs:67:1
✖ hpa.yaml: autoscaling/v2 for daftar-api, 2 to 6, CPU at 60 percent, scale-down window 600 s (0.208029ms)
  AssertionError [ERR_ASSERTION]: hpa.yaml does not exist yet: write it in the lab folder
      at readDoc (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:68:13)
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

test at challenges/lab-22-3-right-size-and-autoscale/test.mjs:95:1
✖ live: the cluster ran the CPU request your file says (1.868173ms)
  AssertionError [ERR_ASSERTION]: l22.3.cpu_request_m is missing: run node challenges/lab-22-3-right-size-and-autoscale/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:87:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:97:15)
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

test at challenges/lab-22-3-right-size-and-autoscale/test.mjs:101:1
✖ live: the rush scaled daftar-api above its floor, and not above 6 (0.348274ms)
  AssertionError [ERR_ASSERTION]: l22.3.max_replicas is missing: run node challenges/lab-22-3-right-size-and-autoscale/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:87:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:102:15)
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

test at challenges/lab-22-3-right-size-and-autoscale/test.mjs:109:1
✖ live: 0 failed requests, 0 restarts, no OOMKilled container (0.297737ms)
  AssertionError [ERR_ASSERTION]: l22.3.failed_requests is missing: run node challenges/lab-22-3-right-size-and-autoscale/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:87:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-3-right-size-and-autoscale/test.mjs:110:18)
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

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-3-right-size-and-autoscale/deployment.yaml -f challenges/lab-22-3-right-size-and-autoscale/service.yaml
deployment.apps/daftar-api created
service/daftar-api created

$ kubectl get pods -l app=daftar-api
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-6648f5c86c-lcqgs   0/1     Pending   0          5s
daftar-api-6648f5c86c-r5d2p   0/1     Pending   0          5s

$ kubectl describe pod -l app=daftar-api | tail -n 12
  PodScheduled   False 
Volumes:
  kube-api-access-54d7l:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Guaranteed
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s


==================================================================
Measure
==================================================================

$ node challenges/lab-22-3-right-size-and-autoscale/install-metrics-server.mjs
context kind-kc-c22: ok
applying metrics-server/components-v0.9.1.yaml
added --kubelet-insecure-tls to the arguments (kind only)
metrics-server is rolled out; waiting for kubectl top nodes
kubectl top nodes answered after 5 s
NAME                   CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)   
kc-c22-control-plane   310m         15%      574Mi           7%

$ kubectl top nodes
NAME                   CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)   
kc-c22-control-plane   310m         15%      574Mi           7%          

# measure.mjs: one copy under steady load for 180 s
$ node challenges/lab-22-3-right-size-and-autoscale/measure.mjs
context kind-kc-c22: ok
measuring one copy under steady load for 180 s, a sample every 15 s
t  30 s   cpu 208m   memory 17Mi
t  45 s   cpu 208m   memory 17Mi
t  60 s   cpu 207m   memory 19Mi
t  75 s   cpu 207m   memory 19Mi
t  91 s   cpu 205m   memory 20Mi
t 106 s   cpu 204m   memory 22Mi
t 121 s   cpu 204m   memory 22Mi
t 136 s   cpu 202m   memory 23Mi
t 151 s   cpu 200m   memory 23Mi
t 166 s   cpu 200m   memory 23Mi
t 181 s   cpu 201m   memory 23Mi
t 196 s   cpu 92m   memory 23Mi
highest working set: 23 Mi
CPU 95th percentile: 208 m
facts written: node toolkit/facts.js l22.3.measured

$ node toolkit/facts.js l22.3.measured
no facts named l22.3.measured.* in facts.json yet
(exit 1)


==================================================================
Size by the rule, write the HPA, run the rush
==================================================================

# The rule, applied to the two measured numbers (peak memory x 1.25, 95th percentile CPU rounded up to 10m)
# The reference deployment.yaml and hpa.yaml are laid over the starter; deployment.yaml's resources are then rewritten with this run's numbers
$ cp challenges/lab-22-3-right-size-and-autoscale/reference/deployment.yaml challenges/lab-22-3-right-size-and-autoscale/deployment.yaml   (the reference fix of this file)

$ cp challenges/lab-22-3-right-size-and-autoscale/reference/hpa.yaml challenges/lab-22-3-right-size-and-autoscale/hpa.yaml   (the reference fix of this file)

$ node ./size.tmp.mjs
measured peak 23 Mi, 95th percentile 208m  ->  memory 128Mi request and limit, CPU request 210m, CPU limit 420m

$ git diff -- challenges/lab-22-3-right-size-and-autoscale/deployment.yaml
diff --git a/challenges/lab-22-3-right-size-and-autoscale/deployment.yaml b/challenges/lab-22-3-right-size-and-autoscale/deployment.yaml
index 34368ce..63b3834 100644
--- a/challenges/lab-22-3-right-size-and-autoscale/deployment.yaml
+++ b/challenges/lab-22-3-right-size-and-autoscale/deployment.yaml
@@ -1,5 +1,7 @@
-# daftar-api for the sale rush. The resources were copied from the old server's spec sheet.
-# Measure first (measure.mjs), then size them by the rule in the README.
+# Reference answer for lab 22.3. The numbers follow the rule from the SAMPLE measured facts in
+# reference/facts-sample.json (peak 101 Mi, 95th percentile 43m): memory max(128, ceil(101 x 1.25))
+# = 128Mi for request and limit, CPU max(50, ceil10(43)) = 50m, limit 100m. No reference run exists
+# yet; the reference run replaces these values with the ones its own facts give.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -35,8 +37,8 @@ spec:
               port: 8080
           resources:
             requests:
-              cpu: "64"
-              memory: 64Gi
+              cpu: 210m
+              memory: 128Mi
             limits:
-              cpu: "64"
-              memory: 64Gi
+              cpu: 420m
+              memory: 128Mi

$ cat challenges/lab-22-3-right-size-and-autoscale/hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: daftar-api
  labels:
    kc.lab: "22.3"
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: daftar-api
  minReplicas: 2
  maxReplicas: 6
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 600

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-3-right-size-and-autoscale/deployment.yaml -f challenges/lab-22-3-right-size-and-autoscale/hpa.yaml
deployment.apps/daftar-api configured
horizontalpodautoscaler.autoscaling/daftar-api created

$ kubectl rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl get pods -l app=daftar-api
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-54d784cf45-ffz7f   1/1     Running   0          1s
daftar-api-54d784cf45-kltdb   1/1     Running   0          3s

# A wait added: the HPA shows a CPU percentage (metrics for the new Pods take a minute)
$ kubectl get hpa daftar-api
NAME         REFERENCE               TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
daftar-api   Deployment/daftar-api   cpu: 0%/60%   2         6         2          33s

# Terminal 2: kubectl get hpa daftar-api --watch, in the background, with the time of each line
# run.mjs: the rush (about 6 to 8 minutes)
$ node challenges/lab-22-3-right-size-and-autoscale/run.mjs
context kind-kc-c22: ok
requests cpu 210m memory 128Mi, limits cpu 420m memory 128Mi
HPA: 2 to 6, target 60%, scale-down window 600 s
rush: GET /burn?ms=20 at 25 a second for 240 s, a sample every 5 s
t   0 s   replicas 2   cpu 0%   restarts 0
t   5 s   replicas 2   cpu 0%   restarts 0
t  10 s   replicas 2   cpu 0%   restarts 0
t  16 s   replicas 2   cpu 21%   restarts 0
t  21 s   replicas 2   cpu 21%   restarts 0
t  26 s   replicas 2   cpu 21%   restarts 0
t  31 s   replicas 2   cpu 116%   restarts 0
t  36 s   replicas 2   cpu 116%   restarts 0
t  41 s   replicas 2   cpu 116%   restarts 0
t  47 s   replicas 4   cpu 105%   restarts 0
t  52 s   replicas 4   cpu 105%   restarts 0
t  57 s   replicas 4   cpu 60%   restarts 0
t  62 s   replicas 4   cpu 60%   restarts 0
t  67 s   replicas 4   cpu 60%   restarts 0
t  73 s   replicas 4   cpu 60%   restarts 0
t  78 s   replicas 4   cpu 60%   restarts 0
t  83 s   replicas 4   cpu 60%   restarts 0
t  88 s   replicas 4   cpu 60%   restarts 0
t  93 s   replicas 4   cpu 60%   restarts 0
t  99 s   replicas 4   cpu 60%   restarts 0
t 104 s   replicas 4   cpu 56%   restarts 0
t 109 s   replicas 4   cpu 56%   restarts 0
t 114 s   replicas 4   cpu 56%   restarts 0
t 119 s   replicas 4   cpu 62%   restarts 0
t 125 s   replicas 4   cpu 62%   restarts 0
t 130 s   replicas 4   cpu 62%   restarts 0
t 135 s   replicas 4   cpu 58%   restarts 0
t 140 s   replicas 4   cpu 58%   restarts 0
t 145 s   replicas 4   cpu 58%   restarts 0
t 151 s   replicas 4   cpu 57%   restarts 0
t 156 s   replicas 4   cpu 57%   restarts 0
t 161 s   replicas 4   cpu 57%   restarts 0
t 166 s   replicas 4   cpu 61%   restarts 0
t 171 s   replicas 4   cpu 61%   restarts 0
t 176 s   replicas 4   cpu 61%   restarts 0
t 182 s   replicas 4   cpu 57%   restarts 0
t 187 s   replicas 4   cpu 57%   restarts 0
t 192 s   replicas 4   cpu 60%   restarts 0
t 197 s   replicas 4   cpu 60%   restarts 0
t 202 s   replicas 4   cpu 60%   restarts 0
t 208 s   replicas 4   cpu 58%   restarts 0
t 213 s   replicas 4   cpu 58%   restarts 0
t 218 s   replicas 4   cpu 58%   restarts 0
t 223 s   replicas 4   cpu 59%   restarts 0
t 228 s   replicas 4   cpu 59%   restarts 0
t 234 s   replicas 4   cpu 59%   restarts 0
t 239 s   replicas 4   cpu 56%   restarts 0
t 244 s   replicas 4   cpu 56%   restarts 0
 220 s: sent 5500   failed 0
 230 s: sent 5750   failed 0
sent 6000   ok 6000   failed 0
failures by kind: refused 0, reset 0, timeout 0, 5xx 0, other 0
load ended; reading the replicas again in 60 s
replicas 60 s after the load: 4
facts written: node toolkit/facts.js l22.3

kubectl get hpa daftar-api --watch, as it ran in terminal 2:
12:16:05 NAME         REFERENCE               TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
12:16:05 daftar-api   Deployment/daftar-api   cpu: 0%/60%   2         6         2          33s
12:16:18 daftar-api   Deployment/daftar-api   cpu: 21%/60%   2         6         2          46s
12:16:33 daftar-api   Deployment/daftar-api   cpu: 116%/60%   2         6         2          61s
12:16:48 daftar-api   Deployment/daftar-api   cpu: 105%/60%   2         6         4          76s
12:17:03 daftar-api   Deployment/daftar-api   cpu: 60%/60%    2         6         4          91s
12:17:48 daftar-api   Deployment/daftar-api   cpu: 56%/60%    2         6         4          2m16s
12:18:03 daftar-api   Deployment/daftar-api   cpu: 62%/60%    2         6         4          2m31s
12:18:18 daftar-api   Deployment/daftar-api   cpu: 58%/60%    2         6         4          2m46s
12:18:33 daftar-api   Deployment/daftar-api   cpu: 57%/60%    2         6         4          3m1s
12:18:48 daftar-api   Deployment/daftar-api   cpu: 61%/60%    2         6         4          3m16s
12:19:03 daftar-api   Deployment/daftar-api   cpu: 57%/60%    2         6         4          3m31s
12:19:18 daftar-api   Deployment/daftar-api   cpu: 60%/60%    2         6         4          3m46s
12:19:33 daftar-api   Deployment/daftar-api   cpu: 58%/60%    2         6         4          4m1s
12:19:48 daftar-api   Deployment/daftar-api   cpu: 59%/60%    2         6         4          4m16s
12:20:03 daftar-api   Deployment/daftar-api   cpu: 56%/60%    2         6         4          4m31s
12:20:18 daftar-api   Deployment/daftar-api   cpu: 58%/60%    2         6         4          4m46s
12:20:33 daftar-api   Deployment/daftar-api   cpu: 4%/60%     2         6         4          5m1s
12:20:48 daftar-api   Deployment/daftar-api   cpu: 0%/60%     2         6         4          5m16s

$ kubectl get pods -l app=daftar-api
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-54d784cf45-ffz7f   1/1     Running   0          5m36s
daftar-api-54d784cf45-jw7xp   1/1     Running   0          4m37s
daftar-api-54d784cf45-kltdb   1/1     Running   0          5m38s
daftar-api-54d784cf45-vjjs4   1/1     Running   0          4m37s

$ kubectl get hpa daftar-api
NAME         REFERENCE               TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
daftar-api   Deployment/daftar-api   cpu: 0%/60%   2         6         4          5m38s

$ node toolkit/facts.js l22.3
l22.3.cpu_limit_m             = 420
l22.3.cpu_request_m           = 210
l22.3.failed_requests         = 0
l22.3.first_scale_up_s        = 47
l22.3.max_replicas            = 4
l22.3.max_replicas_spec       = 6
l22.3.measure_rate_per_s      = 10
l22.3.measure_samples         = [{"t_s":30,"cpu_m":208,"mem_mi":17},{"t_s":45,"cpu_m":208,"mem_mi":17},{"t_s":60,"cpu_m":207,"mem_mi":19},{"t_s":75,"cpu_m":207,"mem_mi":19},{"t_s":91,"cpu_m":205,"mem_mi":20},{"t_s":106,"cpu_m":204,"mem_mi":22},{"t_s":121,"cpu_m":204,"mem_mi":22},{"t_s":136,"cpu_m":202,"mem_mi":23},{"t_s":151,"cpu_m":200,"mem_mi":23},{"t_s":166,"cpu_m":200,"mem_mi":23},{"t_s":181,"cpu_m":201,"mem_mi":23},{"t_s":196,"cpu_m":92,"mem_mi":23}]
l22.3.measured_p95_cpu_m      = 208
l22.3.measured_peak_mem_mi    = 23
l22.3.mem_limit_mi            = 128
l22.3.mem_request_mi          = 128
l22.3.min_replicas            = 2
l22.3.oomkilled_count         = 0
l22.3.peak_cpu_percent        = 116
l22.3.replicas_after_load_60s = 4
l22.3.restarts_count          = 0
l22.3.samples                 = [{"t_s":0,"replicas":2,"cpu_percent":0,"restarts":0,"oomkilled":0},{"t_s":5,"replicas":2,"cpu_percent":0,"restarts":0,"oomkilled":0},{"t_s":10,"replicas":2,"cpu_percent":0,"restarts":0,"oomkilled":0},{"t_s":16,"replicas":2,"cpu_percent":21,"restarts":0,"oomkilled":0},{"t_s":21,"replicas":2,"cpu_percent":21,"restarts":0,"oomkilled":0},{"t_s":26,"replicas":2,"cpu_percent":21,"restarts":0,"oomkilled":0},{"t_s":31,"replicas":2,"cpu_percent":116,"restarts":0,"oomkilled":0},{"t_s":36,"replicas":2,"cpu_percent":116,"restarts":0,"oomkilled":0},{"t_s":41,"replicas":2,"cpu_percent":116,"restarts":0,"oomkilled":0},{"t_s":47,"replicas":4,"cpu_percent":105,"restarts":0,"oomkilled":0},{"t_s":52,"replicas":4,"cpu_percent":105,"restarts":0,"oomkilled":0},{"t_s":57,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":62,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":67,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":73,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":78,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":83,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":88,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":93,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":99,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":104,"replicas":4,"cpu_percent":56,"restarts":0,"oomkilled":0},{"t_s":109,"replicas":4,"cpu_percent":56,"restarts":0,"oomkilled":0},{"t_s":114,"replicas":4,"cpu_percent":56,"restarts":0,"oomkilled":0},{"t_s":119,"replicas":4,"cpu_percent":62,"restarts":0,"oomkilled":0},{"t_s":125,"replicas":4,"cpu_percent":62,"restarts":0,"oomkilled":0},{"t_s":130,"replicas":4,"cpu_percent":62,"restarts":0,"oomkilled":0},{"t_s":135,"replicas":4,"cpu_percent":58,"restarts":0,"oomkilled":0},{"t_s":140,"replicas":4,"cpu_percent":58,"restarts":0,"oomkilled":0},{"t_s":145,"replicas":4,"cpu_percent":58,"restarts":0,"oomkilled":0},{"t_s":151,"replicas":4,"cpu_percent":57,"restarts":0,"oomkilled":0},{"t_s":156,"replicas":4,"cpu_percent":57,"restarts":0,"oomkilled":0},{"t_s":161,"replicas":4,"cpu_percent":57,"restarts":0,"oomkilled":0},{"t_s":166,"replicas":4,"cpu_percent":61,"restarts":0,"oomkilled":0},{"t_s":171,"replicas":4,"cpu_percent":61,"restarts":0,"oomkilled":0},{"t_s":176,"replicas":4,"cpu_percent":61,"restarts":0,"oomkilled":0},{"t_s":182,"replicas":4,"cpu_percent":57,"restarts":0,"oomkilled":0},{"t_s":187,"replicas":4,"cpu_percent":57,"restarts":0,"oomkilled":0},{"t_s":192,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":197,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":202,"replicas":4,"cpu_percent":60,"restarts":0,"oomkilled":0},{"t_s":208,"replicas":4,"cpu_percent":58,"restarts":0,"oomkilled":0},{"t_s":213,"replicas":4,"cpu_percent":58,"restarts":0,"oomkilled":0},{"t_s":218,"replicas":4,"cpu_percent":58,"restarts":0,"oomkilled":0},{"t_s":223,"replicas":4,"cpu_percent":59,"restarts":0,"oomkilled":0},{"t_s":228,"replicas":4,"cpu_percent":59,"restarts":0,"oomkilled":0},{"t_s":234,"replicas":4,"cpu_percent":59,"restarts":0,"oomkilled":0},{"t_s":239,"replicas":4,"cpu_percent":56,"restarts":0,"oomkilled":0},{"t_s":244,"replicas":4,"cpu_percent":56,"restarts":0,"oomkilled":0}]
l22.3.scale_down_window_s     = 600
l22.3.target_percent          = 60
l22.3.total_requests          = 6000

$ cat challenges/lab-22-3-right-size-and-autoscale/results.md
# Lab 22.3 results

Written by run.mjs on 2026-12-14T12:21:10.468Z: your own run, not the reference run.

```text
context kind-kc-c22: ok
requests cpu 210m memory 128Mi, limits cpu 420m memory 128Mi
HPA: 2 to 6, target 60%, scale-down window 600 s
rush: GET /burn?ms=20 at 25 a second for 240 s, a sample every 5 s
t   0 s   replicas 2   cpu 0%   restarts 0
t   5 s   replicas 2   cpu 0%   restarts 0
t  10 s   replicas 2   cpu 0%   restarts 0
t  16 s   replicas 2   cpu 21%   restarts 0
t  21 s   replicas 2   cpu 21%   restarts 0
t  26 s   replicas 2   cpu 21%   restarts 0
t  31 s   replicas 2   cpu 116%   restarts 0
t  36 s   replicas 2   cpu 116%   restarts 0
t  41 s   replicas 2   cpu 116%   restarts 0
t  47 s   replicas 4   cpu 105%   restarts 0
t  52 s   replicas 4   cpu 105%   restarts 0
t  57 s   replicas 4   cpu 60%   restarts 0
t  62 s   replicas 4   cpu 60%   restarts 0
t  67 s   replicas 4   cpu 60%   restarts 0
t  73 s   replicas 4   cpu 60%   restarts 0
t  78 s   replicas 4   cpu 60%   restarts 0
t  83 s   replicas 4   cpu 60%   restarts 0
t  88 s   replicas 4   cpu 60%   restarts 0
t  93 s   replicas 4   cpu 60%   restarts 0
t  99 s   replicas 4   cpu 60%   restarts 0
t 104 s   replicas 4   cpu 56%   restarts 0
t 109 s   replicas 4   cpu 56%   restarts 0
t 114 s   replicas 4   cpu 56%   restarts 0
t 119 s   replicas 4   cpu 62%   restarts 0
t 125 s   replicas 4   cpu 62%   restarts 0
t 130 s   replicas 4   cpu 62%   restarts 0
t 135 s   replicas 4   cpu 58%   restarts 0
t 140 s   replicas 4   cpu 58%   restarts 0
t 145 s   replicas 4   cpu 58%   restarts 0
t 151 s   replicas 4   cpu 57%   restarts 0
t 156 s   replicas 4   cpu 57%   restarts 0
t 161 s   replicas 4   cpu 57%   restarts 0
t 166 s   replicas 4   cpu 61%   restarts 0
t 171 s   replicas 4   cpu 61%   restarts 0
t 176 s   replicas 4   cpu 61%   restarts 0
t 182 s   replicas 4   cpu 57%   restarts 0
t 187 s   replicas 4   cpu 57%   restarts 0
t 192 s   replicas 4   cpu 60%   restarts 0
t 197 s   replicas 4   cpu 60%   restarts 0
t 202 s   replicas 4   cpu 60%   restarts 0
t 208 s   replicas 4   cpu 58%   restarts 0
t 213 s   replicas 4   cpu 58%   restarts 0
t 218 s   replicas 4   cpu 58%   restarts 0
t 223 s   replicas 4   cpu 59%   restarts 0
t 228 s   replicas 4   cpu 59%   restarts 0
t 234 s   replicas 4   cpu 59%   restarts 0
t 239 s   replicas 4   cpu 56%   restarts 0
t 244 s   replicas 4   cpu 56%   restarts 0
 220 s: sent 5500   failed 0
 230 s: sent 5750   failed 0
sent 6000   ok 6000   failed 0
failures by kind: refused 0, reset 0, timeout 0, 5xx 0, other 0
load ended; reading the replicas again in 60 s
replicas 60 s after the load: 4
facts written: node toolkit/facts.js l22.3
```


==================================================================
Test, commit, facts.json
==================================================================

$ node --test challenges/lab-22-3-right-size-and-autoscale/test.mjs
context guard: ok (kind-kc-c22)
✔ memory request equals the limit, and follows the rule from your measured peak (2.737806ms)
✔ CPU request follows the rule from your measured 95th percentile, and the limit is twice it (0.825013ms)
✔ hpa.yaml: autoscaling/v2 for daftar-api, 2 to 6, CPU at 60 percent, scale-down window 600 s (1.789463ms)
✔ live: the context guard passes (37.619396ms)
✔ live: the cluster ran the CPU request your file says (0.590998ms)
✔ live: the rush scaled daftar-api above its floor, and not above 6 (0.660411ms)
ℹ replicas 60 s after the load: 4 (with a 600 s window they should still be at the peak)
✔ live: 0 failed requests, 0 restarts, no OOMKilled container (0.350467ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 129.914855

$ git add challenges/lab-22-3-right-size-and-autoscale facts.json

$ git commit -m "Lab 22.3: right-size and autoscale"
[main a9f46da] Lab 22.3: right-size and autoscale
 6 files changed, 491 insertions(+), 57 deletions(-)
 rename challenges/lab-22-3-right-size-and-autoscale/{reference => }/hpa.yaml (100%)
 delete mode 100644 challenges/lab-22-3-right-size-and-autoscale/reference/deployment.yaml
 delete mode 100644 challenges/lab-22-3-right-size-and-autoscale/reference/facts-sample.json
 create mode 100644 facts.json
```
