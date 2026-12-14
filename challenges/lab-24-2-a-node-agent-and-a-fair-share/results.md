# Lab 24.2: a node agent and a fair share, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49286962685 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The README's order: apply the starters and look (DaemonSet, node labels and taints, the ReplicaSet and the quota, kubectl top), then the reference files laid over the starter (agent, quota, PriorityClasses, LimitRange, worker, findings.md), then priority.yaml first and the rest, a restart of report-worker, and run.mjs. Nothing needed a person. This is the second run: the first run (49283759442) passed 7 of 8 tests, because run.mjs read `l24.2.preempted_filler` as false although it was a race (fixed in the course, 2026-12-14: run.mjs now polls up to 15 s for the event, and the README has a row for it). The block between the two DIAGNOSTIC lines is a watch on events and Pods that the script added, not a README step.

Key numbers: the agent shows DESIRED 3 and READY 3 at priority 100000 on all three nodes; two report Pods run at priority -10 with the quota at 200m of CPU used; a scale to 6 stops at 4 running (the quota's pods: 4); `kapra-critical` is refused in team-reports by the quota `no-critical` and admitted in default; a filler Pod of 1775m was preempted by the agent, and the agent was Ready again after 32.4 s (30 s of that is the old agent's grace period); the agent used at most 4m CPU. The test passes (8 of 8). run.mjs measured 3.2 minutes. In both runs run.mjs printed `refusal: none` for the scale to 6 although the events show `exceeded quota: reports-quota` (cause not found, no test reads it, so it is not fixed; it needs one more run that prints the raw event list).

```text
==================================================================
Before the lab: a three-node cluster, the image, setup.mjs
==================================================================

$ node toolkit/cluster.mjs delete kc-c24
cluster.mjs: no cluster kc-c24, nothing to delete

$ node toolkit/cluster.mjs create kc-c24 --nodes 3
cluster.mjs: creating kc-c24 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c24-control-plane is Ready
cluster.mjs: node kc-c24-worker is Ready
cluster.mjs: node kc-c24-worker2 is Ready
cluster.mjs: current context is now kind-kc-c24
cluster.mjs: done in 59 s

$ kubectl config current-context
kind-kc-c24

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c24-control-plane   Ready    control-plane   32s   v1.37.0
kc-c24-worker          Ready    <none>          16s   v1.37.0
kc-c24-worker2         Ready    <none>          16s   v1.37.0

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.3s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.0s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 15.73MB / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 38.80MB / 50.91MB 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.2s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.6s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 2.9s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.9s done
#9 writing image sha256:5dc5ea296c0f4e03b2f57bb299b71d47d399326d3b7e5974096433d834c69aab done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.9s

$ kind load docker-image daftar-api:1.0.0 --name kc-c24
Image: "daftar-api:1.0.0" with ID "sha256:5dc5ea296c0f4e03b2f57bb299b71d47d399326d3b7e5974096433d834c69aab" not yet present on node "kc-c24-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:5dc5ea296c0f4e03b2f57bb299b71d47d399326d3b7e5974096433d834c69aab" not yet present on node "kc-c24-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:5dc5ea296c0f4e03b2f57bb299b71d47d399326d3b7e5974096433d834c69aab" not yet present on node "kc-c24-worker2", loading...

$ node challenges/lab-24-2-a-node-agent-and-a-fair-share/setup.mjs
context guard: ok (kind-kc-c24)
nodes: kc-c24-control-plane, kc-c24-worker, kc-c24-worker2
labelled kc-c24-worker kapra.io/pool=general
labelled kc-c24-worker2 kapra.io/pool=checkout
tainted kc-c24-worker2 dedicated=checkout:NoSchedule
applied metrics-server-v0.9.1.yaml; waiting up to 180 s for it to be Available
metrics-server is Available
start time: 2026-12-14T12:34:09.636Z (in .lab-start.json)

# the starter test fails on purpose
$ node --test challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs
✖ node-agent.yaml: every node is eligible (4.627472ms)
✖ node-agent.yaml: priority, a read-only hostPath, and requests and limits (2.597956ms)
✖ priority.yaml: kapra-critical and batch-low, neither the global default (0.380562ms)
✖ limitrange.yaml: defaults for the reports team (0.332071ms)
✖ team-reports.yaml: the quota as given, and a quota that stops kapra-critical (1.587929ms)
✖ report-worker.yaml: batch-low, and still no resources (0.843638ms)
✖ findings.md: every blank filled in (0.23531ms)
✖ facts: the agent, the reports, the fence and the preemption (1.033092ms)
ℹ tests 8
ℹ suites 0
ℹ pass 0
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 137.361378

✖ failing tests:

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:43:1
✖ node-agent.yaml: every node is eligible (4.627472ms)
  AssertionError [ERR_ASSERTION]: kapra-agent has a nodeSelector for one pool, so the control plane and the checkout node are not eligible
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:45:10)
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

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:51:1
✖ node-agent.yaml: priority, a read-only hostPath, and requests and limits (2.597956ms)
  AssertionError [ERR_ASSERTION]: kapra-agent should run at priorityClassName: kapra-critical
  + actual - expected
  
  + undefined
  - 'kapra-critical'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:53:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'kapra-critical',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:61:1
✖ priority.yaml: kapra-critical and batch-low, neither the global default (0.380562ms)
  AssertionError [ERR_ASSERTION]: priority.yaml is missing
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:62:10)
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

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:71:1
✖ limitrange.yaml: defaults for the reports team (0.332071ms)
  AssertionError [ERR_ASSERTION]: limitrange.yaml is missing, so the quota refuses report-worker Pods that set no requests
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:72:10)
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

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:80:1
✖ team-reports.yaml: the quota as given, and a quota that stops kapra-critical (1.587929ms)
  AssertionError [ERR_ASSERTION]: no quota stops team-reports from using kapra-critical
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:88:10)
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

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:91:1
✖ report-worker.yaml: batch-low, and still no resources (0.843638ms)
  AssertionError [ERR_ASSERTION]: report-worker should run at priorityClassName: batch-low
  + actual - expected
  
  + undefined
  - 'batch-low'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:94:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'batch-low',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:98:1
✖ findings.md: every blank filled in (0.23531ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:100:10)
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

test at challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:115:1
✖ facts: the agent, the reports, the fence and the preemption (1.033092ms)
  AssertionError [ERR_ASSERTION]: l24.2.agent_desired is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.agent_ready is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.agent_priority is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.reports_running is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.reports_priority is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.scaled_running is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.critical_refused_in_reports is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.critical_admitted_in_default is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.preempted_filler is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
  l24.2.minutes is undefined: run setup.mjs at the start, then run.mjs
  + actual - expected
  
  + [
  +   'l24.2.agent_desired is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.agent_ready is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.agent_priority is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.reports_running is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.reports_priority is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.scaled_running is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.critical_refused_in_reports is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.critical_admitted_in_default is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.preempted_filler is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs',
  +   'l24.2.minutes is undefined: run setup.mjs at the start, then run.mjs'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs:125:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l24.2.agent_desired is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.agent_ready is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.agent_priority is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.reports_running is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.reports_priority is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.scaled_running is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.critical_refused_in_reports is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.critical_admitted_in_default is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.preempted_filler is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs', 'l24.2.minutes is undefined: run setup.mjs at the start, then run.mjs' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)


==================================================================
Look before you change anything
==================================================================

$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-2-a-node-agent-and-a-fair-share/node-agent.yaml -f challenges/lab-24-2-a-node-agent-and-a-fair-share/team-reports.yaml -f challenges/lab-24-2-a-node-agent-and-a-fair-share/report-worker.yaml
namespace/kapra-system created
daemonset.apps/kapra-agent created
namespace/team-reports created
resourcequota/reports-quota created
deployment.apps/report-worker created

$ kubectl get daemonset kapra-agent -n kapra-system
NAME          DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR           AGE
kapra-agent   1         1         1       1            1           kapra.io/pool=general   20s

$ kubectl get nodes -o custom-columns=NAME:.metadata.name,POOL:.metadata.labels.kapra\\.io/pool,TAINTS:.spec.taints[*].key
NAME                   POOL       TAINTS
kc-c24-control-plane   <none>     node-role.kubernetes.io/control-plane
kc-c24-worker          general    <none>
kc-c24-worker2         checkout   dedicated

$ kubectl describe replicaset -n team-reports -l app=report-worker
Name:           report-worker-5c64cc8ccf
Namespace:      team-reports
Selector:       app=report-worker,pod-template-hash=5c64cc8ccf
Labels:         app=report-worker
                kc.challenge=24
                pod-template-hash=5c64cc8ccf
Annotations:    deployment.kubernetes.io/desired-replicas: 2
                deployment.kubernetes.io/max-replicas: 3
                deployment.kubernetes.io/revision: 1
Controlled By:  Deployment/report-worker
Replicas:       0 current / 2 desired
Pods Status:    0 Running / 0 Waiting / 0 Succeeded / 0 Failed
Pod Template:
  Labels:  app=report-worker
           kc.challenge=24
           pod-template-hash=5c64cc8ccf
  Containers:
   worker:
    Image:         daftar-api:1.0.0
    Port:          8080/TCP
    Host Port:     0/TCP
    Readiness:     http-get http://:8080/ready delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Environment:   <none>
    Mounts:        <none>
  Volumes:         <none>
  Node-Selectors:  <none>
  Tolerations:     <none>
Conditions:
  Type             Status  Reason
  ----             ------  ------
  ReplicaFailure   True    FailedCreate
Events:
  Type     Reason        Age                From                   Message
  ----     ------        ----               ----                   -------
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-5pz87" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-d8cmr" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-jtsw6" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-c975d" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-7jgns" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-cs5zs" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-xg955" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  20s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-g9cmk" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  19s                replicaset-controller  Error creating: pods "report-worker-5c64cc8ccf-chvns" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s (x3 over 18s)  replicaset-controller  (combined from similar events): Error creating: pods "report-worker-5c64cc8ccf-xmjh9" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker

$ kubectl describe quota -n team-reports
Name:            reports-quota
Namespace:       team-reports
Resource         Used  Hard
--------         ----  ----
limits.cpu       0     1
limits.memory    0     1Gi
pods             0     4
requests.cpu     0     500m
requests.memory  0     512Mi

$ kubectl top pods -n kapra-system
NAME                CPU(cores)   MEMORY(bytes)   
kapra-agent-78pmr   0m           0Mi             


==================================================================
The work: the reference files (agent, quota, priority, limitrange, worker, findings)
==================================================================

$ cp -R challenges/lab-24-2-a-node-agent-and-a-fair-share/reference/. challenges/lab-24-2-a-node-agent-and-a-fair-share/ && rm -rf challenges/lab-24-2-a-node-agent-and-a-fair-share/reference   (the reference fix, laid over its parent)

$ git diff --stat -- challenges/lab-24-2-a-node-agent-and-a-fair-share
 .../findings.md                                    | 12 ++--
 .../node-agent.yaml                                | 13 ++++-
 .../reference/findings.md                          |  7 ---
 .../reference/limitrange.yaml                      | 20 -------
 .../reference/node-agent.yaml                      | 64 ----------------------
 .../reference/priority.yaml                        | 19 -------
 .../reference/report-worker.yaml                   | 31 -----------
 .../reference/team-reports.yaml                    | 39 -------------
 .../report-worker.yaml                             |  1 +
 .../team-reports.yaml                              | 16 ++++++
 10 files changed, 33 insertions(+), 189 deletions(-)

# apply in the README's order: the PriorityClasses first
$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-2-a-node-agent-and-a-fair-share/priority.yaml
priorityclass.scheduling.k8s.io/kapra-critical created
priorityclass.scheduling.k8s.io/batch-low created

$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-2-a-node-agent-and-a-fair-share/node-agent.yaml -f challenges/lab-24-2-a-node-agent-and-a-fair-share/team-reports.yaml -f challenges/lab-24-2-a-node-agent-and-a-fair-share/limitrange.yaml -f challenges/lab-24-2-a-node-agent-and-a-fair-share/report-worker.yaml
namespace/kapra-system unchanged
daemonset.apps/kapra-agent configured
namespace/team-reports unchanged
resourcequota/reports-quota unchanged
resourcequota/no-critical created
limitrange/reports-defaults created
deployment.apps/report-worker configured

$ kubectl --context kind-kc-c24 rollout restart deployment/report-worker -n team-reports
deployment.apps/report-worker restarted

$ kubectl rollout status daemonset/kapra-agent -n kapra-system --timeout=300s
Waiting for daemon set "kapra-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "kapra-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "kapra-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "kapra-agent" rollout to finish: 2 out of 3 new pods have been updated...
Waiting for daemon set "kapra-agent" rollout to finish: 2 of 3 updated pods are available...
daemon set "kapra-agent" successfully rolled out

$ kubectl rollout status deployment/report-worker -n team-reports --timeout=300s
deployment "report-worker" successfully rolled out

$ kubectl get daemonset kapra-agent -n kapra-system
NAME          DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR   AGE
kapra-agent   3         3         3       3            3           <none>          59s

$ kubectl get pods -n kapra-system -o wide
NAME                READY   STATUS    RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
kapra-agent-2q774   1/1     Running   0          33s   10.244.0.5   kc-c24-control-plane   <none>           <none>
kapra-agent-5p2lq   1/1     Running   0          1s    10.244.2.8   kc-c24-worker          <none>           <none>
kapra-agent-xrs4r   1/1     Running   0          33s   10.244.1.2   kc-c24-worker2         <none>           <none>

$ kubectl get pods -n team-reports
NAME                             READY   STATUS    RESTARTS   AGE
report-worker-57d55df54b-r9zdd   1/1     Running   0          33s
report-worker-57d55df54b-x5fm8   1/1     Running   0          31s

$ kubectl get priorityclass
NAME                      VALUE        GLOBAL-DEFAULT   AGE     PREEMPTIONPOLICY
batch-low                 -10          false            34s     PreemptLowerPriority
kapra-critical            100000       false            34s     PreemptLowerPriority
system-cluster-critical   2000000000   false            2m11s   PreemptLowerPriority
system-node-critical      2000001000   false            2m11s   PreemptLowerPriority


==================================================================
run.mjs, facts, test, commit
==================================================================

# DIAGNOSTIC (not in the README): events and Pods of all namespaces are watched during run.mjs, to read the preemption and the quota refusal afterwards
$ node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
context guard: ok (kind-kc-c24)
agent:       desired 3, ready 3, priority 100000
reports:     2 running at priority -10, quota requests.cpu used 200m
scale to 6:  4 running, refusal: none
fence:       kapra-critical refused in team-reports (no-critical), admitted in default
filler:      1775m CPU on kc-c24-worker (free before it: 1780m)
preemption:  filler preempted: yes, agent ready after 32.4 s
agent CPU:   4m at most, from kubectl top
minutes:     3.2
facts written: node toolkit/facts.js l24.2

--- events during run.mjs (Preempt, FailedCreate, Killing, SuccessfulDelete, Scheduled of filler and kapra-agent)
12:35:09 kapra-system         33s         Normal    Scheduled                 pod/kapra-agent-2q774                          Successfully assigned kapra-system/kapra-agent-2q774 to kc-c24-control-plane
12:35:09 kapra-system         32s         Normal    Pulled                    pod/kapra-agent-2q774                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:35:09 kapra-system         32s         Normal    Created                   pod/kapra-agent-2q774                          Container created
12:35:09 kapra-system         32s         Normal    Started                   pod/kapra-agent-2q774                          Container started
12:35:09 kapra-system         1s          Normal    Scheduled                 pod/kapra-agent-5p2lq                          Successfully assigned kapra-system/kapra-agent-5p2lq to kc-c24-worker
12:35:09 kapra-system         1s          Normal    Pulled                    pod/kapra-agent-5p2lq                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:35:09 kapra-system         1s          Normal    Created                   pod/kapra-agent-5p2lq                          Container created
12:35:09 kapra-system         0s          Normal    Started                   pod/kapra-agent-5p2lq                          Container started
12:35:09 kapra-system         59s         Normal    Scheduled                 pod/kapra-agent-78pmr                          Successfully assigned kapra-system/kapra-agent-78pmr to kc-c24-worker
12:35:09 kapra-system         59s         Normal    Pulled                    pod/kapra-agent-78pmr                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:35:09 kapra-system         59s         Normal    Created                   pod/kapra-agent-78pmr                          Container created
12:35:09 kapra-system         58s         Normal    Started                   pod/kapra-agent-78pmr                          Container started
12:35:09 kapra-system         32s         Normal    Killing                   pod/kapra-agent-78pmr                          Stopping container agent
12:35:09 kapra-system         33s         Normal    Scheduled                 pod/kapra-agent-xrs4r                          Successfully assigned kapra-system/kapra-agent-xrs4r to kc-c24-worker2
12:35:09 kapra-system         32s         Normal    Pulled                    pod/kapra-agent-xrs4r                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:35:09 kapra-system         32s         Normal    Created                   pod/kapra-agent-xrs4r                          Container created
12:35:09 kapra-system         32s         Normal    Started                   pod/kapra-agent-xrs4r                          Container started
12:35:09 kapra-system         59s         Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-78pmr
12:35:09 kapra-system         33s         Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-xrs4r
12:35:09 kapra-system         33s         Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-2q774
12:35:09 kapra-system         32s         Normal    SuccessfulDelete          daemonset/kapra-agent                          Deleted pod: kapra-agent-78pmr
12:35:09 kapra-system         1s          Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-5p2lq
12:35:09 kube-system          2m1s        Warning   FailedScheduling          pod/coredns-559f6c778d-c8xm4                   0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
12:35:09 kube-system          2m1s        Warning   FailedScheduling          pod/coredns-559f6c778d-svlzv                   0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
12:35:09 local-path-storage   2m1s        Warning   FailedScheduling          pod/local-path-provisioner-75f7fc7dc5-6nk67    0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
12:35:09 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-5pz87" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:09 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-d8cmr" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:09 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-jtsw6" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:09 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-c975d" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:09 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-7jgns" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:09 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-cs5zs" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:10 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-xg955" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:10 team-reports         59s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-g9cmk" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:10 team-reports         58s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            Error creating: pods "report-worker-5c64cc8ccf-chvns" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:10 team-reports         39s         Warning   FailedCreate              replicaset/report-worker-5c64cc8ccf            (combined from similar events): Error creating: pods "report-worker-5c64cc8ccf-lxfdw" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-fq2kq" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-hdx7b" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-rrwvg" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-sr6b9" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-lgvsx" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-m6phh" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-z9zkm" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:10 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-6kgq8" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:11 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            Error creating: pods "report-worker-57d55df54b-5zfnd" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:11 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-nzgxm" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:11 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-wqrsm" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:11 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-rqc4k" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:11 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-g744b" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:12 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-hcl2v" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:21 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-zttw6" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:21 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-dhtq5" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:21 team-reports         0s          Warning   FailedCreate              replicaset/report-worker-57d55df54b            (combined from similar events): Error creating: pods "report-worker-57d55df54b-w9mq5" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
12:35:32 l24-filler           0s          Normal    Scheduled                 pod/filler                                     Successfully assigned l24-filler/filler to kc-c24-worker
12:35:32 l24-filler           0s          Normal    Pulled                    pod/filler                                     Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:35:32 l24-filler           0s          Normal    Created                   pod/filler                                     Container created
12:35:32 l24-filler           0s          Normal    Started                   pod/filler                                     Container started
12:35:34 kapra-system         0s          Normal    Killing                   pod/kapra-agent-5p2lq                          Stopping container agent
12:35:34 kapra-system         0s          Normal    SuccessfulDelete          daemonset/kapra-agent                          Deleted pod: kapra-agent-5p2lq
12:36:04 kapra-system         0s          Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-prrt9
12:36:04 kapra-system         0s          Warning   FailedScheduling          pod/kapra-agent-prrt9                          0/3 nodes are available: 1 Insufficient cpu, 2 node(s) didn't satisfy plugin(s) [NodeAffinity]. preemption: found a potential placement for pod on node kc-c24-worker, preempting 1 victims
12:36:04 l24-filler           0s          Normal    Killing                   pod/filler                                     Stopping container filler
12:36:04 l24-filler           0s          Normal    Preempted                 pod/filler                                     Preempted by pod 6b961cbd-b7d4-4c41-8581-182b739541bc on node kc-c24-worker
12:36:04 kapra-system         0s          Normal    Scheduled                 pod/kapra-agent-prrt9                          Successfully assigned kapra-system/kapra-agent-prrt9 to kc-c24-worker
12:36:05 kapra-system         0s          Normal    Pulled                    pod/kapra-agent-prrt9                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:36:05 kapra-system         0s          Normal    Created                   pod/kapra-agent-prrt9                          Container created
12:36:05 kapra-system         0s          Normal    Started                   pod/kapra-agent-prrt9                          Container started
12:36:05 kapra-system         0s          Normal    SuccessfulDelete          daemonset/kapra-agent                          Deleted pod: kapra-agent-xrs4r
12:36:05 kapra-system         0s          Normal    Killing                   pod/kapra-agent-xrs4r                          Stopping container agent
12:36:36 kapra-system         0s          Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-nlt4f
12:36:36 kapra-system         0s          Normal    Scheduled                 pod/kapra-agent-nlt4f                          Successfully assigned kapra-system/kapra-agent-nlt4f to kc-c24-worker2
12:36:36 kapra-system         0s          Normal    Pulled                    pod/kapra-agent-nlt4f                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:36:36 kapra-system         0s          Normal    Created                   pod/kapra-agent-nlt4f                          Container created
12:36:37 kapra-system         0s          Normal    Started                   pod/kapra-agent-nlt4f                          Container started
12:36:37 kapra-system         0s          Normal    SuccessfulDelete          daemonset/kapra-agent                          Deleted pod: kapra-agent-prrt9
12:36:37 kapra-system         0s          Normal    Killing                   pod/kapra-agent-prrt9                          Stopping container agent
12:37:07 kapra-system         0s          Normal    SuccessfulCreate          daemonset/kapra-agent                          Created pod: kapra-agent-zr7tv
12:37:07 kapra-system         0s          Normal    Scheduled                 pod/kapra-agent-zr7tv                          Successfully assigned kapra-system/kapra-agent-zr7tv to kc-c24-worker
12:37:07 kapra-system         0s          Normal    Pulled                    pod/kapra-agent-zr7tv                          Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12:37:07 kapra-system         0s          Normal    Created                   pod/kapra-agent-zr7tv                          Container created
12:37:08 kapra-system         0s          Normal    Started                   pod/kapra-agent-zr7tv                          Container started
--- pods of l24-filler and kapra-system during run.mjs
12:35:09 kapra-system         kapra-agent-2q774                              1/1     Running   0          33s    10.244.0.5   kc-c24-control-plane   <none>           <none>
12:35:09 kapra-system         kapra-agent-5p2lq                              1/1     Running   0          1s     10.244.2.8   kc-c24-worker          <none>           <none>
12:35:09 kapra-system         kapra-agent-xrs4r                              1/1     Running   0          33s    10.244.1.2   kc-c24-worker2         <none>           <none>
12:35:32 l24-filler           filler                                         0/1     Pending             0          0s     <none>        <none>                 <none>           <none>
12:35:32 l24-filler           filler                                         0/1     Pending             0          0s     <none>        kc-c24-worker          <none>           <none>
12:35:32 l24-filler           filler                                         0/1     ContainerCreating   0          0s     <none>        kc-c24-worker          <none>           <none>
12:35:32 l24-filler           filler                                         0/1     ContainerCreating   0          0s     <none>        kc-c24-worker          <none>           <none>
12:35:32 l24-filler           filler                                         1/1     Running             0          0s     10.244.2.11   kc-c24-worker          <none>           <none>
12:35:34 kapra-system         kapra-agent-5p2lq                              1/1     Terminating         0          26s    10.244.2.8    kc-c24-worker          <none>           <none>
12:35:34 kapra-system         kapra-agent-5p2lq                              1/1     Terminating         0          26s    10.244.2.8    kc-c24-worker          <none>           <none>
12:35:39 kapra-system         kapra-agent-2q774                              1/1     Running             0          63s    10.244.0.5    kc-c24-control-plane   <none>           <none>
12:35:51 kapra-system         kapra-agent-xrs4r                              1/1     Running             0          75s    10.244.1.2    kc-c24-worker2         <none>           <none>
12:36:04 kapra-system         kapra-agent-5p2lq                              0/1     Error               0          56s    10.244.2.8    kc-c24-worker          <none>           <none>
12:36:04 kapra-system         kapra-agent-prrt9                              0/1     Pending             0          0s     <none>        <none>                 <none>           <none>
12:36:04 kapra-system         kapra-agent-prrt9                              0/1     Pending             0          0s     <none>        <none>                 kc-c24-worker    <none>
12:36:04 l24-filler           filler                                         1/1     Running             0          32s    10.244.2.11   kc-c24-worker          <none>           <none>
12:36:04 l24-filler           filler                                         1/1     Terminating         0          32s    10.244.2.11   kc-c24-worker          <none>           <none>
12:36:04 l24-filler           filler                                         1/1     Terminating         0          32s    10.244.2.11   kc-c24-worker          <none>           <none>
12:36:04 l24-filler           filler                                         0/1     Completed           0          32s    10.244.2.11   kc-c24-worker          <none>           <none>
12:36:04 kapra-system         kapra-agent-prrt9                              0/1     Pending             0          0s     <none>        kc-c24-worker          <none>           <none>
12:36:04 kapra-system         kapra-agent-prrt9                              0/1     ContainerCreating   0          0s     <none>        kc-c24-worker          <none>           <none>
12:36:04 kapra-system         kapra-agent-5p2lq                              0/1     Error               0          56s    10.244.2.8    kc-c24-worker          <none>           <none>
12:36:04 kapra-system         kapra-agent-5p2lq                              0/1     Error               0          56s    10.244.2.8    kc-c24-worker          <none>           <none>
12:36:05 l24-filler           filler                                         0/1     Completed           0          33s    10.244.2.11   kc-c24-worker          <none>           <none>
12:36:05 l24-filler           filler                                         0/1     Completed           0          33s    10.244.2.11   kc-c24-worker          <none>           <none>
12:36:05 kapra-system         kapra-agent-prrt9                              0/1     ContainerCreating   0          1s     <none>        kc-c24-worker          <none>           <none>
12:36:05 kapra-system         kapra-agent-prrt9                              1/1     Running             0          1s     10.244.2.12   kc-c24-worker          <none>           <none>
12:36:05 kapra-system         kapra-agent-xrs4r                              1/1     Terminating         0          89s    10.244.1.2    kc-c24-worker2         <none>           <none>
12:36:05 kapra-system         kapra-agent-xrs4r                              1/1     Terminating         0          89s    10.244.1.2    kc-c24-worker2         <none>           <none>
12:36:36 kapra-system         kapra-agent-xrs4r                              0/1     Error               0          2m     10.244.1.2    kc-c24-worker2         <none>           <none>
12:36:36 kapra-system         kapra-agent-nlt4f                              0/1     Pending             0          0s     <none>        <none>                 <none>           <none>
12:36:36 kapra-system         kapra-agent-nlt4f                              0/1     Pending             0          0s     <none>        kc-c24-worker2         <none>           <none>
12:36:36 kapra-system         kapra-agent-nlt4f                              0/1     ContainerCreating   0          0s     <none>        kc-c24-worker2         <none>           <none>
12:36:36 kapra-system         kapra-agent-xrs4r                              0/1     Error               0          2m     10.244.1.2    kc-c24-worker2         <none>           <none>
12:36:36 kapra-system         kapra-agent-xrs4r                              0/1     Error               0          2m     10.244.1.2    kc-c24-worker2         <none>           <none>
12:36:36 kapra-system         kapra-agent-nlt4f                              0/1     ContainerCreating   0          0s     <none>        kc-c24-worker2         <none>           <none>
12:36:37 kapra-system         kapra-agent-nlt4f                              1/1     Running             0          1s     10.244.1.3    kc-c24-worker2         <none>           <none>
12:36:37 kapra-system         kapra-agent-prrt9                              1/1     Terminating         0          33s    10.244.2.12   kc-c24-worker          <none>           <none>
12:36:37 kapra-system         kapra-agent-prrt9                              1/1     Terminating         0          33s    10.244.2.12   kc-c24-worker          <none>           <none>
12:37:07 kapra-system         kapra-agent-prrt9                              0/1     Error               0          63s    10.244.2.12   kc-c24-worker          <none>           <none>
12:37:07 kapra-system         kapra-agent-zr7tv                              0/1     Pending             0          0s     <none>        <none>                 <none>           <none>
12:37:07 kapra-system         kapra-agent-zr7tv                              0/1     Pending             0          0s     <none>        kc-c24-worker          <none>           <none>
12:37:07 kapra-system         kapra-agent-zr7tv                              0/1     ContainerCreating   0          0s     <none>        kc-c24-worker          <none>           <none>
12:37:07 kapra-system         kapra-agent-zr7tv                              0/1     ContainerCreating   0          0s     <none>        kc-c24-worker          <none>           <none>
12:37:08 kapra-system         kapra-agent-prrt9                              0/1     Error               0          64s    10.244.2.12   kc-c24-worker          <none>           <none>
12:37:08 kapra-system         kapra-agent-prrt9                              0/1     Error               0          64s    10.244.2.12   kc-c24-worker          <none>           <none>
12:37:08 kapra-system         kapra-agent-prrt9                              0/1     Error               0          64s    10.244.2.12   kc-c24-worker          <none>           <none>
12:37:08 kapra-system         kapra-agent-zr7tv                              1/1     Running             0          1s     10.244.2.13   kc-c24-worker          <none>           <none>
--- end of the diagnostic

$ node toolkit/facts.js l24.2
l24.2.agent_cpu_m_max              = 4
l24.2.agent_desired                = 3
l24.2.agent_nodes                  = ["kc-c24-control-plane","kc-c24-worker","kc-c24-worker2"]
l24.2.agent_priority               = 100000
l24.2.agent_ready                  = 3
l24.2.critical_admitted_in_default = true
l24.2.critical_refused_in_reports  = true
l24.2.minutes                      = 3.2
l24.2.node_count                   = 3
l24.2.preempt_to_ready_s           = 32.4
l24.2.preempted_filler             = true
l24.2.quota_used_cpu_m             = 200
l24.2.reports_priority             = -10
l24.2.reports_running              = 2
l24.2.scaled_refusal               = ""
l24.2.scaled_running               = 4
l24.2.tainted_nodes                = 2

$ node --test challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs
✔ node-agent.yaml: every node is eligible (4.3599ms)
✔ node-agent.yaml: priority, a read-only hostPath, and requests and limits (2.368066ms)
✔ priority.yaml: kapra-critical and batch-low, neither the global default (0.625028ms)
✔ limitrange.yaml: defaults for the reports team (0.816306ms)
✔ team-reports.yaml: the quota as given, and a quota that stops kapra-critical (1.279152ms)
✔ report-worker.yaml: batch-low, and still no resources (0.453628ms)
✔ findings.md: every blank filled in (0.231302ms)
✔ facts: the agent, the reports, the fence and the preemption (0.43859ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 136.506168

$ git add challenges/lab-24-2-a-node-agent-and-a-fair-share facts.json && git commit -m "Lab 24.2: a node agent and a fair share"
[main e4e7323] Lab 24.2: a node agent and a fair share
 12 files changed, 68 insertions(+), 152 deletions(-)
 rename challenges/lab-24-2-a-node-agent-and-a-fair-share/{reference => }/limitrange.yaml (100%)
 rename challenges/lab-24-2-a-node-agent-and-a-fair-share/{reference => }/priority.yaml (100%)
 delete mode 100644 challenges/lab-24-2-a-node-agent-and-a-fair-share/reference/findings.md
 delete mode 100644 challenges/lab-24-2-a-node-agent-and-a-fair-share/reference/node-agent.yaml
 delete mode 100644 challenges/lab-24-2-a-node-agent-and-a-fair-share/reference/report-worker.yaml
 delete mode 100644 challenges/lab-24-2-a-node-agent-and-a-fair-share/reference/team-reports.yaml
 create mode 100644 facts.json

$ cat facts.json
{
  "l24.2.agent_cpu_m_max": 4,
  "l24.2.agent_desired": 3,
  "l24.2.agent_nodes": [
    "kc-c24-control-plane",
    "kc-c24-worker",
    "kc-c24-worker2"
  ],
  "l24.2.agent_priority": 100000,
  "l24.2.agent_ready": 3,
  "l24.2.critical_admitted_in_default": true,
  "l24.2.critical_refused_in_reports": true,
  "l24.2.minutes": 3.2,
  "l24.2.node_count": 3,
  "l24.2.preempt_to_ready_s": 32.4,
  "l24.2.preempted_filler": true,
  "l24.2.quota_used_cpu_m": 200,
  "l24.2.reports_priority": -10,
  "l24.2.reports_running": 2,
  "l24.2.scaled_refusal": "",
  "l24.2.scaled_running": 4,
  "l24.2.tainted_nodes": 2
}

$ node --test challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs
✔ node-agent.yaml: every node is eligible (6.979818ms)
✔ node-agent.yaml: priority, a read-only hostPath, and requests and limits (2.520923ms)
✔ priority.yaml: kapra-critical and batch-low, neither the global default (0.519962ms)
✔ limitrange.yaml: defaults for the reports team (0.745123ms)
✔ team-reports.yaml: the quota as given, and a quota that stops kapra-critical (1.190516ms)
✔ report-worker.yaml: batch-low, and still no resources (0.424573ms)
✔ findings.md: every blank filled in (0.225923ms)
✔ facts: the agent, the reports, the fence and the preemption (0.385601ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 138.297015


$ node toolkit/cluster.mjs delete kc-c24
cluster.mjs: deleting kc-c24
cluster.mjs: done
cleanup done (script exit 0)
```
