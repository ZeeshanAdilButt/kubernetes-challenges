# Challenge 11, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0; kc-c11 on v1.36.4), kubectl v1.37.2, cloud-provider-kind v0.12.0 and Node.js 24, Docker Engine 28.0.4. Run 49276113994 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `runbook.md` (committed before kc-c11b existed) and the reference `app/pdb.yaml` (policy/v1) laid over the starter after check-apis had failed once. kc-c11b was created with `--nodes 1` on kindest/node v1.37.0, which the README allows on a small machine; the three daftar-api Pods all run on that node.

Key numbers: `check-apis.mjs` on the new cluster said `NOT SERVED   policy/v1beta1   PodDisruptionBudget   pdb.yaml` with exit 1, then **3 of 3** served after the fix. The smoke test of the new cluster was **200 requests, 0 failed**. The move through the front: **1061** requests, **0** failed (**530** to the old cluster, **531** to the new one). Servers v1.36.4 and v1.37.0, kubectl v1.37.2. The old cluster was deleted before the test, which passes with only kc-c11b left.

Note: an earlier run of this part, taken with the node-restart mistake of part 1 in the old cluster, had 1 request answered 502 in the move. In this run, with the same files, there was none, so treat one failed request as a possible runner effect.

```text
Part 2: upgrade by replacement
==================================================================

# Steps 2 and 3: the old cluster
$ kubectl --context kind-kc-c11 get nodes
NAME                   STATUS   ROLES           AGE    VERSION
kc-c11-control-plane   Ready    control-plane   2m2s   v1.36.4
kc-c11-worker          Ready    <none>          112s   v1.36.4
kc-c11-worker2         Ready    <none>          112s   v1.36.4

$ kubectl version --context kind-kc-c11
Client Version: v1.37.2
Kustomize Version: v5.8.1
Server Version: v1.36.4

# Step 4: the test fails on purpose
$ node --test challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs
✖ app/pdb.yaml uses an apiVersion the new cluster serves (3.246635ms)
✔ app/pdb.yaml still keeps 2 of 3 Pods and allows 1 (0.801582ms)
✖ runbook.md has every blank filled (0.297608ms)
✖ check-apis.mjs found every file served by kind-kc-c11b (0.396774ms)
✖ the new cluster is exactly one minor newer (0.255639ms)
✖ the smoke test and the move failed nothing, and both clusters served (0.305352ms)
✖ the old cluster is gone and the new one is left (39.273361ms)
ℹ tests 7
ℹ suites 0
ℹ pass 1
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 137.720287

✖ failing tests:

test at challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:30:1
✖ app/pdb.yaml uses an apiVersion the new cluster serves (3.246635ms)
  AssertionError [ERR_ASSERTION]: app/pdb.yaml uses policy/v1beta1, which is no longer served as of 1.25: use policy/v1
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:32:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'policy/v1beta1',
    expected: 'policy/v1beta1',
    operator: 'notStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:48:1
✖ runbook.md has every blank filled (0.297608ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in runbook.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:50:10)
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

test at challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:55:1
✖ check-apis.mjs found every file served by kind-kc-c11b (0.396774ms)
  AssertionError [ERR_ASSERTION]: c11.p2.apis_checked_context is missing: run node challenges/challenge-11-operations/part-2-upgrade-by-replacement/check-apis.mjs kind-kc-c11b
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:56:15)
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

test at challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:61:1
✖ the new cluster is exactly one minor newer (0.255639ms)
  AssertionError [ERR_ASSERTION]: c11.p2.old_server_minor is missing: run node challenges/challenge-11-operations/part-2-upgrade-by-replacement/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:62:20)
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

test at challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:67:1
✖ the smoke test and the move failed nothing, and both clusters served (0.305352ms)
  AssertionError [ERR_ASSERTION]: c11.p2.smoke_failed is missing: run node challenges/challenge-11-operations/part-2-upgrade-by-replacement/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:68:16)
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

test at challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:75:1
✖ the old cluster is gone and the new one is left (39.273361ms)
  AssertionError [ERR_ASSERTION]: the old cluster kc-c11 still exists: delete it when you trust the new one
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs:82:10)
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

# Steps 5 and 6: the plan (the reference runbook), committed before kc-c11b exists
$ cp challenges/challenge-11-operations/part-2-upgrade-by-replacement/reference/runbook.md challenges/challenge-11-operations/part-2-upgrade-by-replacement/runbook.md   (the reference fix of this file)

$ git diff --stat -- challenges/challenge-11-operations/part-2-upgrade-by-replacement/runbook.md
 .../part-2-upgrade-by-replacement/runbook.md         | 20 ++++++++++----------
 1 file changed, 10 insertions(+), 10 deletions(-)

$ git add challenges/challenge-11-operations/part-2-upgrade-by-replacement/runbook.md && git commit -m "Challenge 11 part 2: my upgrade plan"
[main fa90a00] Challenge 11 part 2: my upgrade plan
 1 file changed, 10 insertions(+), 10 deletions(-)

# Steps 7 to 9: the new cluster (one node, see the top of this script)
$ node toolkit/cluster.mjs create kc-c11b --nodes 1
cluster.mjs: creating kc-c11b from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c11b-control-plane is Ready
cluster.mjs: current context is now kind-kc-c11b
cluster.mjs: done in 44 s

$ kind load docker-image daftar-api:1.0.0 --name kc-c11b
Image: "daftar-api:1.0.0" with ID "sha256:37c2383f6ba61f6e7b865facd394de0f741a21bc8024f316451719a55d232cc0" not yet present on node "kc-c11b-control-plane", loading...

# The image on every node of kc-c11b (crictl images)
kc-c11b-control-plane: daftar-api:1.0.0 present

$ kubectl --context kind-kc-c11b get nodes
NAME                    STATUS   ROLES           AGE   VERSION
kc-c11b-control-plane   Ready    control-plane   34s   v1.37.0

# Step 10: check-apis on the new cluster: the budget file is NOT SERVED
$ node challenges/challenge-11-operations/part-2-upgrade-by-replacement/check-apis.mjs kind-kc-c11b
context kind-kc-c11b: server v1.37.0
served       apps/v1          Deployment            deployment.yaml
served       v1               Service               service.yaml
NOT SERVED   policy/v1beta1   PodDisruptionBudget   pdb.yaml   see the Deprecated API Migration Guide
(exit 1)

# Step 11: change app/pdb.yaml to apiVersion: policy/v1
$ cp challenges/challenge-11-operations/part-2-upgrade-by-replacement/reference/app/pdb.yaml challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/pdb.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/pdb.yaml
diff --git a/challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/pdb.yaml b/challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/pdb.yaml
index 7cf92ce..6dbce2f 100644
--- a/challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/pdb.yaml
+++ b/challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/pdb.yaml
@@ -1,5 +1,4 @@
-# A teammate put an old header from a runbook on a newer body.
-apiVersion: policy/v1beta1
+apiVersion: policy/v1
 kind: PodDisruptionBudget
 metadata:
   name: daftar-api

# Step 12: every line served
$ node challenges/challenge-11-operations/part-2-upgrade-by-replacement/check-apis.mjs kind-kc-c11b
context kind-kc-c11b: server v1.37.0
served       apps/v1          Deployment            deployment.yaml
served       policy/v1        PodDisruptionBudget   pdb.yaml
served       v1               Service               service.yaml

# Steps 13 to 15: deploy the same files on the new cluster
$ kubectl --context kind-kc-c11b apply -f challenges/challenge-11-operations/part-2-upgrade-by-replacement/app/
deployment.apps/daftar-api created
poddisruptionbudget.policy/daftar-api created
service/daftar-api created

$ kubectl --context kind-kc-c11b rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c11b get service daftar-api
NAME         TYPE           CLUSTER-IP   EXTERNAL-IP   PORT(S)        AGE
daftar-api   LoadBalancer   10.96.6.85   172.18.0.7    80:31222/TCP   9s

# Step 16: run.mjs: versions, smoke test, the move through the front
$ node challenges/challenge-11-operations/part-2-upgrade-by-replacement/run.mjs
context guard: ok (kind-kc-c11, kind-kc-c11b)
old kc-c11:  server v1.36.4   3 Pods Ready   http://172.18.0.5:80
new kc-c11b: server v1.37.0   3 Pods Ready   http://172.18.0.7:80
smoke test of the new cluster: 200 requests, failed 0
front: http://127.0.0.1:35753  ->  old kc-c11
switch: front  ->  new kc-c11b
move: requests 1061   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
to old cluster 530, to new cluster 531
old cluster still running: delete it when you trust the new one
facts written: c11.p2 (node toolkit/facts.js c11.p2)

# Step 17: the old cluster still serves
$ kubectl --context kind-kc-c11 get pods -l app=daftar-api
NAME                         READY   STATUS    RESTARTS   AGE
daftar-api-6d7f6cc66-9h2rh   1/1     Running   0          101s
daftar-api-6d7f6cc66-dlk6j   1/1     Running   0          111s
daftar-api-6d7f6cc66-rnmf7   1/1     Running   0          2m4s

# Steps 18 and 19: delete the old cluster, then only the new context is left
$ node toolkit/cluster.mjs delete kc-c11
cluster.mjs: deleting kc-c11
cluster.mjs: done

$ kubectl config get-contexts
CURRENT   NAME           CLUSTER        AUTHINFO       NAMESPACE
*         kind-kc-c11b   kind-kc-c11b   kind-kc-c11b   

# Steps 20 and 21: the facts and the test (while kc-c11b still exists)
$ node toolkit/facts.js c11.p2
c11.p2.apis_checked_context   = "kind-kc-c11b"
c11.p2.apis_checked_count     = 3
c11.p2.apis_not_served_count  = 0
c11.p2.apis_server_version    = "v1.37.0"
c11.p2.kubectl_client_minor   = 37
c11.p2.kubectl_client_version = "v1.37.2"
c11.p2.move_failed_requests   = 0
c11.p2.move_http5xx_requests  = 0
c11.p2.move_refused_requests  = 0
c11.p2.move_requests_new      = 531
c11.p2.move_requests_old      = 530
c11.p2.move_reset_requests    = 0
c11.p2.move_timeout_requests  = 0
c11.p2.move_total_requests    = 1061
c11.p2.new_server_minor       = 37
c11.p2.new_server_version     = "v1.37.0"
c11.p2.old_server_minor       = 36
c11.p2.old_server_version     = "v1.36.4"
c11.p2.smoke_failed           = 0
c11.p2.smoke_requests         = 200

$ node --test challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs
✔ app/pdb.yaml uses an apiVersion the new cluster serves (2.971875ms)
✔ app/pdb.yaml still keeps 2 of 3 Pods and allows 1 (0.587332ms)
✔ runbook.md has every blank filled (0.359875ms)
✔ check-apis.mjs found every file served by kind-kc-c11b (0.401974ms)
✔ the new cluster is exactly one minor newer (0.313287ms)
✔ the smoke test and the move failed nothing, and both clusters served (0.365014ms)
✔ the old cluster is gone and the new one is left (41.255546ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 128.526873

$ git add challenges/challenge-11-operations/part-2-upgrade-by-replacement facts.json && git commit -m "Challenge 11 part 2: upgrade by replacement"
[main 0e3de9a] Challenge 11 part 2: upgrade by replacement
 3 files changed, 35 insertions(+), 3 deletions(-)
```
