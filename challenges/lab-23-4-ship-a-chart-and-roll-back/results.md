# Lab 23.4: ship a chart and roll back a bad release: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: The optional extra bad release with --wait was not run, so the history has exactly four revisions. diagnosis.md and values/release-1.1.yaml are the reference files.

Key numbers: Revision 2 (the upgrade without --wait) reported deployed while its new Pod stayed Pending with FailedScheduling, and the three 1.0.0 Pods kept serving (never fewer than 3 ready). The bad value is nodeSelector.pool. Revision 3 is Rollback to 1, revision 4 is the fixed upgrade shipped with --wait: deployed, 3 ready Pods of 1.1.0. The test passes (5 of 5).

```text
Before the lab: the cluster and the image
==================================================================

$ node toolkit/cluster.mjs delete kc-c23
cluster.mjs: no cluster kc-c23, nothing to delete

$ node toolkit/cluster.mjs create kc-c23
cluster.mjs: creating kc-c23 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c23-control-plane is Ready
cluster.mjs: current context is now kind-kc-c23
cluster.mjs: done in 48 s

$ kubectl config current-context
kind-kc-c23

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B 0.0s done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.7s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 17.83MB / 50.91MB 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.2s done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.2s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.4s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 1.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 1.3s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.0s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 7.3s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.6s done
#9 writing image sha256:6b73c02c53ec9548539a0692ee79da44b9abb6e757f5688be45e28d0c92a8fdf done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.7s

$ kind load docker-image daftar-api:1.0.0 --name kc-c23
Image: "daftar-api:1.0.0" with ID "sha256:6b73c02c53ec9548539a0692ee79da44b9abb6e757f5688be45e28d0c92a8fdf" not yet present on node "kc-c23-control-plane", loading...

# The test fails on the starter
$ node --test challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs
✖ values/release-1.1.yaml ships VERSION 1.1.0 and asks for no node label (1.907396ms)
✔ values/prod.yaml and the chart are unchanged (0.894219ms)
✖ diagnosis.md: four sections from your own evidence, and the bad values path (0.177748ms)
✖ helm: the chart lints, and renders the same Deployment with the prod and release values (70.406021ms)
✖ facts: the bad release, the rollback and the fixed release (1.169033ms)
ℹ tests 5
ℹ suites 0
ℹ pass 1
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 179.11777

✖ failing tests:

test at challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:41:1
✖ values/release-1.1.yaml ships VERSION 1.1.0 and asks for no node label (1.907396ms)
  AssertionError [ERR_ASSERTION]: release 1.1 still asks for a node label kc-c23 does not have
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:43:10)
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

test at challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:54:1
✖ diagnosis.md: four sections from your own evidence, and the bad values path (0.177748ms)
  AssertionError [ERR_ASSERTION]: diagnosis.md still has TODO
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:56:10)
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

test at challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:66:1
✖ helm: the chart lints, and renders the same Deployment with the prod and release values (70.406021ms)
  AssertionError [ERR_ASSERTION]: the render still has a nodeSelector
  + actual - expected
  
  + {
  +   pool: 'fast'
  + }
  - undefined
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:74:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: { pool: 'fast' },
    expected: undefined,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:96:1
✖ facts: the bad release, the rollback and the fixed release (1.169033ms)
  AssertionError [ERR_ASSERTION]: l23.4.bad_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
  l23.4.bad_status_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
  l23.4.pending_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
  l23.4.old_ready_min is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
  l23.4.new_ready_max is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
  l23.4.failed_scheduling_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
  l23.4.rollback_to_1 is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.final_status is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.final_version is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.final_has_nodeselector is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.ready is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.pending_now is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.file_has_nodeselector is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.diagnosis_value is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  l23.4.revisions is undefined: the goal is 4 (6 with the optional experiment)
  l23.4.history should hold Install complete, Upgrade complete, Rollback to 1 in that order, and end with a deployed Upgrade complete
  l23.4.final_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
  + actual - expected
  
  + [
  +   'l23.4.bad_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs',
  +   'l23.4.bad_status_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs',
  +   'l23.4.pending_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs',
  +   'l23.4.old_ready_min is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs',
  +   'l23.4.new_ready_max is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs',
  +   'l23.4.failed_scheduling_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs',
  +   'l23.4.rollback_to_1 is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.final_status is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.final_version is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.final_has_nodeselector is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.ready is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.pending_now is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.file_has_nodeselector is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.diagnosis_value is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record',
  +   'l23.4.revisions is undefined: the goal is 4 (6 with the optional experiment)',
  +   'l23.4.history should hold Install complete, Upgrade complete, Rollback to 1 in that order, and end with a deployed Upgrade complete',
  +   'l23.4.final_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs:110:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l23.4.bad_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs', 'l23.4.bad_status_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs', 'l23.4.pending_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs', 'l23.4.old_ready_min is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs', 'l23.4.new_ready_max is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs', 'l23.4.failed_scheduling_seen is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs', 'l23.4.rollback_to_1 is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.final_status is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.final_version is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.final_has_nodeselector is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.ready is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.pending_now is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.file_has_nodeselector is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.diagnosis_value is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record', 'l23.4.revisions is undefined: the goal is 4 (6 with the optional experiment)', 'l23.4.history should hold Install complete, Upgrade complete, Rollback to 1 in that order, and end with a deployed Upgrade complete', 'l23.4.final_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)


==================================================================
Release 1.0, then the bad release 1.1
==================================================================

$ helm lint challenges/lab-23-4-ship-a-chart-and-roll-back/chart/daftar-api
==> Linting challenges/lab-23-4-ship-a-chart-and-roll-back/chart/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

$ helm --kube-context kind-kc-c23 upgrade --install daftar-api challenges/lab-23-4-ship-a-chart-and-roll-back/chart/daftar-api -n kapra --create-namespace -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/prod.yaml
Release "daftar-api" does not exist. Installing it now.
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 12:14:22 2026
NAMESPACE: kapra
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
TEST SUITE: None

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Look before you ship 1.1 (kubectl diff exits 1 when there is a difference)
$ helm template daftar-api challenges/lab-23-4-ship-a-chart-and-roll-back/chart/daftar-api -n kapra -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/prod.yaml -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml | kubectl diff -n kapra -f -
diff -u -N /tmp/LIVE-1908696480/apps.v1.Deployment.kapra.daftar-api /tmp/MERGED-3249123257/apps.v1.Deployment.kapra.daftar-api
--- /tmp/LIVE-1908696480/apps.v1.Deployment.kapra.daftar-api	2026-12-14 12:14:25.765961768 +0000
+++ /tmp/MERGED-3249123257/apps.v1.Deployment.kapra.daftar-api	2026-12-14 12:14:25.766961784 +0000
@@ -6,12 +6,12 @@
     meta.helm.sh/release-name: daftar-api
     meta.helm.sh/release-namespace: kapra
   creationTimestamp: "2026-12-14T12:14:22Z"
-  generation: 1
+  generation: 2
   labels:
     app.kubernetes.io/instance: daftar-api
     app.kubernetes.io/managed-by: Helm
     app.kubernetes.io/name: daftar-api
-    app.kubernetes.io/version: 1.0.0
+    app.kubernetes.io/version: 1.1.0
     helm.sh/chart: daftar-api-0.3.0
     kc.lab: 23-4
   name: daftar-api
@@ -37,14 +37,14 @@
         app.kubernetes.io/instance: daftar-api
         app.kubernetes.io/managed-by: Helm
         app.kubernetes.io/name: daftar-api
-        app.kubernetes.io/version: 1.0.0
+        app.kubernetes.io/version: 1.1.0
         helm.sh/chart: daftar-api-0.3.0
         kc.lab: 23-4
     spec:
       containers:
       - env:
         - name: VERSION
-          value: 1.0.0
+          value: 1.1.0
         image: daftar-api:1.0.0
         imagePullPolicy: IfNotPresent
         name: daftar-api
@@ -70,6 +70,8 @@
         terminationMessagePath: /dev/termination-log
         terminationMessagePolicy: File
       dnsPolicy: ClusterFirst
+      nodeSelector:
+        pool: fast
       restartPolicy: Always
       schedulerName: default-scheduler
       securityContext: {}
diff -u -N /tmp/LIVE-1908696480/v1.Service.kapra.daftar-api /tmp/MERGED-3249123257/v1.Service.kapra.daftar-api
--- /tmp/LIVE-1908696480/v1.Service.kapra.daftar-api	2026-12-14 12:14:25.739961351 +0000
+++ /tmp/MERGED-3249123257/v1.Service.kapra.daftar-api	2026-12-14 12:14:25.739961351 +0000
@@ -9,7 +9,7 @@
     app.kubernetes.io/instance: daftar-api
     app.kubernetes.io/managed-by: Helm
     app.kubernetes.io/name: daftar-api
-    app.kubernetes.io/version: 1.0.0
+    app.kubernetes.io/version: 1.1.0
     helm.sh/chart: daftar-api-0.3.0
     kc.lab: 23-4
   name: daftar-api
(exit 1)

# Ship it the way the old pipeline did, with no wait
$ helm --kube-context kind-kc-c23 upgrade daftar-api challenges/lab-23-4-ship-a-chart-and-roll-back/chart/daftar-api -n kapra -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/prod.yaml -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml
Release "daftar-api" has been upgraded. Happy Helming!
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 12:14:25 2026
NAMESPACE: kapra
STATUS: deployed
REVISION: 2
DESCRIPTION: Upgrade complete
TEST SUITE: None

# watch.mjs (terminal 1, 60 s), while terminal 2 reads the evidence
$ node challenges/lab-23-4-ship-a-chart-and-roll-back/watch.mjs
$ kubectl get pods -n kapra
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-699f4c4578-d7dcj   1/1     Running   0          19s
daftar-api-699f4c4578-wjnff   1/1     Running   0          19s
daftar-api-699f4c4578-xwqkr   1/1     Running   0          19s
daftar-api-777874c6fc-4ldr7   0/1     Pending   0          16s

$ kubectl describe pod -n kapra -l app.kubernetes.io/instance=daftar-api | grep -E "^Name:|Node-Selectors|Status:|Warning|FailedScheduling"
Name:             daftar-api-699f4c4578-d7dcj
Status:           Running
Node-Selectors:              <none>
Name:             daftar-api-699f4c4578-wjnff
Status:           Running
Node-Selectors:              <none>
Name:             daftar-api-699f4c4578-xwqkr
Status:           Running
Node-Selectors:              <none>
Name:             daftar-api-777874c6fc-4ldr7
Status:           Pending
Node-Selectors:              pool=fast

$ helm history daftar-api -n kapra
REVISION	UPDATED                 	STATUS    	CHART           	APP VERSION	DESCRIPTION     
1       	Mon Dec 14 12:14:22 2026	superseded	daftar-api-0.3.0	1.0.0      	Install complete
2       	Mon Dec 14 12:14:25 2026	deployed  	daftar-api-0.3.0	1.0.0      	Upgrade complete

$ helm get values daftar-api -n kapra --revision 1
USER-SUPPLIED VALUES:
replicaCount: 3

$ helm get values daftar-api -n kapra --revision 2
USER-SUPPLIED VALUES:
env:
  VERSION: 1.1.0
nodeSelector:
  pool: fast
replicaCount: 3

(terminal 1: the output of watch.mjs)
context kind-kc-c23: ok
watching the Pods of revision 2 for 60 s, a sample every 2 s
t  0 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t  2 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t  4 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t  6 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t  8 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 10 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 12 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 14 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 16 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 18 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 21 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 23 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 25 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 27 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 29 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 31 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 33 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 35 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 37 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 39 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 41 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 43 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 45 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 47 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 49 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 51 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 53 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 55 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 57 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
t 59 s   Pending 1   ready 1.0.0 3   ready 1.1.0 0
helm said deployed for revision 2; Pending seen: yes; ready 1.0.0 Pods never fell below 3; ready 1.1.0 Pods: 0


==================================================================
Diagnose, roll back, fix forward
==================================================================

# diagnosis.md (the reference text) and the rollback
$ cp challenges/lab-23-4-ship-a-chart-and-roll-back/reference/diagnosis.md challenges/lab-23-4-ship-a-chart-and-roll-back/diagnosis.md   (the reference fix of this file)

$ cat challenges/lab-23-4-ship-a-chart-and-roll-back/diagnosis.md
# Diagnosis: release 1.1 of daftar-api (reference answer)

## What Helm said
Revision 2 (helm upgrade without --wait) printed STATUS: deployed within seconds.

## What the cluster said
One new Pod Pending, FailedScheduling: 0/1 nodes are available: 1 node(s) didn't match Pod's node affinity/selector. The three 1.0.0 Pods kept serving.

## The cause
helm get values --revision 2 has nodeSelector.pool: fast from the cloud team's template; revision 1 has none. No node in kc-c23 has the label pool.

## The fix and the proof
helm rollback daftar-api 1 (revision 3, Rollback to 1), removed nodeSelector from values/release-1.1.yaml in Git, shipped again with --wait --timeout 90s: revision 4 deployed, 3 ready Pods of 1.1.0.

Bad value (values path): nodeSelector.pool

$ helm --kube-context kind-kc-c23 rollback daftar-api 1 -n kapra
Rollback was a success! Happy Helming!

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=180s
deployment "daftar-api" successfully rolled out

# Fix values/release-1.1.yaml (the reference fix: no nodeSelector) and ship again with a wait
$ cp challenges/lab-23-4-ship-a-chart-and-roll-back/reference/values/release-1.1.yaml challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml
diff --git a/challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml b/challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml
index c6d1296..5be3593 100644
--- a/challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml
+++ b/challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml
@@ -1,5 +1,3 @@
 # release 1.1 of the api
 env:
   VERSION: "1.1.0"
-nodeSelector:
-  pool: fast

$ helm --kube-context kind-kc-c23 upgrade daftar-api challenges/lab-23-4-ship-a-chart-and-roll-back/chart/daftar-api -n kapra -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/prod.yaml -f challenges/lab-23-4-ship-a-chart-and-roll-back/values/release-1.1.yaml --wait --timeout 90s
Release "daftar-api" has been upgraded. Happy Helming!
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 12:15:27 2026
NAMESPACE: kapra
STATUS: deployed
REVISION: 4
DESCRIPTION: Upgrade complete
TEST SUITE: None

$ helm history daftar-api -n kapra
REVISION	UPDATED                 	STATUS    	CHART           	APP VERSION	DESCRIPTION     
1       	Mon Dec 14 12:14:22 2026	superseded	daftar-api-0.3.0	1.0.0      	Install complete
2       	Mon Dec 14 12:14:25 2026	superseded	daftar-api-0.3.0	1.0.0      	Upgrade complete
3       	Mon Dec 14 12:15:27 2026	superseded	daftar-api-0.3.0	1.0.0      	Rollback to 1   
4       	Mon Dec 14 12:15:27 2026	deployed  	daftar-api-0.3.0	1.0.0      	Upgrade complete

$ kubectl get pods -n kapra
NAME                          READY   STATUS      RESTARTS   AGE
daftar-api-57c69465db-hvmcs   1/1     Running     0          3s
daftar-api-57c69465db-mxn2h   1/1     Running     0          2s
daftar-api-57c69465db-qcpcp   1/1     Running     0          1s
daftar-api-699f4c4578-d7dcj   0/1     Completed   0          69s


==================================================================
Record the run and check it
==================================================================

$ node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record
context kind-kc-c23: ok
revision 1   superseded  Install complete
revision 2   superseded  Upgrade complete
revision 3   superseded  Rollback to 1
revision 4   deployed    Upgrade complete
newest values: VERSION 1.1.0, nodeSelector none; ready 3, Pending 0
values/release-1.1.yaml: nodeSelector gone; diagnosis names "nodeSelector.pool"
facts written: node toolkit/facts.js l23.4

$ node toolkit/facts.js l23.4
l23.4.bad_revision           = 2
l23.4.bad_status_seen        = "deployed"
l23.4.diagnosis_value        = "nodeSelector.pool"
l23.4.failed_scheduling_seen = true
l23.4.file_has_nodeselector  = false
l23.4.final_has_nodeselector = false
l23.4.final_revision         = 4
l23.4.final_status           = "deployed"
l23.4.final_version          = "1.1.0"
l23.4.history                = [{"revision":1,"status":"superseded","description":"Install complete"},{"revision":2,"status":"superseded","description":"Upgrade complete"},{"revision":3,"status":"superseded","description":"Rollback to 1"},{"revision":4,"status":"deployed","description":"Upgrade complete"}]
l23.4.new_ready_max          = 0
l23.4.old_ready_min          = 3
l23.4.pending_now            = 0
l23.4.pending_seen           = true
l23.4.ready                  = 3
l23.4.revisions              = 4
l23.4.rollback_to_1          = true

$ cat challenges/lab-23-4-ship-a-chart-and-roll-back/results.md
# Lab 23.4 results

Written by run.mjs --record on 2026-12-14T12:15:32.199Z: your own run, not the reference run.

```text
context kind-kc-c23: ok
revision 1   superseded  Install complete
revision 2   superseded  Upgrade complete
revision 3   superseded  Rollback to 1
revision 4   deployed    Upgrade complete
newest values: VERSION 1.1.0, nodeSelector none; ready 3, Pending 0
values/release-1.1.yaml: nodeSelector gone; diagnosis names "nodeSelector.pool"
facts written: node toolkit/facts.js l23.4
```

$ node --test challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs
✔ values/release-1.1.yaml ships VERSION 1.1.0 and asks for no node label (1.550176ms)
✔ values/prod.yaml and the chart are unchanged (0.630981ms)
✔ diagnosis.md: four sections from your own evidence, and the bad values path (0.45075ms)
✔ helm: the chart lints, and renders the same Deployment with the prod and release values (68.315675ms)
✔ facts: the bad release, the rollback and the fixed release (0.962331ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 183.335984

$ git add challenges/lab-23-4-ship-a-chart-and-roll-back facts.json

$ git commit -m "Lab 23.4: a bad release rolled back and fixed forward"
[main ca46814] Lab 23.4: a bad release rolled back and fixed forward
 6 files changed, 57 insertions(+), 30 deletions(-)
 delete mode 100644 challenges/lab-23-4-ship-a-chart-and-roll-back/reference/diagnosis.md
 delete mode 100644 challenges/lab-23-4-ship-a-chart-and-roll-back/reference/values/release-1.1.yaml
 create mode 100644 facts.json
```
