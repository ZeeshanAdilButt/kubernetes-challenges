# Challenge 6, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276007714 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid the reference files over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose). Reference fix: memory request and limit 256Mi, CPU request 100m and limit 500m. After the fix `qosClass` is still `Burstable`, not the class the README says to expect (challenge-bugs-batch1.md, bug 3). The README and chapter 7.7 now say the Pod stays `Burstable` and why (2026-12-14).

Key numbers: the control with a 128Mi limit was `OOMKilled`, exit code **137**, 1 restart, QoS `Burstable`; your Pod with 256Mi had **0** restarts after the 160 MB export. The test passes (8 of 8).

```text
==================================================================
Part 1: go past the memory limit
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-6-resources/part-1-oomkilled/test.mjs
▶ files
  ✖ deployment.yaml: a memory limit from 224Mi to 512Mi (2.888535ms)
  ✖ deployment.yaml: a memory request equal to the limit (0.42078ms)
  ✔ deployment.yaml: the CPU request is kept (0.639522ms)
  ✔ control.yaml is the starter, unchanged (0.455351ms)
✖ files (6.291759ms)
▶ facts
  ✖ the control was OOMKilled (0.201978ms)
  ✖ the control's exit code is 137 (0.117373ms)
  ✖ your api did not restart (0.171222ms)
  ✖ your memory limit is at least 224 MiB (0.169589ms)
✖ facts (0.941488ms)
ℹ tests 8
ℹ suites 2
ℹ pass 2
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 97.047099

✖ failing tests:

test at challenges/challenge-6-resources/part-1-oomkilled/test.mjs:25:3
✖ deployment.yaml: a memory limit from 224Mi to 512Mi (2.888535ms)
  AssertionError [ERR_ASSERTION]: memory limit is 128Mi; the export needs 160 MB plus the process itself
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:30:12)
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

test at challenges/challenge-6-resources/part-1-oomkilled/test.mjs:34:3
✖ deployment.yaml: a memory request equal to the limit (0.42078ms)
  AssertionError [ERR_ASSERTION]: no memory request
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:37:12)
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
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-6-resources/part-1-oomkilled/test.mjs:60:3
✖ the control was OOMKilled (0.201978ms)
  AssertionError [ERR_ASSERTION]: c6.p1.control_reason is missing: run node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:56:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:61:18)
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

test at challenges/challenge-6-resources/part-1-oomkilled/test.mjs:64:3
✖ the control's exit code is 137 (0.117373ms)
  AssertionError [ERR_ASSERTION]: c6.p1.control_exit_code is missing: run node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:56:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:65:18)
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

test at challenges/challenge-6-resources/part-1-oomkilled/test.mjs:68:3
✖ your api did not restart (0.171222ms)
  AssertionError [ERR_ASSERTION]: c6.p1.yours_restart_count is missing: run node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:56:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:69:18)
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

test at challenges/challenge-6-resources/part-1-oomkilled/test.mjs:72:3
✖ your memory limit is at least 224 MiB (0.169589ms)
  AssertionError [ERR_ASSERTION]: c6.p1.yours_mem_limit_mb is missing: run node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:56:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-1-oomkilled/test.mjs:73:15)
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

# Steps 2 and 3: apply the starter
$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml
deployment.apps/daftar-api created

$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 0 of 1 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Step 4: the export that does not fit
$ node challenges/challenge-6-resources/part-1-oomkilled/alloc.mjs 160
context kind-kc-c6: ok
GET /alloc?mb=160 on daftar-api-8487ff6df4-r27b7
connection cut before an answer

# Steps 5 to 9: the record of the kill
$ kubectl get pods -l app=daftar-api
NAME                          READY   STATUS    RESTARTS     AGE
daftar-api-8487ff6df4-r27b7   0/1     Running   1 (3s ago)   5s

$ kubectl describe pod -l app=daftar-api
Name:             daftar-api-8487ff6df4-r27b7
Namespace:        default
Priority:         0
Service Account:  default
Node:             kc-c6-control-plane/172.18.0.2
Start Time:       Mon, 14 Dec 2026 11:30:54 +0000
Labels:           app=daftar-api
                  kc.challenge=6
                  pod-template-hash=8487ff6df4
Annotations:      <none>
Status:           Running
IP:               10.244.0.5
IPs:
  IP:           10.244.0.5
Controlled By:  ReplicaSet/daftar-api-8487ff6df4
Containers:
  daftar-api:
    Container ID:   containerd://3ebc68a8682b5ec18a55fd612979f66b92fd5d15ba9a79d0f3d5ffbf84bd538b
    Image:          daftar-api:1.0.0
    Image ID:       docker.io/library/import-2026-12-14@sha256:fea8d6a7be9bd0dc2366361b77297d9334c9f6f884dbfdac5fa7580bad6ebb8c
    Port:           8080/TCP
    Host Port:      0/TCP
    State:          Running
      Started:      Mon, 14 Dec 2026 11:30:58 +0000
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
      Started:      Mon, 14 Dec 2026 11:30:54 +0000
      Finished:     Mon, 14 Dec 2026 11:30:55 +0000
    Ready:          False
    Restart Count:  1
    Limits:
      cpu:     500m
      memory:  128Mi
    Requests:
      cpu:        100m
      memory:     128Mi
    Readiness:    http-get http://:8080/ready delay=0s timeout=1s period=2s successThreshold=1 failureThreshold=3
    Environment:  <none>
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-mjpfz (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True 
  Initialized                 True 
  Ready                       False 
  ContainersReady             False 
  PodScheduled                True 
Volumes:
  kube-api-access-mjpfz:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason     Age              From               Message
  ----     ------     ----             ----               -------
  Normal   Scheduled  4s               default-scheduler  Successfully assigned default/daftar-api-8487ff6df4-r27b7 to kc-c6-control-plane
  Normal   Pulled     0s (x2 over 4s)  kubelet            spec.containers{daftar-api}: Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
  Normal   Created    0s (x2 over 4s)  kubelet            spec.containers{daftar-api}: Container created
  Normal   Started    0s (x2 over 4s)  kubelet            spec.containers{daftar-api}: Container started
  Warning  Unhealthy  0s (x3 over 4s)  kubelet            spec.containers{daftar-api}: Readiness probe failed: Get "http://10.244.0.5:8080/ready": dial tcp 10.244.0.5:8080: connect: connection refused

$ kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.containerStatuses[0].lastState.terminated.reason}'
OOMKilled
$ kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.containerStatuses[0].lastState.terminated.exitCode}'
137
$ kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.qosClass}'
Burstable
# Step 10: size the memory (the reference fix: request and limit 256Mi)
$ cp -R challenges/challenge-6-resources/part-1-oomkilled/reference/. challenges/challenge-6-resources/part-1-oomkilled/ && rm -rf challenges/challenge-6-resources/part-1-oomkilled/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml
diff --git a/challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml b/challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml
index 4d519fd..914a545 100644
--- a/challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml
+++ b/challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml
@@ -1,5 +1,4 @@
-# Bilal's settings from chapter 7.1: a memory limit of 128Mi and no memory request.
-# The monthly export holds 160 MB (GET /alloc?mb=160). Fix the resources block.
+# Reference: the memory request equals the limit, with room for the export and the process.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -32,6 +31,7 @@ spec:
           resources:
             requests:
               cpu: 100m
+              memory: 256Mi
             limits:
               cpu: 500m
-              memory: 128Mi
+              memory: 256Mi

# Steps 11 and 12: apply and roll out
$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml
deployment.apps/daftar-api configured

$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.qosClass}'
Burstable
# Step 13: run.mjs --record
$ node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record
context kind-kc-c6: ok

control: daftar-api-control (memory limit 128Mi, no memory request)
GET /alloc?mb=160 on daftar-api-control-5bd754d5cd-2jjq8
connection cut before an answer
control: reason OOMKilled   exit code 137   restarts 1   QoS Burstable

yours: daftar-api (Deployment: memory limit 256Mi, memory request 256Mi)
yours: Pod daftar-api-7fb4ff5d6c-9j7n7: memory limit 256Mi, memory request 256Mi
GET /alloc?mb=160 on daftar-api-7fb4ff5d6c-9j7n7
answer 200
yours: restarts in 30 s 0   QoS Burstable

facts written: c6.p1 (node toolkit/facts.js c6.p1)
results.md written

# Step 14: the facts
$ node toolkit/facts.js c6.p1
c6.p1.alloc_mb              = 160
c6.p1.control_exit_code     = 137
c6.p1.control_qos_class     = "Burstable"
c6.p1.control_reason        = "OOMKilled"
c6.p1.control_restart_count = 1
c6.p1.yours_mem_limit_mb    = 256
c6.p1.yours_mem_request_mb  = 256
c6.p1.yours_qos_class       = "Burstable"
c6.p1.yours_restart_count   = 0

# Step 15: the test passes
$ node --test challenges/challenge-6-resources/part-1-oomkilled/test.mjs
▶ files
  ✔ deployment.yaml: a memory limit from 224Mi to 512Mi (2.419471ms)
  ✔ deployment.yaml: a memory request equal to the limit (0.497332ms)
  ✔ deployment.yaml: the CPU request is kept (1.404628ms)
  ✔ control.yaml is the starter, unchanged (0.449752ms)
✔ files (5.796183ms)
▶ facts
  ✔ the control was OOMKilled (0.204431ms)
  ✔ the control's exit code is 137 (0.089743ms)
  ✔ your api did not restart (0.148319ms)
  ✔ your memory limit is at least 224 MiB (0.165073ms)
✔ facts (0.956078ms)
ℹ tests 8
ℹ suites 2
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 145.813807

$ git add -A challenges/challenge-6-resources/part-1-oomkilled && git commit -m "Challenge 6 part 1: memory sized for the export"
[main 2c117bb] Challenge 6 part 1: memory sized for the export
 3 files changed, 21 insertions(+), 42 deletions(-)
 delete mode 100644 challenges/challenge-6-resources/part-1-oomkilled/reference/deployment.yaml
```
