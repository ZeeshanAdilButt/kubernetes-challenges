# Challenge 6, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276007714 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid the reference files over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose).

Key numbers: three nodes; the 256Gi report Pod stayed Pending with `0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient memory`; allocatable memory on the workers is **7933 MiB** (the Docker machine total, the same on every node); the fixed Pod (256Mi) ran on `kc-c6-worker2`; with the default spread rule 1 api Pod stayed Pending, with `nodeTaintsPolicy: Honor` 0. The test passes (8 of 8).

```text
==================================================================
Part 2: two Pods that wait
==================================================================

# Steps 1 to 4: a three-node cluster
$ node toolkit/cluster.mjs delete kc-c6
cluster.mjs: deleting kc-c6
cluster.mjs: done

$ node toolkit/cluster.mjs create kc-c6 --nodes 3
cluster.mjs: creating kc-c6 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c6-control-plane is Ready
cluster.mjs: node kc-c6-worker is Ready
cluster.mjs: node kc-c6-worker2 is Ready
cluster.mjs: current context is now kind-kc-c6
cluster.mjs: done in 44 s

$ kind load docker-image daftar-api:1.0.0 --name kc-c6
Image: "daftar-api:1.0.0" with ID "sha256:16ba05f8cce3eca4c641860bb20541e29b506160805dfa17d95ac390c1167ee3" not yet present on node "kc-c6-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:16ba05f8cce3eca4c641860bb20541e29b506160805dfa17d95ac390c1167ee3" not yet present on node "kc-c6-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:16ba05f8cce3eca4c641860bb20541e29b506160805dfa17d95ac390c1167ee3" not yet present on node "kc-c6-worker2", loading...

$ kubectl get nodes
NAME                  STATUS   ROLES           AGE   VERSION
kc-c6-control-plane   Ready    control-plane   44s   v1.37.0
kc-c6-worker          Ready    <none>          34s   v1.37.0
kc-c6-worker2         Ready    <none>          34s   v1.37.0

# Step 5: the test fails on purpose
$ node --test challenges/challenge-6-resources/part-2-pending/test.mjs
▶ files
  ✖ big-request.yaml: a memory request of at most 1024Mi, and a limit (2.705656ms)
  ✖ spread.yaml: nodeTaintsPolicy Honor with maxSkew 1 and DoNotSchedule (0.619873ms)
  ✔ spread.yaml: requests and limits are set (0.984671ms)
✖ files (6.154005ms)
▶ facts
  ✖ the run used three nodes (0.216269ms)
  ✖ the 256Gi control was Pending (0.159585ms)
  ✖ your report-job runs (0.12229ms)
  ✖ your report-job runs on a worker (0.188438ms)
  ✖ none of your spread replicas is Pending (0.160727ms)
✖ facts (1.232045ms)
ℹ tests 8
ℹ suites 2
ℹ pass 1
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 96.706989

✖ failing tests:

test at challenges/challenge-6-resources/part-2-pending/test.mjs:22:3
✖ big-request.yaml: a memory request of at most 1024Mi, and a limit (2.705656ms)
  AssertionError [ERR_ASSERTION]: memory request 256Gi is larger than any node offers
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:27:12)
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

test at challenges/challenge-6-resources/part-2-pending/test.mjs:31:3
✖ spread.yaml: nodeTaintsPolicy Honor with maxSkew 1 and DoNotSchedule (0.619873ms)
  AssertionError [ERR_ASSERTION]: nodeTaintsPolicy is not set, so the tainted control-plane node counts as a group with 0 Pods
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:37:12)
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
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-6-resources/part-2-pending/test.mjs:56:3
✖ the run used three nodes (0.216269ms)
  AssertionError [ERR_ASSERTION]: c6.p2.node_count is missing: run node challenges/challenge-6-resources/part-2-pending/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:57:18)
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

test at challenges/challenge-6-resources/part-2-pending/test.mjs:60:3
✖ the 256Gi control was Pending (0.159585ms)
  AssertionError [ERR_ASSERTION]: c6.p2.control_big_status is missing: run node challenges/challenge-6-resources/part-2-pending/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:61:18)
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

test at challenges/challenge-6-resources/part-2-pending/test.mjs:64:3
✖ your report-job runs (0.12229ms)
  AssertionError [ERR_ASSERTION]: c6.p2.yours_report_status is missing: run node challenges/challenge-6-resources/part-2-pending/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:65:18)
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

test at challenges/challenge-6-resources/part-2-pending/test.mjs:68:3
✖ your report-job runs on a worker (0.188438ms)
  AssertionError [ERR_ASSERTION]: c6.p2.yours_report_node is missing: run node challenges/challenge-6-resources/part-2-pending/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:69:18)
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

test at challenges/challenge-6-resources/part-2-pending/test.mjs:73:3
✖ none of your spread replicas is Pending (0.160727ms)
  AssertionError [ERR_ASSERTION]: c6.p2.yours_spread_pending_count is missing: run node challenges/challenge-6-resources/part-2-pending/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:52:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-6-resources/part-2-pending/test.mjs:74:18)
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

# Steps 6 to 8: the report Pod asks for 256Gi
$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/big-request.yaml
pod/report-job created

$ kubectl get pods -o wide
NAME         READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
report-job   0/1     Pending   0          0s    <none>   <none>   <none>           <none>

$ kubectl describe pod report-job
Name:             report-job
Namespace:        default
Priority:         0
Service Account:  default
Node:             <none>
Labels:           app=report-job
                  kc.challenge=6
Annotations:      <none>
Status:           Pending
IP:               
IPs:              <none>
Containers:
  report-job:
    Image:      daftar-api:1.0.0
    Port:       8080/TCP
    Host Port:  0/TCP
    Limits:
      cpu:     500m
      memory:  256Gi
    Requests:
      cpu:        100m
      memory:     256Gi
    Environment:  <none>
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-9xwlm (ro)
Conditions:
  Type           Status
  PodScheduled   False 
Volumes:
  kube-api-access-9xwlm:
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
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  0s    default-scheduler  0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient memory. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.

# Steps 9 and 10: the Allocatable memory of a worker, and the control-plane taint
$ kubectl describe node kc-c6-worker | sed -n '/^Allocatable:/,/^System Info:/p'
Allocatable:
  cpu:                2
  ephemeral-storage:  76887154688
  hugepages-1Gi:      0
  hugepages-2Mi:      0
  memory:             8122960Ki
  pods:               110
System Info:

$ kubectl get node kc-c6-control-plane -o jsonpath='{.spec.taints}'
[{"effect":"NoSchedule","key":"node-role.kubernetes.io/control-plane"}]

# Steps 11 to 14: a request that fits (the reference fix: 256Mi), delete the Pod, apply again
$ cp challenges/challenge-6-resources/part-2-pending/reference/big-request.yaml challenges/challenge-6-resources/part-2-pending/big-request.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-6-resources/part-2-pending/big-request.yaml
diff --git a/challenges/challenge-6-resources/part-2-pending/big-request.yaml b/challenges/challenge-6-resources/part-2-pending/big-request.yaml
index e14b8b2..875caf5 100644
--- a/challenges/challenge-6-resources/part-2-pending/big-request.yaml
+++ b/challenges/challenge-6-resources/part-2-pending/big-request.yaml
@@ -1,5 +1,4 @@
-# A report job that asks for far more memory than any node offers. Fix the memory, then
-# delete the Pod and apply again: a Pod's resources cannot be changed by apply.
+# Reference: a request a worker can hold.
 apiVersion: v1
 kind: Pod
 metadata:
@@ -17,7 +16,7 @@ spec:
       resources:
         requests:
           cpu: 100m
-          memory: 256Gi
+          memory: 256Mi
         limits:
           cpu: 500m
-          memory: 256Gi
+          memory: 256Mi

$ kubectl --context kind-kc-c6 delete pod report-job
pod "report-job" deleted from default namespace

$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/big-request.yaml
pod/report-job created

$ kubectl get pods -o wide
NAME         READY   STATUS    RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
report-job   1/1     Running   0          3s    10.244.2.2   kc-c6-worker2   <none>           <none>

# Steps 15 to 17: the spread rule counts the tainted node
$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/spread.yaml
deployment.apps/daftar-api created

$ kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-6fd6f65576-48w2b   1/1     Running   0          3s    10.244.1.2   kc-c6-worker    <none>           <none>
daftar-api-6fd6f65576-fztdj   0/1     Pending   0          3s    <none>       <none>          <none>           <none>
daftar-api-6fd6f65576-sgsqw   1/1     Running   0          3s    10.244.2.3   kc-c6-worker2   <none>           <none>

$ kubectl describe pod -l app=daftar-api | grep -E '^Name:|^Status:|FailedScheduling'
Name:             daftar-api-6fd6f65576-48w2b
Status:           Running
Name:             daftar-api-6fd6f65576-fztdj
Status:           Pending
Name:             daftar-api-6fd6f65576-sgsqw
Status:           Running

# Steps 18 and 19: nodeTaintsPolicy: Honor (the reference fix), apply
$ cp challenges/challenge-6-resources/part-2-pending/reference/spread.yaml challenges/challenge-6-resources/part-2-pending/spread.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-6-resources/part-2-pending/spread.yaml
diff --git a/challenges/challenge-6-resources/part-2-pending/spread.yaml b/challenges/challenge-6-resources/part-2-pending/spread.yaml
index e72ce89..0900a32 100644
--- a/challenges/challenge-6-resources/part-2-pending/spread.yaml
+++ b/challenges/challenge-6-resources/part-2-pending/spread.yaml
@@ -1,4 +1,4 @@
-# Three replicas, at most one more on any node than on another. On three nodes, why does one wait?
+# Reference: nodeTaintsPolicy Honor leaves the tainted control-plane node out of the count.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -21,6 +21,7 @@ spec:
         - maxSkew: 1
           topologyKey: kubernetes.io/hostname
           whenUnsatisfiable: DoNotSchedule
+          nodeTaintsPolicy: Honor
           labelSelector:
             matchLabels:
               app: daftar-api

$ kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-2-pending/spread.yaml
deployment.apps/daftar-api configured

$ kubectl rollout status deployment/daftar-api
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS        RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-6fd6f65576-sgsqw   1/1     Terminating   0          9s    10.244.2.3   kc-c6-worker2   <none>           <none>
daftar-api-cf78f579f-f9mjn    1/1     Running       0          4s    10.244.1.4   kc-c6-worker    <none>           <none>
daftar-api-cf78f579f-rbgvn    1/1     Running       0          6s    10.244.1.3   kc-c6-worker    <none>           <none>
daftar-api-cf78f579f-zgqxm    1/1     Running       0          5s    10.244.2.4   kc-c6-worker2   <none>           <none>

# Step 22: run.mjs --record
$ node challenges/challenge-6-resources/part-2-pending/run.mjs --record
context kind-kc-c6: ok
node kc-c6-control-plane: allocatable memory 7933 MiB
node kc-c6-worker: allocatable memory 7933 MiB
node kc-c6-worker2: allocatable memory 7933 MiB
control-plane taint: node-role.kubernetes.io/control-plane:NoSchedule

controls: report-job-control (256Gi) and spread-control (no nodeTaintsPolicy), waiting 30 s
report-job-control: Pending
  FailedScheduling: 0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient memory. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.
spread-control: 3 Pods, 1 Pending

report-job: Running on kc-c6-worker2, memory request 256 MiB
daftar-api: 3 Pods, 0 Pending
  daftar-api-cf78f579f-f9mjn   Running   kc-c6-worker
  daftar-api-cf78f579f-rbgvn   Running   kc-c6-worker
  daftar-api-cf78f579f-zgqxm   Running   kc-c6-worker2

facts written: c6.p2 (node toolkit/facts.js c6.p2)
results.md written

# Step 23: the facts
$ node toolkit/facts.js c6.p2
c6.p2.control_big_event            = "0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient memory. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling."
c6.p2.control_big_status           = "Pending"
c6.p2.control_plane_taint          = "node-role.kubernetes.io/control-plane:NoSchedule"
c6.p2.control_spread_pending_count = 1
c6.p2.max_alloc_memory_mb          = 7933
c6.p2.node_count                   = 3
c6.p2.yours_report_node            = "kc-c6-worker2"
c6.p2.yours_report_request_mb      = 256
c6.p2.yours_report_status          = "Running"
c6.p2.yours_spread_pending_count   = 0

# Step 24: the test passes
$ node --test challenges/challenge-6-resources/part-2-pending/test.mjs
▶ files
  ✔ big-request.yaml: a memory request of at most 1024Mi, and a limit (8.84101ms)
  ✔ spread.yaml: nodeTaintsPolicy Honor with maxSkew 1 and DoNotSchedule (0.663188ms)
  ✔ spread.yaml: requests and limits are set (1.917246ms)
✔ files (13.090032ms)
▶ facts
  ✔ the run used three nodes (0.261625ms)
  ✔ the 256Gi control was Pending (0.091214ms)
  ✔ your report-job runs (0.078185ms)
  ✔ your report-job runs on a worker (0.18347ms)
  ✔ none of your spread replicas is Pending (0.179434ms)
✔ facts (1.175012ms)
ℹ tests 8
ℹ suites 2
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 193.719717

$ git add -A challenges/challenge-6-resources/part-2-pending && git commit -m "Challenge 6 part 2: a request that fits, a spread rule that skips the tainted node"
[main bf93795] Challenge 6 part 2: a request that fits, a spread rule that skips the tainted node
 5 files changed, 27 insertions(+), 74 deletions(-)
 delete mode 100644 challenges/challenge-6-resources/part-2-pending/reference/big-request.yaml
 delete mode 100644 challenges/challenge-6-resources/part-2-pending/reference/spread.yaml
```
