# Challenge 15, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The files a learner writes (the guess, the two tolerations) came from the part's reference/ folder, laid over the starter after the starter had been run and had failed on purpose. The three-node cluster needed no change.

Update 2026-12-14: No fix was proposed for this part.

Key numbers (three nodes, two of them tainted: the control plane and kc-c15-worker2): the control DaemonSet with no tolerations had DESIRED **1**; your node-agent with the two tolerations had DESIRED **3** and READY **3**, one Pod on each node; the rollout of `AGENT_VERSION` finished in **94 s** with at most **1** agent Pod on any node. The guess was 1 (the reference value). The test passes (12 of 12).

```text
Challenge 15, reference run: tools
============================================================


$ node --version
v24.22.3

$ docker version --format "{{.Server.Version}}"
28.0.4

$ kind version
kind v0.33.0 go1.26.7 linux/amd64

$ kubectl version --client
Client Version: v1.37.2
Kustomize Version: v5.8.1

$ git log --oneline | head -n 3
485e066 base

$ sudo sysctl fs.inotify.max_user_watches=524288 fs.inotify.max_user_instances=512
fs.inotify.max_user_watches = 524288
fs.inotify.max_user_instances = 512

Before part 1: the three-node cluster and the image
============================================================


$ node toolkit/check-setup.mjs
Node.js 24                     ok     v24.22.3
Docker engine reachable        ok     28.0.4
Docker cgroup version 2        ok     2
kind v0.33.0                   ok     v0.33.0
kubectl 1.36 to 1.38           ok     v1.37.2
Memory Docker can use          info   7932 MB
Free disk for Docker           ok     12.7 GB free
Current kubectl context        info   none set
wrote 8 facts to facts.json (c0.p1.*); no check failed

$ node toolkit/cluster.mjs create kc-c15 --nodes 3
cluster.mjs: creating kc-c15 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c15-control-plane is Ready
cluster.mjs: node kc-c15-worker is Ready
cluster.mjs: node kc-c15-worker2 is Ready
cluster.mjs: current context is now kind-kc-c15
cluster.mjs: done in 70 s

$ kubectl config current-context
kind-kc-c15

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c15-control-plane   Ready    control-plane   27s   v1.37.0
kc-c15-worker          Ready    <none>          17s   v1.37.0
kc-c15-worker2         Ready    <none>          17s   v1.37.0

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B 0.0s done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.9s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 0.0s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 22.02MB / 50.91MB 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.05MB / 1.26MB 0.2s
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.4s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.4s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 1.2s done
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 1.2s done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 1.2s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 1.3s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 1.3s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 2.2s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 9.8s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.5s done
#9 writing image sha256:e704df2b65bdcc6c37728b623366e95902bbdc33ce917e7877c05c0bb8beb047
#9 writing image sha256:e704df2b65bdcc6c37728b623366e95902bbdc33ce917e7877c05c0bb8beb047 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.5s

$ kind load docker-image daftar-api:1.0.0 --name kc-c15
Image: "daftar-api:1.0.0" with ID "sha256:e704df2b65bdcc6c37728b623366e95902bbdc33ce917e7877c05c0bb8beb047" not yet present on node "kc-c15-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:e704df2b65bdcc6c37728b623366e95902bbdc33ce917e7877c05c0bb8beb047" not yet present on node "kc-c15-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:e704df2b65bdcc6c37728b623366e95902bbdc33ce917e7877c05c0bb8beb047" not yet present on node "kc-c15-worker2", loading...

Part 1: a node agent on every node
============================================================


# Step 1: the test fails on the starter
$ node --test challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs
✔ logic: tolerates() follows the matching rules (1.499232ms)
✔ files: node-agent.yaml is a DaemonSet with no replicas (3.084187ms)
✖ files: node-agent tolerates the control-plane taint (2.453194ms)
✖ files: node-agent tolerates the checkout reservation (0.590933ms)
✔ files: the hostPath /var/log/pods is mounted read-only (0.822885ms)
✔ files: every container sets requests and limits (0.866573ms)
✖ files: prediction.json has a number in agent_pods (1.486307ms)
✖ git: prediction.json was committed before node-agent.yaml changed (8.898544ms)
✖ facts: the cluster has three nodes (0.52155ms)
✖ facts: the control (no tolerations) is desired on one node (0.441369ms)
✖ facts: your agent is desired and ready on all three nodes (0.288991ms)
✖ facts: the rollout kept at most one agent per node (0.28774ms)
ℹ tests 12
ℹ suites 0
ℹ pass 4
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 114.612131

✖ failing tests:

test at challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:72:1
✖ files: node-agent tolerates the control-plane taint (2.453194ms)
  AssertionError [ERR_ASSERTION]: node-agent has no toleration for node-role.kubernetes.io/control-plane:NoSchedule, so the control plane is not eligible
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:73:10)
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

test at challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:79:1
✖ files: node-agent tolerates the checkout reservation (0.590933ms)
  AssertionError [ERR_ASSERTION]: node-agent has no toleration for dedicated=checkout:NoSchedule, so kc-c15-worker2 is not eligible
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:80:10)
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

test at challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:105:1
✖ files: prediction.json has a number in agent_pods (1.486307ms)
  AssertionError [ERR_ASSERTION]: prediction.json: agent_pods is not a number; write how many agent Pods you expect, then commit it before you apply
  
  'object' !== 'number'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:109:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'object',
    expected: 'number',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:127:1
✖ git: prediction.json was committed before node-agent.yaml changed (8.898544ms)
  AssertionError [ERR_ASSERTION]: no commit holds a number in prediction.json: git add challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/prediction.json && git commit -m "Challenge 15 part 1: my guess"
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:137:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:160:1
✖ facts: the cluster has three nodes (0.52155ms)
  AssertionError [ERR_ASSERTION]: c15.p1.node_count is missing: run node challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:156:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:161:16)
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

test at challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs:164:1
✖ facts: the control (no tolerations) is desired on one node (0.441369ms)
  AssertionError [ERR_ASSERTION]: c15.p1.control_desired is missing: run node challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/run.mjs
[... 55 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 2 and 3: reserve kc-c15-worker2
$ kubectl --context kind-kc-c15 taint nodes kc-c15-worker2 dedicated=checkout:NoSchedule
node/kc-c15-worker2 tainted

$ kubectl get nodes -o custom-columns='NAME:.metadata.name,TAINTS:.spec.taints[*].key'
NAME                   TAINTS
kc-c15-control-plane   node-role.kubernetes.io/control-plane
kc-c15-worker          <none>
kc-c15-worker2         dedicated

# Steps 4 to 6: the guess (the reference value), committed before anything is applied
$ cp challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/reference/prediction.json challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/prediction.json
{ "agent_pods": 1 }

$ git add challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/prediction.json && git commit -m "Challenge 15 part 1: my guess"
[main 61e93c9] Challenge 15 part 1: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Steps 7 to 9: apply the starter, DESIRED is 1
$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml
daemonset.apps/node-agent created

$ kubectl get daemonset node-agent
NAME         DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR   AGE
node-agent   1         1         1       1            1           <none>          3s

$ kubectl get pods -l app=node-agent -o wide
NAME               READY   STATUS    RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
node-agent-k8rpd   1/1     Running   0          4s    10.244.1.2   kc-c15-worker   <none>           <none>

# Steps 10 and 11: the two tolerations (the reference fix), apply
$ cp challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/reference/node-agent.yaml challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml
diff --git a/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml b/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml
index 67f2eaf..3872b01 100644
--- a/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml
+++ b/challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml
@@ -1,4 +1,4 @@
-# The log agent of chapter 15.2, renamed node-agent. Fix it so it runs on every node.
+# Reference: the starter plus one toleration per taint (control plane, and the checkout reservation).
 apiVersion: apps/v1
 kind: DaemonSet
 metadata:
@@ -17,6 +17,14 @@ spec:
       labels:
         app: node-agent
     spec:
+      tolerations:
+        - key: node-role.kubernetes.io/control-plane
+          operator: Exists
+          effect: NoSchedule
+        - key: dedicated
+          operator: Equal
+          value: checkout
+          effect: NoSchedule
       containers:
         - name: agent
           image: daftar-api:1.0.0

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml
daemonset.apps/node-agent configured

$ kubectl rollout status daemonset/node-agent --timeout=180s
Waiting for daemon set "node-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "node-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "node-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "node-agent" rollout to finish: 2 of 3 updated pods are available...
daemon set "node-agent" successfully rolled out

$ kubectl get daemonset node-agent
NAME         DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR   AGE
node-agent   3         3         3       3            3           <none>          37s

$ kubectl get pods -l app=node-agent -o wide
NAME               READY   STATUS    RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
node-agent-8mxvg   1/1     Running   0          33s   10.244.2.2   kc-c15-worker2         <none>           <none>
node-agent-hm7zf   1/1     Running   0          1s    10.244.1.3   kc-c15-worker          <none>           <none>
node-agent-x6j9p   1/1     Running   0          33s   10.244.0.5   kc-c15-control-plane   <none>           <none>

$ kubectl logs -l app=node-agent --prefix
[pod/node-agent-8mxvg/agent] node=kc-c15-worker2 pod_log_dirs=3
[pod/node-agent-8mxvg/agent] node=kc-c15-worker2 pod_log_dirs=3
[pod/node-agent-hm7zf/agent] node=kc-c15-worker pod_log_dirs=4
[pod/node-agent-x6j9p/agent] node=kc-c15-control-plane pod_log_dirs=10
[pod/node-agent-x6j9p/agent] node=kc-c15-control-plane pod_log_dirs=10

# Steps 16 and 17: run.mjs --record, the facts
$ node challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/run.mjs --record
context guard: ok (kind-kc-c15)
nodes: 3, tainted NoSchedule or NoExecute: 2 (kc-c15-control-plane, kc-c15-worker2)
control node-agent-control (no tolerations): DESIRED 1
your node-agent: DESIRED 3, READY 3, on kc-c15-control-plane, kc-c15-worker, kc-c15-worker2
your prediction: 1 agent Pods
rollout AGENT_VERSION=run-1797249347: done in 94 s, at most 1 agent Pod(s) per node
facts written: node toolkit/facts.js c15.p1
results.md written

$ node toolkit/facts.js c15.p1
c15.p1.control_desired         = 1
c15.p1.max_agent_pods_per_node = 1
c15.p1.node_count              = 3
c15.p1.predicted_agent_pods    = 1
c15.p1.rollout_s               = 94
c15.p1.tainted_node_count      = 2
c15.p1.yours_desired           = 3
c15.p1.yours_nodes             = ["kc-c15-control-plane","kc-c15-worker","kc-c15-worker2"]
c15.p1.yours_ready             = 3

$ node --test challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs
✔ logic: tolerates() follows the matching rules (1.165755ms)
✔ files: node-agent.yaml is a DaemonSet with no replicas (2.848303ms)
✔ files: node-agent tolerates the control-plane taint (1.881823ms)
✔ files: node-agent tolerates the checkout reservation (0.644743ms)
✔ files: the hostPath /var/log/pods is mounted read-only (0.829923ms)
✔ files: every container sets requests and limits (0.704814ms)
✔ files: prediction.json has a number in agent_pods (0.364156ms)
✔ git: prediction.json was committed before node-agent.yaml changed (11.921109ms)
✔ facts: the cluster has three nodes (0.504951ms)
✔ facts: the control (no tolerations) is desired on one node (0.567836ms)
✔ facts: your agent is desired and ready on all three nodes (0.235366ms)
✔ facts: the rollout kept at most one agent per node (0.131974ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 104.971968

$ git add challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/results.md facts.json && git commit -m "Challenge 15 part 1: a node agent everywhere"
[main d83813f] Challenge 15 part 1: a node agent everywhere
 3 files changed, 42 insertions(+), 2 deletions(-)
 create mode 100644 facts.json
```
