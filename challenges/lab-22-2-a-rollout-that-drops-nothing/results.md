# Lab 22.2: a rollout that drops nothing: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: No fix of the lab was needed beyond the reference answer. run.mjs waits for the rollback, so it ran in the background and the script typed `kubectl rollout undo` in a second step when it printed that the release is stuck.

Key numbers: Three rollouts under load failed 0 requests (median 0, about 1800 requests per trial), no Pod restarted, an old Pod took 6 s from Terminating to gone, and one rollout took 27.9 s. The never-ready 2.0.0 was reported by the 60 s progress deadline after 60.3 s, then undone with 0 failed requests (3552 requests during the bad release). Final revision 6. The test passes (8 of 8).

```text
Before the lab: the cluster, the image and cloud-provider-kind
==================================================================

$ node toolkit/cluster.mjs delete kc-c22
cluster.mjs: no cluster kc-c22, nothing to delete

$ node toolkit/cluster.mjs create kc-c22
cluster.mjs: creating kc-c22 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c22-control-plane is Ready
cluster.mjs: current context is now kind-kc-c22
cluster.mjs: done in 47 s

$ kubectl config current-context
kind-kc-c22

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 ...

#3 [auth] library/node:pull token for registry-1.docker.io
#3 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.9s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 0.0s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 3.15MB / 50.91MB 0.2s
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 12.58MB / 50.91MB 0.3s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 25.17MB / 50.91MB 0.4s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 36.70MB / 50.91MB 0.5s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.7s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.9s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.7s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.1s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.8s done
#9 writing image sha256:7455895eed026153d5c0a7c2342719d4b24c92cd0da647d1242e6bb04b635bfd done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.8s

$ kind load docker-image daftar-api:1.0.0 --name kc-c22
Image: "daftar-api:1.0.0" with ID "sha256:7455895eed026153d5c0a7c2342719d4b24c92cd0da647d1242e6bb04b635bfd" not yet present on node "kc-c22-control-plane", loading...

$ sudo cloud-provider-kind   (in the background, log kept)


==================================================================
The starter
==================================================================

# Run the test first, so you see every line that fails
$ node --test challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs
context guard: ok (kind-kc-c22)
✔ replicas is 4, and requests and limits for cpu and memory are written (6.233375ms)
✖ the readiness probe asks /ready on 8080, and no liveness probe asks /ready (2.484722ms)
✖ the rollout limits keep 4 ready Pods and add at least 1 (0.865267ms)
✖ an old Pod waits in a preStop hook, inside a longer grace period (0.881216ms)
✖ a stuck rollout is reported within 120 seconds (0.816555ms)
✖ live: three rollouts under load failed 0 requests (median), and no Pod restarted (0.619227ms)
✖ live: the bad release was reported by the deadline, never ready, and undone with 0 failed requests (0.329516ms)
✔ live: the cluster runs the good release, and the history shows 2.0.0 never ready (219.209244ms)
ℹ the cluster did not answer; the facts above were checked
ℹ tests 8
ℹ suites 0
ℹ pass 2
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 483.034256

✖ failing tests:

test at challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:65:1
✖ the readiness probe asks /ready on 8080, and no liveness probe asks /ready (2.484722ms)
  AssertionError [ERR_ASSERTION]: the liveness probe asks /ready: new Pods restart while they warm up (chapter 6.2)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:67:10)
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

test at challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:73:1
✖ the rollout limits keep 4 ready Pods and add at least 1 (0.865267ms)
  AssertionError [ERR_ASSERTION]: strategy.rollingUpdate.maxSurge and maxUnavailable are not written: with 4 replicas the default 25% still lets 1 Pod go (chapter 6.3)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:78:10)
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

test at challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:84:1
✖ an old Pod waits in a preStop hook, inside a longer grace period (0.881216ms)
  AssertionError [ERR_ASSERTION]: lifecycle.preStop should wait 3 s or more before SIGTERM: the endpoint removal and SIGTERM start together (chapter 6.4)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:87:10)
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

test at challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:93:1
✖ a stuck rollout is reported within 120 seconds (0.816555ms)
  AssertionError [ERR_ASSERTION]: progressDeadlineSeconds is not written: the default of 600 s reports a stuck release after ten minutes (chapter 6.3)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:96:10)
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

test at challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:110:1
✖ live: three rollouts under load failed 0 requests (median), and no Pod restarted (0.619227ms)
  AssertionError [ERR_ASSERTION]: l22.2.failed_requests_trials is missing: run node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:106:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:111:18)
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

test at challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:121:1
✖ live: the bad release was reported by the deadline, never ready, and undone with 0 failed requests (0.329516ms)
  AssertionError [ERR_ASSERTION]: l22.2.deadline_exceeded_s is missing: run node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:106:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs:122:3)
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

# Apply the starter and look at what it does
$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-2-a-rollout-that-drops-nothing/
deployment.apps/daftar-api created
service/daftar-api created

$ kubectl get pods
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-748d64d5f7-4nf5z   1/1     Running   0          23s
daftar-api-748d64d5f7-5fcgl   1/1     Running   0          23s
daftar-api-748d64d5f7-65q77   1/1     Running   0          23s
daftar-api-748d64d5f7-tspqp   1/1     Running   0          23s

$ kubectl describe pod -l app=daftar-api | tail -n 25
      memory:  256Mi
    Liveness:  http-get http://:8080/ready delay=0s timeout=1s period=1s successThreshold=1 failureThreshold=1
    Environment:
      VERSION:    1.0.0
      WARMUP_MS:  2000
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-bqh9x (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True 
  Initialized                 True 
  Ready                       True 
  ContainersReady             True 
  PodScheduled                True 
Volumes:
  kube-api-access-bqh9x:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s


==================================================================
The fix, and the experiment
==================================================================

# Fix deployment.yaml (the reference fix), apply it again
$ cp -R challenges/lab-22-2-a-rollout-that-drops-nothing/reference/. challenges/lab-22-2-a-rollout-that-drops-nothing/ && rm -rf challenges/lab-22-2-a-rollout-that-drops-nothing/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml
diff --git a/challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml b/challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml
index b5f8251..e368834 100644
--- a/challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml
+++ b/challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml
@@ -1,5 +1,6 @@
-# daftar-api as the teammate left it. Fix this file until the static checks of test.mjs pass,
-# then apply it and run run.mjs.
+# Reference answer for lab 22.2: the starter plus readiness on /ready, liveness on /health,
+# rollout limits 1 and 0, a preStop sleep of 5 s in a grace period of 15 s, and a progress
+# deadline of 60 s.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -9,6 +10,12 @@ metadata:
     kc.lab: "22.2"
 spec:
   replicas: 4
+  progressDeadlineSeconds: 60
+  strategy:
+    type: RollingUpdate
+    rollingUpdate:
+      maxSurge: 1
+      maxUnavailable: 0
   selector:
     matchLabels:
       app: daftar-api
@@ -18,6 +25,7 @@ spec:
         app: daftar-api
         kc.lab: "22.2"
     spec:
+      terminationGracePeriodSeconds: 15
       containers:
         - name: daftar-api
           image: daftar-api:1.0.0
@@ -37,9 +45,16 @@ spec:
             limits:
               cpu: 500m
               memory: 256Mi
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
+          lifecycle:
+            preStop:
+              sleep:
+                seconds: 5

$ kubectl --context kind-kc-c22 apply -f challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml
deployment.apps/daftar-api configured

$ kubectl --context kind-kc-c22 rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 3 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 3 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 3 out of 4 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

# A wait added: the load balancer address of the Service (cloud-provider-kind gives it)
$ kubectl get svc daftar-api
NAME         TYPE           CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
daftar-api   LoadBalancer   10.96.117.52   172.18.0.3    80:32732/TCP   52s

# run.mjs, in the background (terminal 1); its output follows when it ends
$ node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs
(terminal 1 printed: the release is stuck and reported)

# Terminal 2: the rollback
$ kubectl rollout status deployment/daftar-api
error: deployment "daftar-api" exceeded its progress deadline
(exit 1)

$ kubectl get deployment daftar-api
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   4/4     1            4           3m9s

$ kubectl rollout history deployment/daftar-api
deployment.apps/daftar-api 
REVISION  CHANGE-CAUSE
1         1.0.1 trial 1
2         1.0.2 trial 2
3         1.0.3 trial 3
4         2.0.0 never ready
5         2.0.0 never ready


$ kubectl --context kind-kc-c22 rollout undo deployment/daftar-api
Warning: resource deployments/daftar-api was previously managed with 'kubectl apply'. Rolling back will not update the kubectl.kubernetes.io/last-applied-configuration annotation, which may cause unexpected behavior on future 'kubectl apply' operations. Consider using 'kubectl apply' with your previous configuration file instead.
deployment.apps/daftar-api rolled back

$ kubectl rollout status deployment/daftar-api
deployment "daftar-api" successfully rolled out

$ node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs   (the output of terminal 1)
context kind-kc-c22: ok
applied service.yaml and deployment.yaml
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 1804   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.0 560, 1.0.1 340
rollout took 27.9 s
trial 2: requests 1772   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.1 547, 1.0.2 337
rollout took 27.3 s
trial 3: requests 1836   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.2 573, 1.0.3 343
rollout took 28.4 s
old Pods, Terminating to gone: 6 s (median of 12 Pods)
bad release: VERSION=2.0.0, never ready
error: deployment 'daftar-api' exceeded its progress deadline
the release is stuck and reported. Undo it from a second terminal:
  kubectl --context kind-kc-c22 rollout undo deployment/daftar-api
bad release: requests 3552   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
undo complete in 0 s
restarts during the run: 0

kubectl rollout history deployment/daftar-api
deployment.apps/daftar-api 
REVISION  CHANGE-CAUSE
1         1.0.1 trial 1
2         1.0.2 trial 2
3         1.0.3 trial 3
5         2.0.0 never ready
6         2.0.0 never ready

# After the run
$ kubectl get pods
NAME                          READY   STATUS        RESTARTS   AGE
daftar-api-7c974db598-sssz7   0/1     Terminating   0          68s
daftar-api-b99d88986-59z8z    1/1     Running       0          96s
daftar-api-b99d88986-8rvvp    1/1     Running       0          103s
daftar-api-b99d88986-hxb7p    1/1     Running       0          82s
daftar-api-b99d88986-r7lvh    1/1     Running       0          89s

$ kubectl rollout history deployment/daftar-api
deployment.apps/daftar-api 
REVISION  CHANGE-CAUSE
1         1.0.1 trial 1
2         1.0.2 trial 2
3         1.0.3 trial 3
5         2.0.0 never ready
6         2.0.0 never ready


$ node toolkit/facts.js l22.2
l22.2.bad_failed_requests    = 0
l22.2.bad_ready_pods_max     = 0
l22.2.bad_total_requests     = 3552
l22.2.deadline_exceeded_s    = 60.3
l22.2.failed_requests        = 0
l22.2.failed_requests_trials = [0,0,0]
l22.2.http5xx_requests       = 0
l22.2.old_pod_stop_s         = 6
l22.2.refused_requests       = 0
l22.2.reset_requests         = 0
l22.2.restarts_count         = 0
l22.2.revision_final         = 6
l22.2.rollout_s              = 27.9
l22.2.timeout_requests       = 0
l22.2.total_requests         = 1804
l22.2.undo_complete_s        = 0
l22.2.versions_seen_count    = 2

$ cat challenges/lab-22-2-a-rollout-that-drops-nothing/results.md
# Lab 22.2 results

Written by run.mjs on 2026-12-14T12:15:40.004Z: your own run, not the reference run.

## node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs

```text
context kind-kc-c22: ok
applied service.yaml and deployment.yaml
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 1804   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.0 560, 1.0.1 340
rollout took 27.9 s
trial 2: requests 1772   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.1 547, 1.0.2 337
rollout took 27.3 s
trial 3: requests 1836   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions: 1.0.2 573, 1.0.3 343
rollout took 28.4 s
old Pods, Terminating to gone: 6 s (median of 12 Pods)
bad release: VERSION=2.0.0, never ready
error: deployment 'daftar-api' exceeded its progress deadline
the release is stuck and reported. Undo it from a second terminal:
  kubectl --context kind-kc-c22 rollout undo deployment/daftar-api
bad release: requests 3552   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
undo complete in 0 s
restarts during the run: 0

kubectl rollout history deployment/daftar-api
deployment.apps/daftar-api 
REVISION  CHANGE-CAUSE
1         1.0.1 trial 1
2         1.0.2 trial 2
3         1.0.3 trial 3
5         2.0.0 never ready
6         2.0.0 never ready
```

Facts written: run `node toolkit/facts.js l22.2` to see them.


==================================================================
Test, commit, facts.json
==================================================================

$ node --test challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs
context guard: ok (kind-kc-c22)
✔ replicas is 4, and requests and limits for cpu and memory are written (4.133557ms)
✔ the readiness probe asks /ready on 8080, and no liveness probe asks /ready (4.882187ms)
✔ the rollout limits keep 4 ready Pods and add at least 1 (0.515564ms)
✔ an old Pod waits in a preStop hook, inside a longer grace period (0.713023ms)
✔ a stuck rollout is reported within 120 seconds (0.701471ms)
✔ live: three rollouts under load failed 0 requests (median), and no Pod restarted (0.439091ms)
✔ live: the bad release was reported by the deadline, never ready, and undone with 0 failed requests (0.353922ms)
✔ live: the cluster runs the good release, and the history shows 2.0.0 never ready (184.162323ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 324.618628

$ git add challenges/lab-22-2-a-rollout-that-drops-nothing facts.json

$ git commit -m "Lab 22.2: a rollout that drops nothing"
[main 0b6fba1] Lab 22.2: a rollout that drops nothing
 4 files changed, 79 insertions(+), 67 deletions(-)
 delete mode 100644 challenges/lab-22-2-a-rollout-that-drops-nothing/reference/deployment.yaml
 create mode 100644 facts.json
```
