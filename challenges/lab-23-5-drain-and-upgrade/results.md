# Lab 23.5: drain and upgrade without downtime: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: The new cluster kc-c23b had one node (the README allows --nodes 1 for a small machine); the old cluster kc-c23 ran Kubernetes v1.36.4 on three nodes. The first drain was held by the stock-sync budget (minAvailable 1 with one copy), then stock-sync got two copies and the drain ran again while drain.mjs kept measuring. check-apis.mjs failed on the policy/v1beta1 budget first, then the reference apiVersion was laid over it.

Now in the course (2026-12-14): the first `kubectl apply -f app/` in the log said `namespaces "kapra" not found`, because the Deployment file came before the Namespace file in name order. The file is now `app/00-namespace.yaml` (both trees, with one line in the README and a row in its table). This run used the old name `namespace.yaml`.

Key numbers: Drain under load: 7372 requests, 0 failed, never fewer than 2 ready api Pods, the api budget allowed 0 at its lowest, stock-sync blocked the first drain and had at least 1 ready, the node was restarted and opened again. check-apis.mjs: 8 documents served on v1.37.0 after the fix. The move from v1.36.4 to v1.37.0: 200 smoke requests with 0 failed, then 1059 requests through the front (528 to the old cluster, 531 to the new one), 0 failed. The test passes (6 of 6).

```text
Before the lab: the old cluster (1.36.4, three nodes), the image, cloud-provider-kind
==================================================================

$ node toolkit/cluster.mjs delete kc-c23
cluster.mjs: no cluster kc-c23, nothing to delete

$ node toolkit/cluster.mjs create kc-c23 --nodes 3 --image kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed
cluster.mjs: creating kc-c23 from toolkit/kind/three-node.yaml (kindest/node:v1.36.4)
cluster.mjs: node kc-c23-control-plane is Ready
cluster.mjs: node kc-c23-worker is Ready
cluster.mjs: node kc-c23-worker2 is Ready
cluster.mjs: current context is now kind-kc-c23
cluster.mjs: done in 54 s

$ kubectl config current-context
kind-kc-c23

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c23-control-plane   Ready    control-plane   28s   v1.36.4
kc-c23-worker          Ready    <none>          16s   v1.36.4
kc-c23-worker2         Ready    <none>          17s   v1.36.4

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
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.0s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 5.24MB / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.2s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 11.53MB / 50.91MB 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.6s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 3.6s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.5s done
#9 writing image sha256:27d6cf56fb2924fbbcc8e0a2db65a1348fc8e1feffff800c15793f8234f4df65 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.5s

$ kind load docker-image daftar-api:1.0.0 --name kc-c23
Image: "daftar-api:1.0.0" with ID "sha256:27d6cf56fb2924fbbcc8e0a2db65a1348fc8e1feffff800c15793f8234f4df65" not yet present on node "kc-c23-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:27d6cf56fb2924fbbcc8e0a2db65a1348fc8e1feffff800c15793f8234f4df65" not yet present on node "kc-c23-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:27d6cf56fb2924fbbcc8e0a2db65a1348fc8e1feffff800c15793f8234f4df65" not yet present on node "kc-c23-worker2", loading...

$ sudo cloud-provider-kind   (in the background, log kept)

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-5-drain-and-upgrade/app/
namespace/kapra created
service/daftar-api created
deployment.apps/stock-sync created
poddisruptionbudget.policy/stock-sync created
Error from server (NotFound): error when creating "challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml": namespaces "kapra" not found
(exit 1)

$ kubectl --context kind-kc-c23 rollout status deployment/daftar-api -n kapra --timeout=180s
Error from server (NotFound): deployments.apps "daftar-api" not found
(exit 1)

# The test fails on the starter
$ node --test challenges/lab-23-5-drain-and-upgrade/test.mjs
✖ app/deployment.yaml: ready before traffic, a wait before SIGTERM, a grace period (12.325117ms)
✖ app/pdb.yaml: a policy/v1 budget for the api that keeps 2 of 3 and allows 1 (0.371393ms)
✖ app/stock-sync.yaml: two copies, and the budget unchanged (4.460887ms)
✖ upgrade/coredns-pdb.yaml: a version the new cluster serves, the same budget (6.640032ms)
✖ facts: the drain, the API check and the move (5.621981ms)
✖ kind: the old cluster is gone, the new one still runs (101.472112ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 401.397775

✖ failing tests:

test at challenges/lab-23-5-drain-and-upgrade/test.mjs:41:1
✖ app/deployment.yaml: ready before traffic, a wait before SIGTERM, a grace period (12.325117ms)
  AssertionError [ERR_ASSERTION]: the api stops at once and its replacement gets traffic before it is ready (readiness on /ready 8080, a preStop sleep of 3 s or more, a grace period longer than the sleep plus 1; chapters 6.2 and 6.4)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:48:10)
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

test at challenges/lab-23-5-drain-and-upgrade/test.mjs:54:1
✖ app/pdb.yaml: a policy/v1 budget for the api that keeps 2 of 3 and allows 1 (0.371393ms)
  AssertionError [ERR_ASSERTION]: app/pdb.yaml does not exist yet
      at docs (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:55:13)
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

test at challenges/lab-23-5-drain-and-upgrade/test.mjs:67:1
✖ app/stock-sync.yaml: two copies, and the budget unchanged (4.460887ms)
  AssertionError [ERR_ASSERTION]: one copy with minAvailable 1 allows no disruption, so every drain of its node waits for ever
  
  1 !== 2
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:72:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-5-drain-and-upgrade/test.mjs:77:1
✖ upgrade/coredns-pdb.yaml: a version the new cluster serves, the same budget (6.640032ms)
  AssertionError [ERR_ASSERTION]: policy/v1beta1 is no longer served as of 1.25
  + actual - expected
  
  + 'policy/v1beta1'
  - 'policy/v1'
              ^
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:79:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'policy/v1beta1',
    expected: 'policy/v1',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-5-drain-and-upgrade/test.mjs:104:1
✖ facts: the drain, the API check and the move (5.621981ms)
  AssertionError [ERR_ASSERTION]: l23.5.drain_total_requests is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.drain_failed_requests is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.drain_ready_api_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.drain_api_pdb_allowed_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.drain_stock_sync_blocked is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.drain_stock_sync_ready_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.node_restarted is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.uncordoned is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs
  l23.5.apis_checked_context is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
  l23.5.apis_checked_count is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
  l23.5.apis_not_served_count is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
  l23.5.apis_server_version is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
  l23.5.smoke_failed is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  l23.5.move_total_requests is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  l23.5.move_failed_requests is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  l23.5.move_requests_old is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  l23.5.move_requests_new is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  l23.5.platform_budget_on_new is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  l23.5.old_server_minor and new_server_minor are missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs
  + actual - expected
  
  + [
  +   'l23.5.drain_total_requests is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.drain_failed_requests is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.drain_ready_api_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.drain_api_pdb_allowed_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.drain_stock_sync_blocked is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.drain_stock_sync_ready_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.node_restarted is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.uncordoned is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs',
  +   'l23.5.apis_checked_context is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b',
  +   'l23.5.apis_checked_count is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b',
  +   'l23.5.apis_not_served_count is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b',
  +   'l23.5.apis_server_version is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b',
  +   'l23.5.smoke_failed is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs',
  +   'l23.5.move_total_requests is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs',
  +   'l23.5.move_failed_requests is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs',
  +   'l23.5.move_requests_old is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs',
  +   'l23.5.move_requests_new is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs',
  +   'l23.5.platform_budget_on_new is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs',
  +   'l23.5.old_server_minor and new_server_minor are missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:116:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l23.5.drain_total_requests is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.drain_failed_requests is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.drain_ready_api_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.drain_api_pdb_allowed_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.drain_stock_sync_blocked is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.drain_stock_sync_ready_min is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.node_restarted is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.uncordoned is missing: node challenges/lab-23-5-drain-and-upgrade/drain.mjs', 'l23.5.apis_checked_context is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b', 'l23.5.apis_checked_count is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b', 'l23.5.apis_not_served_count is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b', 'l23.5.apis_server_version is missing: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b', 'l23.5.smoke_failed is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs', 'l23.5.move_total_requests is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs', 'l23.5.move_failed_requests is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs', 'l23.5.move_requests_old is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs', 'l23.5.move_requests_new is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs', 'l23.5.platform_budget_on_new is missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs', 'l23.5.old_server_minor and new_server_minor are missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-5-drain-and-upgrade/test.mjs:119:1
✖ kind: the old cluster is gone, the new one still runs (101.472112ms)
  AssertionError [ERR_ASSERTION]: delete the old cluster when you trust the new one: node toolkit/cluster.mjs delete kc-c23
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-5-drain-and-upgrade/test.mjs:130:10)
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


==================================================================
The drain
==================================================================

# Fix app/deployment.yaml and write app/pdb.yaml (the reference fix), apply app/
$ cp challenges/lab-23-5-drain-and-upgrade/reference/app/deployment.yaml challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml   (the reference fix of this file)

$ cp challenges/lab-23-5-drain-and-upgrade/reference/app/pdb.yaml challenges/lab-23-5-drain-and-upgrade/app/pdb.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml
diff --git a/challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml b/challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml
index d0571dd..98f5c1d 100644
--- a/challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml
+++ b/challenges/lab-23-5-drain-and-upgrade/app/deployment.yaml
@@ -1,4 +1,4 @@
-# The api as it runs today: no readiness probe, no preStop hook, no grace period.
+# Reference answer for lab 23.5: ready before traffic, a short wait before SIGTERM, time to drain.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -18,6 +18,7 @@ spec:
         app: daftar-api
         kc.lab: "23-5"
     spec:
+      terminationGracePeriodSeconds: 15
       topologySpreadConstraints:
         - maxSkew: 1
           topologyKey: kubernetes.io/hostname
@@ -37,6 +38,15 @@ spec:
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

$ cat challenges/lab-23-5-drain-and-upgrade/app/pdb.yaml
# Reference answer for lab 23.5: one api copy may move at a time.
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: daftar-api
  namespace: kapra
  labels: { kc.lab: "23-5" }
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels:
      app: daftar-api

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-5-drain-and-upgrade/app/
deployment.apps/daftar-api created
namespace/kapra unchanged
poddisruptionbudget.policy/daftar-api created
service/daftar-api unchanged
deployment.apps/stock-sync unchanged
poddisruptionbudget.policy/stock-sync configured

$ kubectl --context kind-kc-c23 rollout status deployment/daftar-api -n kapra --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     8s
stock-sync   1               N/A               0                     10s

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-6b67894569-dcs9q   1/1     Running   0          8s    10.244.2.3   kc-c23-worker    <none>           <none>
daftar-api-6b67894569-hx69q   1/1     Running   0          8s    10.244.1.3   kc-c23-worker2   <none>           <none>
daftar-api-6b67894569-v7lhp   1/1     Running   0          8s    10.244.1.2   kc-c23-worker2   <none>           <none>
stock-sync-86b59798f5-cfg84   1/1     Running   0          10s   10.244.2.2   kc-c23-worker    <none>           <none>

# Terminal 1: drain.mjs, in the background; its output follows when it ends
$ node challenges/lab-23-5-drain-and-upgrade/drain.mjs
(terminal 1 printed: drain this node now, in terminal B: kubectl drain kc-c23-worker --ignore-daemonsets --timeout=120s)

# Terminal 2: drain the node
$ kubectl --context kind-kc-c23 drain kc-c23-worker --ignore-daemonsets --timeout=120s
node/kc-c23-worker cordoned
Warning: ignoring DaemonSet-managed Pods: kube-system/kindnet-r9bgv, kube-system/kube-proxy-sv5jc
evicting pod kapra/stock-sync-86b59798f5-cfg84
evicting pod kapra/daftar-api-6b67894569-dcs9q
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
pod/daftar-api-6b67894569-dcs9q evicted
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/stock-sync-86b59798f5-cfg84
There are pending pods in node "kc-c23-worker" when an error occurred: error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra": global timeout reached: 2m0s
pod/stock-sync-86b59798f5-cfg84
error: unable to drain node "kc-c23-worker" due to error: error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra": global timeout reached: 2m0s, continuing command...
There are pending nodes to be drained:
 kc-c23-worker
error when evicting pods/"stock-sync-86b59798f5-cfg84" -n "kapra": global timeout reached: 2m0s
(exit 1)

$ kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     2m20s
stock-sync   1               N/A               0                     2m22s

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-6b67894569-hx69q   1/1     Running   0          2m20s   10.244.1.3   kc-c23-worker2   <none>           <none>
daftar-api-6b67894569-kj2zp   1/1     Running   0          2m      10.244.1.4   kc-c23-worker2   <none>           <none>
daftar-api-6b67894569-v7lhp   1/1     Running   0          2m20s   10.244.1.2   kc-c23-worker2   <none>           <none>
stock-sync-86b59798f5-cfg84   1/1     Running   0          2m22s   10.244.2.2   kc-c23-worker    <none>           <none>

# The drain is held: stock-sync has one copy and a budget of minAvailable 1. The team says two copies are safe (the reference fix)
$ cp challenges/lab-23-5-drain-and-upgrade/reference/app/stock-sync.yaml challenges/lab-23-5-drain-and-upgrade/app/stock-sync.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-5-drain-and-upgrade/app/stock-sync.yaml
diff --git a/challenges/lab-23-5-drain-and-upgrade/app/stock-sync.yaml b/challenges/lab-23-5-drain-and-upgrade/app/stock-sync.yaml
index ed25312..a297431 100644
--- a/challenges/lab-23-5-drain-and-upgrade/app/stock-sync.yaml
+++ b/challenges/lab-23-5-drain-and-upgrade/app/stock-sync.yaml
@@ -8,7 +8,7 @@ metadata:
     app: stock-sync
     kc.lab: "23-5"
 spec:
-  replicas: 1
+  replicas: 2
   selector:
     matchLabels:
       app: stock-sync

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-5-drain-and-upgrade/app/
deployment.apps/daftar-api unchanged
namespace/kapra unchanged
poddisruptionbudget.policy/daftar-api configured
service/daftar-api unchanged
deployment.apps/stock-sync configured
poddisruptionbudget.policy/stock-sync configured

$ kubectl --context kind-kc-c23 rollout status deployment/stock-sync -n kapra --timeout=180s
Waiting for deployment "stock-sync" rollout to finish: 1 of 2 updated replicas are available...
deployment "stock-sync" successfully rolled out

$ kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     2m22s
stock-sync   1               N/A               1                     2m24s

# Drain again, while drain.mjs keeps measuring
$ kubectl --context kind-kc-c23 drain kc-c23-worker --ignore-daemonsets --timeout=180s
node/kc-c23-worker already cordoned
Warning: ignoring DaemonSet-managed Pods: kube-system/kindnet-r9bgv, kube-system/kube-proxy-sv5jc
evicting pod kapra/stock-sync-86b59798f5-cfg84
pod/stock-sync-86b59798f5-cfg84 evicted
node/kc-c23-worker drained

$ kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     2m23s
stock-sync   1               N/A               1                     2m25s

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-6b67894569-hx69q   1/1     Running   0          2m23s   10.244.1.3   kc-c23-worker2   <none>           <none>
daftar-api-6b67894569-kj2zp   1/1     Running   0          2m3s    10.244.1.4   kc-c23-worker2   <none>           <none>
daftar-api-6b67894569-v7lhp   1/1     Running   0          2m23s   10.244.1.2   kc-c23-worker2   <none>           <none>
stock-sync-86b59798f5-gmhlc   1/1     Running   0          1s      10.244.1.6   kc-c23-worker2   <none>           <none>
stock-sync-86b59798f5-rwng9   1/1     Running   0          2s      10.244.1.5   kc-c23-worker2   <none>           <none>

# Patch the node: restart it, wait until it is Ready, open it again
$ docker restart kc-c23-worker
kc-c23-worker

$ kubectl --context kind-kc-c23 wait --for=condition=Ready node/kc-c23-worker --timeout=180s
node/kc-c23-worker condition met

$ kubectl --context kind-kc-c23 uncordon kc-c23-worker
node/kc-c23-worker uncordoned

$ node challenges/lab-23-5-drain-and-upgrade/drain.mjs   (the output of terminal 1)
context guard: ok (kind-kc-c23)
load: http://172.18.0.5:80/   target 80 requests a second
drain this node now, in terminal B: kubectl drain kc-c23-worker --ignore-daemonsets --timeout=120s
drain: requests 7372   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
drained node:            kc-c23-worker
fewest Ready api Pods:   2
api budget allowed, lowest:  0
stock-sync Ready, lowest:    1
next: patch the node with docker restart kc-c23-worker, then kubectl uncordon kc-c23-worker
node restarted and uncordoned: yes
facts written: node toolkit/facts.js l23.5

$ kubectl --context kind-kc-c23 get nodes
NAME                   STATUS   ROLES           AGE     VERSION
kc-c23-control-plane   Ready    control-plane   3m37s   v1.36.4
kc-c23-worker          Ready    <none>          3m25s   v1.36.4
kc-c23-worker2         Ready    <none>          3m26s   v1.36.4

$ node toolkit/facts.js l23.5
l23.5.drain_api_pdb_allowed_min  = 0
l23.5.drain_failed_requests      = 0
l23.5.drain_ready_api_min        = 2
l23.5.drain_stock_sync_blocked   = true
l23.5.drain_stock_sync_ready_min = 1
l23.5.drain_total_requests       = 7372
l23.5.node_restarted             = true
l23.5.uncordoned                 = true


==================================================================
The new cluster: check every manifest before anything is applied
==================================================================

$ kubectl --context kind-kc-c23 version
Client Version: v1.37.2
Kustomize Version: v5.8.1
Server Version: v1.36.4

$ node toolkit/cluster.mjs create kc-c23b --nodes 1
cluster.mjs: creating kc-c23b from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c23b-control-plane is Ready
cluster.mjs: current context is now kind-kc-c23b
cluster.mjs: done in 41 s

$ kind load docker-image daftar-api:1.0.0 --name kc-c23b
Image: "daftar-api:1.0.0" with ID "sha256:27d6cf56fb2924fbbcc8e0a2db65a1348fc8e1feffff800c15793f8234f4df65" not yet present on node "kc-c23b-control-plane", loading...

# check-apis.mjs on the starter files
$ node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
context kind-kc-c23b: server v1.37.0
served       apps/v1          Deployment            deployment.yaml
served       v1               Namespace             namespace.yaml
served       policy/v1        PodDisruptionBudget   pdb.yaml
served       v1               Service               service.yaml
served       apps/v1          Deployment            stock-sync.yaml
served       policy/v1        PodDisruptionBudget   stock-sync.yaml
served       v1               Namespace             upgrade/kapra-namespace.yaml
NOT SERVED   policy/v1beta1   PodDisruptionBudget   upgrade/coredns-pdb.yaml   see the Deprecated API Migration Guide
(exit 1)

# The platform team's file uses policy/v1beta1: change only the apiVersion (the reference fix)
$ cp challenges/lab-23-5-drain-and-upgrade/reference/upgrade/coredns-pdb.yaml challenges/lab-23-5-drain-and-upgrade/upgrade/coredns-pdb.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-5-drain-and-upgrade/upgrade/coredns-pdb.yaml
diff --git a/challenges/lab-23-5-drain-and-upgrade/upgrade/coredns-pdb.yaml b/challenges/lab-23-5-drain-and-upgrade/upgrade/coredns-pdb.yaml
index 4773b6b..90aedbd 100644
--- a/challenges/lab-23-5-drain-and-upgrade/upgrade/coredns-pdb.yaml
+++ b/challenges/lab-23-5-drain-and-upgrade/upgrade/coredns-pdb.yaml
@@ -1,5 +1,5 @@
 # The platform team's file for every new cluster, from an old runbook: a budget for CoreDNS.
-apiVersion: policy/v1beta1
+apiVersion: policy/v1
 kind: PodDisruptionBudget
 metadata:
   name: coredns

$ node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
context kind-kc-c23b: server v1.37.0
served       apps/v1          Deployment            deployment.yaml
served       v1               Namespace             namespace.yaml
served       policy/v1        PodDisruptionBudget   pdb.yaml
served       v1               Service               service.yaml
served       apps/v1          Deployment            stock-sync.yaml
served       policy/v1        PodDisruptionBudget   stock-sync.yaml
served       policy/v1        PodDisruptionBudget   upgrade/coredns-pdb.yaml
served       v1               Namespace             upgrade/kapra-namespace.yaml

$ kubectl --context kind-kc-c23b apply -f challenges/lab-23-5-drain-and-upgrade/upgrade/
poddisruptionbudget.policy/coredns created
namespace/kapra created

$ kubectl --context kind-kc-c23b apply -f challenges/lab-23-5-drain-and-upgrade/app/
deployment.apps/daftar-api created
namespace/kapra unchanged
poddisruptionbudget.policy/daftar-api created
service/daftar-api created
deployment.apps/stock-sync created
poddisruptionbudget.policy/stock-sync created

$ kubectl --context kind-kc-c23b rollout status deployment/daftar-api -n kapra --timeout=240s
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c23b rollout status deployment/stock-sync -n kapra --timeout=240s
deployment "stock-sync" successfully rolled out

$ kubectl --context kind-kc-c23b get pods -n kapra -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE                    NOMINATED NODE   READINESS GATES
daftar-api-797564f78d-5nllt   1/1     Running   0          9s    10.244.0.5   kc-c23b-control-plane   <none>           <none>
daftar-api-797564f78d-fxw2m   1/1     Running   0          9s    10.244.0.6   kc-c23b-control-plane   <none>           <none>
daftar-api-797564f78d-kxshp   1/1     Running   0          9s    10.244.0.7   kc-c23b-control-plane   <none>           <none>
stock-sync-7d5547db9c-hhv88   1/1     Running   0          9s    10.244.0.8   kc-c23b-control-plane   <none>           <none>
stock-sync-7d5547db9c-ll7b9   1/1     Running   0          9s    10.244.0.9   kc-c23b-control-plane   <none>           <none>

# move.mjs: smoke test, load through a front, switch the front to the new cluster
$ node challenges/lab-23-5-drain-and-upgrade/move.mjs
context guard: ok (kind-kc-c23, kind-kc-c23b)
platform budget coredns on kc-c23b: yes
old kc-c23:  server v1.36.4   3 api Pods Ready   http://172.18.0.5:80
new kc-c23b: server v1.37.0   3 api Pods Ready   http://172.18.0.7:80
smoke test of the new cluster: 200 requests, failed 0
front: http://127.0.0.1:40893  ->  old kc-c23
switch: front  ->  new kc-c23b
move: requests 1059   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
to old cluster 528, to new cluster 531
old cluster still running: delete it when you trust the new one
facts written: node toolkit/facts.js l23.5

$ node toolkit/cluster.mjs delete kc-c23
cluster.mjs: deleting kc-c23
cluster.mjs: done

$ node toolkit/facts.js l23.5
l23.5.apis_checked_context       = "kind-kc-c23b"
l23.5.apis_checked_count         = 8
l23.5.apis_not_served_count      = 0
l23.5.apis_server_version        = "v1.37.0"
l23.5.drain_api_pdb_allowed_min  = 0
l23.5.drain_failed_requests      = 0
l23.5.drain_ready_api_min        = 2
l23.5.drain_stock_sync_blocked   = true
l23.5.drain_stock_sync_ready_min = 1
l23.5.drain_total_requests       = 7372
l23.5.kubectl_client_minor       = 37
l23.5.kubectl_client_version     = "v1.37.2"
l23.5.move_failed_requests       = 0
l23.5.move_http5xx_requests      = 0
l23.5.move_refused_requests      = 0
l23.5.move_requests_new          = 531
l23.5.move_requests_old          = 528
l23.5.move_reset_requests        = 0
l23.5.move_timeout_requests      = 0
l23.5.move_total_requests        = 1059
l23.5.new_server_minor           = 37
l23.5.new_server_version         = "v1.37.0"
l23.5.node_restarted             = true
l23.5.old_server_minor           = 36
l23.5.old_server_version         = "v1.36.4"
l23.5.platform_budget_on_new     = true
l23.5.smoke_failed               = 0
l23.5.smoke_requests             = 200
l23.5.uncordoned                 = true

$ cat challenges/lab-23-5-drain-and-upgrade/results.md
# Lab 23.5 results

Your own run, not the reference run.

## The drain

```text
drain: requests 7372   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
drained node:            kc-c23-worker
fewest Ready api Pods:   2
api budget allowed, lowest:  0
stock-sync Ready, lowest:    1
node restarted and uncordoned: yes
```

## The move

```text
old kc-c23:  server v1.36.4   3 api Pods Ready   http://172.18.0.5:80
new kc-c23b: server v1.37.0   3 api Pods Ready   http://172.18.0.7:80
smoke test of the new cluster: 200 requests, failed 0
front: http://127.0.0.1:40893  ->  old kc-c23
switch: front  ->  new kc-c23b
move: requests 1059   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
to old cluster 528, to new cluster 531
old cluster still running: delete it when you trust the new one
```


==================================================================
Test (before kc-c23b is deleted), commit, facts.json
==================================================================

$ node --test challenges/lab-23-5-drain-and-upgrade/test.mjs
✔ app/deployment.yaml: ready before traffic, a wait before SIGTERM, a grace period (3.967219ms)
✔ app/pdb.yaml: a policy/v1 budget for the api that keeps 2 of 3 and allows 1 (0.59333ms)
✔ app/stock-sync.yaml: two copies, and the budget unchanged (2.37251ms)
✔ upgrade/coredns-pdb.yaml: a version the new cluster serves, the same budget (0.992563ms)
✔ facts: the drain, the API check and the move (0.697211ms)
✔ kind: the old cluster is gone, the new one still runs (39.446915ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 162.508835

$ git add challenges/lab-23-5-drain-and-upgrade facts.json

$ git commit -m "Lab 23.5: drain and upgrade without downtime"
[main 9c9b83d] Lab 23.5: drain and upgrade without downtime
 9 files changed, 68 insertions(+), 130 deletions(-)
 rename challenges/lab-23-5-drain-and-upgrade/{reference => }/app/pdb.yaml (100%)
 delete mode 100644 challenges/lab-23-5-drain-and-upgrade/reference/app/deployment.yaml
 delete mode 100644 challenges/lab-23-5-drain-and-upgrade/reference/app/stock-sync.yaml
 delete mode 100644 challenges/lab-23-5-drain-and-upgrade/reference/upgrade/coredns-pdb.yaml
 create mode 100644 facts.json
```
