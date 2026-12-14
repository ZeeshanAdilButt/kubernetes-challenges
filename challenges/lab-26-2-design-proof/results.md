# Lab 26.2: design a platform and prove it on a cluster, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The reference DESIGN.md, prediction.json and the four fixed manifests were laid over the starter; the two objects the fix removed from rbac.yaml were deleted by name, as the README warns; `kubectl drain` and `kubectl uncordon` (the second terminal) were run by the script when run.mjs asked for them. NOT done, because a person has to do it: the mock interview of chapter 26.3 (the recording, MOCK.md and `test-mock.mjs`). MOCK.md was not filled in.

Key numbers: during the drain of kc-c26-worker2 under load, 3000 requests went out and 0 failed; the fewest ready storefront copies were 2; a Pending Pod was seen; the drain took 5.5 s; the probe from shop-a to shop-b's db prints blocked, shop-b's api prints allowed, an intruder prints blocked; `can-i` says no for shop-a's api reading shop-b secrets and yes for shop-b's api reading its own db-password. The test passes (8 of 8).

```text
==================================================================
Before the lab: a three-node cluster, the image, the starter test, setup
==================================================================

$ node toolkit/cluster.mjs delete kc-c26
cluster.mjs: no cluster kc-c26, nothing to delete

$ node toolkit/cluster.mjs create kc-c26 --nodes 3
cluster.mjs: creating kc-c26 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c26-control-plane is Ready
cluster.mjs: node kc-c26-worker is Ready
cluster.mjs: node kc-c26-worker2 is Ready
cluster.mjs: current context is now kind-kc-c26
cluster.mjs: done in 62 s

$ kubectl config current-context
kind-kc-c26

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B 0.0s done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.6s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 1.05MB / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.2s done
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.2s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.2s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.8s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.3s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 6.9s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.8s done
#9 writing image sha256:5589134ec79ed45506df4c01f9c2b162639ded2cc73b5adb6422616d56bebc09 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.8s

$ kind load docker-image daftar-api:1.0.0 --name kc-c26
Image: "daftar-api:1.0.0" with ID "sha256:5589134ec79ed45506df4c01f9c2b162639ded2cc73b5adb6422616d56bebc09" not yet present on node "kc-c26-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:5589134ec79ed45506df4c01f9c2b162639ded2cc73b5adb6422616d56bebc09" not yet present on node "kc-c26-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:5589134ec79ed45506df4c01f9c2b162639ded2cc73b5adb6422616d56bebc09" not yet present on node "kc-c26-worker2", loading...

# the starter test fails on purpose
$ node --test challenges/lab-26-2-design-proof/test.mjs
✖ DESIGN.md: six sections, the brief's numbers, both proofs and what you did not prove (1.554662ms)
✖ prediction.json: both guesses, made before the run (0.20372ms)
✖ manifests/storefront.yaml: three copies that survive a drain (3.341046ms)
✖ manifests/pdb.yaml: a budget that lets the drain take one copy at a time (0.283528ms)
✖ manifests/fence.yaml: in each tenant, deny ingress, then allow api to db and the storefront to api (0.283287ms)
✖ manifests/rbac.yaml: no ClusterRoleBinding (1.684734ms)
✖ live: the debug binding is gone from the cluster, and the budget allows a disruption (138.211552ms)
✖ facts: the drain failed no request, and the fence holds both ways (0.857344ms)
ℹ tests 8
ℹ suites 0
ℹ pass 0
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 277.905719

✖ failing tests:

test at challenges/lab-26-2-design-proof/test.mjs:39:1
✖ DESIGN.md: six sections, the brief's numbers, both proofs and what you did not prove (1.554662ms)
  AssertionError [ERR_ASSERTION]: DESIGN.md: replace every TODO with your own answer
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:42:10)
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

test at challenges/lab-26-2-design-proof/test.mjs:52:1
✖ prediction.json: both guesses, made before the run (0.20372ms)
  AssertionError [ERR_ASSERTION]: prediction.json: drain_failed_requests_guess should be a whole number, 0 or more
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:54:10)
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

test at challenges/lab-26-2-design-proof/test.mjs:58:1
✖ manifests/storefront.yaml: three copies that survive a drain (3.341046ms)
  AssertionError [ERR_ASSERTION]: storefront.yaml: one copy cannot survive a drain; run three or more
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:60:10)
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

test at challenges/lab-26-2-design-proof/test.mjs:71:1
✖ manifests/pdb.yaml: a budget that lets the drain take one copy at a time (0.283528ms)
  AssertionError [ERR_ASSERTION]: pdb.yaml holds no PodDisruptionBudget (chapter 12.2)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:73:10)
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

test at challenges/lab-26-2-design-proof/test.mjs:78:1
✖ manifests/fence.yaml: in each tenant, deny ingress, then allow api to db and the storefront to api (0.283287ms)
  AssertionError [ERR_ASSERTION]: fence.yaml: no default-deny-ingress in shop-a (every Pod, Ingress, no rules; chapter 9.4)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:83:12)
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

test at challenges/lab-26-2-design-proof/test.mjs:96:1
✖ manifests/rbac.yaml: no ClusterRoleBinding (1.684734ms)
  AssertionError [ERR_ASSERTION]: rbac.yaml holds a ClusterRoleBinding (debug-tool-secrets) that gives every ServiceAccount read on every Secret
  + actual - expected
  
  + [
  +   'debug-tool-secrets'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:98:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'debug-tool-secrets' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-26-2-design-proof/test.mjs:112:1
✖ live: the debug binding is gone from the cluster, and the budget allows a disruption (138.211552ms)
  AssertionError [ERR_ASSERTION]: the budget storefront allows no disruptions; it must allow at least one
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:116:10)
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

test at challenges/lab-26-2-design-proof/test.mjs:121:1
✖ facts: the drain failed no request, and the fence holds both ways (0.857344ms)
  AssertionError [ERR_ASSERTION]: l26.2.drain.failed_requests is missing: node challenges/lab-26-2-design-proof/run.mjs drain
  l26.2.drain.uncordoned is missing: node challenges/lab-26-2-design-proof/run.mjs drain
  l26.2.fence.cross_tenant is missing: node challenges/lab-26-2-design-proof/run.mjs fence
  l26.2.fence.same_tenant is missing: node challenges/lab-26-2-design-proof/run.mjs fence
  l26.2.fence.intruder is missing: node challenges/lab-26-2-design-proof/run.mjs fence
  l26.2.fence.cross_tenant_secret is missing: node challenges/lab-26-2-design-proof/run.mjs fence
  l26.2.fence.own_secret is missing: node challenges/lab-26-2-design-proof/run.mjs fence
  l26.2.drain.min_ready is undefined: at least two storefront copies must stay ready
  + actual - expected
  
  + [
  +   'l26.2.drain.failed_requests is missing: node challenges/lab-26-2-design-proof/run.mjs drain',
  +   'l26.2.drain.uncordoned is missing: node challenges/lab-26-2-design-proof/run.mjs drain',
  +   'l26.2.fence.cross_tenant is missing: node challenges/lab-26-2-design-proof/run.mjs fence',
  +   'l26.2.fence.same_tenant is missing: node challenges/lab-26-2-design-proof/run.mjs fence',
  +   'l26.2.fence.intruder is missing: node challenges/lab-26-2-design-proof/run.mjs fence',
  +   'l26.2.fence.cross_tenant_secret is missing: node challenges/lab-26-2-design-proof/run.mjs fence',
  +   'l26.2.fence.own_secret is missing: node challenges/lab-26-2-design-proof/run.mjs fence',
  +   'l26.2.drain.min_ready is undefined: at least two storefront copies must stay ready'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-26-2-design-proof/test.mjs:141:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l26.2.drain.failed_requests is missing: node challenges/lab-26-2-design-proof/run.mjs drain', 'l26.2.drain.uncordoned is missing: node challenges/lab-26-2-design-proof/run.mjs drain', 'l26.2.fence.cross_tenant is missing: node challenges/lab-26-2-design-proof/run.mjs fence', 'l26.2.fence.same_tenant is missing: node challenges/lab-26-2-design-proof/run.mjs fence', 'l26.2.fence.intruder is missing: node challenges/lab-26-2-design-proof/run.mjs fence', 'l26.2.fence.cross_tenant_secret is missing: node challenges/lab-26-2-design-proof/run.mjs fence', 'l26.2.fence.own_secret is missing: node challenges/lab-26-2-design-proof/run.mjs fence', 'l26.2.drain.min_ready is undefined: at least two storefront copies must stay ready' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

$ node challenges/lab-26-2-design-proof/run.mjs setup
context guard: ok (kind-kc-c26)
secret db-password in shop-a: created (value not shown)
secret db-password in shop-b: created (value not shown)
setup done: storefront 1/1 ready, shop-a db ready, shop-b db ready

$ kubectl get pods -A -o wide
NAMESPACE            NAME                                           READY   STATUS    RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
kube-system          coredns-559f6c778d-jhs95                       1/1     Running   0          64s   10.244.0.2   kc-c26-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-vw882                       1/1     Running   0          64s   10.244.0.4   kc-c26-control-plane   <none>           <none>
kube-system          etcd-kc-c26-control-plane                      1/1     Running   0          71s   172.18.0.2   kc-c26-control-plane   <none>           <none>
kube-system          kindnet-69dfx                                  1/1     Running   0          63s   172.18.0.4   kc-c26-worker          <none>           <none>
kube-system          kindnet-k5fn7                                  1/1     Running   0          63s   172.18.0.3   kc-c26-worker2         <none>           <none>
kube-system          kindnet-vbghw                                  1/1     Running   0          65s   172.18.0.2   kc-c26-control-plane   <none>           <none>
kube-system          kube-apiserver-kc-c26-control-plane            1/1     Running   0          71s   172.18.0.2   kc-c26-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c26-control-plane   1/1     Running   0          71s   172.18.0.2   kc-c26-control-plane   <none>           <none>
kube-system          kube-proxy-8mrgc                               1/1     Running   0          65s   172.18.0.2   kc-c26-control-plane   <none>           <none>
kube-system          kube-proxy-r9g8j                               1/1     Running   0          63s   172.18.0.3   kc-c26-worker2         <none>           <none>
kube-system          kube-proxy-wmzvm                               1/1     Running   0          63s   172.18.0.4   kc-c26-worker          <none>           <none>
kube-system          kube-scheduler-kc-c26-control-plane            1/1     Running   0          71s   172.18.0.2   kc-c26-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-xwj2g        1/1     Running   0          64s   10.244.0.3   kc-c26-control-plane   <none>           <none>
shop-a               api-6747459856-th9xh                           1/1     Running   0          23s   10.244.1.2   kc-c26-worker          <none>           <none>
shop-a               db-0                                           1/1     Running   0          23s   10.244.1.5   kc-c26-worker          <none>           <none>
shop-b               api-7765dd889f-s6l5s                           1/1     Running   0          23s   10.244.2.3   kc-c26-worker2         <none>           <none>
shop-b               db-0                                           1/1     Running   0          23s   10.244.1.6   kc-c26-worker          <none>           <none>
stallbook            storefront-cd877bff9-5tpw4                     1/1     Running   0          23s   10.244.2.2   kc-c26-worker2         <none>           <none>


==================================================================
The design and the fixes (the reference files; MOCK.md is not part of this run)
==================================================================

$ cp challenges/lab-26-2-design-proof/reference/DESIGN.md challenges/lab-26-2-design-proof/DESIGN.md

$ cp challenges/lab-26-2-design-proof/reference/prediction.json challenges/lab-26-2-design-proof/prediction.json && cat challenges/lab-26-2-design-proof/prediction.json
{ "drain_failed_requests_guess": 0, "cross_tenant_connect_guess": "blocked" }

$ cp challenges/lab-26-2-design-proof/reference/manifests/*.yaml challenges/lab-26-2-design-proof/manifests/

$ git diff --stat -- challenges/lab-26-2-design-proof
 challenges/lab-26-2-design-proof/DESIGN.md         | 14 ++---
 .../lab-26-2-design-proof/manifests/fence.yaml     | 71 +++++++++++++++++++++-
 .../lab-26-2-design-proof/manifests/pdb.yaml       | 11 +++-
 .../lab-26-2-design-proof/manifests/rbac.yaml      | 30 +--------
 .../manifests/storefront.yaml                      | 17 +++++-
 challenges/lab-26-2-design-proof/prediction.json   |  2 +-
 6 files changed, 105 insertions(+), 40 deletions(-)

# the objects the fix removed from rbac.yaml are deleted by name, apply never deletes
$ kubectl --context kind-kc-c26 delete clusterrolebinding debug-tool-secrets
clusterrolebinding.rbac.authorization.k8s.io "debug-tool-secrets" deleted

$ kubectl --context kind-kc-c26 delete clusterrole secret-reader
clusterrole.rbac.authorization.k8s.io "secret-reader" deleted

$ kubectl --context kind-kc-c26 apply -f challenges/lab-26-2-design-proof/manifests/
networkpolicy.networking.k8s.io/default-deny-ingress created
networkpolicy.networking.k8s.io/db-from-api created
networkpolicy.networking.k8s.io/api-from-storefront created
networkpolicy.networking.k8s.io/default-deny-ingress created
networkpolicy.networking.k8s.io/db-from-api created
networkpolicy.networking.k8s.io/api-from-storefront created
namespace/stallbook unchanged
limitrange/stallbook-defaults unchanged
namespace/shop-a unchanged
limitrange/shop-a-defaults unchanged
namespace/shop-b unchanged
limitrange/shop-b-defaults unchanged
poddisruptionbudget.policy/storefront created
role.rbac.authorization.k8s.io/db-secret-reader unchanged
rolebinding.rbac.authorization.k8s.io/api-reads-db-password unchanged
role.rbac.authorization.k8s.io/db-secret-reader unchanged
rolebinding.rbac.authorization.k8s.io/api-reads-db-password unchanged
deployment.apps/storefront configured
service/storefront unchanged
serviceaccount/api unchanged
deployment.apps/api unchanged
statefulset.apps/db configured
service/db unchanged
serviceaccount/api unchanged
deployment.apps/api unchanged
statefulset.apps/db configured
service/db unchanged

$ kubectl rollout status deployment/storefront -n stallbook --timeout=240s
Waiting for deployment "storefront" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "storefront" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "storefront" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "storefront" rollout to finish: 1 old replicas are pending termination...
deployment "storefront" successfully rolled out

$ kubectl get pdb -n stallbook
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
storefront   N/A             1                 1                     7s

$ kubectl get pods -n stallbook -o wide
NAME                          READY   STATUS      RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
storefront-7f567dfd8f-7wg5g   1/1     Running     0          4s    10.244.1.9   kc-c26-worker    <none>           <none>
storefront-7f567dfd8f-pmmb9   1/1     Running     0          6s    10.244.1.8   kc-c26-worker    <none>           <none>
storefront-7f567dfd8f-srpbs   1/1     Running     0          1s    10.244.2.5   kc-c26-worker2   <none>           <none>
storefront-cd877bff9-5tpw4    0/1     Completed   0          30s   10.244.2.2   kc-c26-worker2   <none>           <none>


==================================================================
Claim 1: a drain of kc-c26-worker2 under load
==================================================================

$ node challenges/lab-26-2-design-proof/run.mjs drain
context guard: ok (kind-kc-c26)
load: 20 requests a second to storefront.stallbook.svc for 150 s
drain this node now, in terminal B: kubectl drain kc-c26-worker2 --ignore-daemonsets
$ kubectl --context kind-kc-c26 drain kc-c26-worker2 --ignore-daemonsets   (terminal B)
node/kc-c26-worker2 cordoned
Warning: ignoring DaemonSet-managed Pods: kube-system/kindnet-k5fn7, kube-system/kube-proxy-r9g8j
evicting pod stallbook/storefront-7f567dfd8f-srpbs
evicting pod shop-b/api-7765dd889f-s6l5s
pod/api-7765dd889f-s6l5s evicted
pod/storefront-7f567dfd8f-srpbs evicted
node/kc-c26-worker2 drained
(drain exit 0)
drain finished: uncordon it now: kubectl uncordon kc-c26-worker2
$ kubectl --context kind-kc-c26 uncordon kc-c26-worker2   (terminal B)
node/kc-c26-worker2 uncordoned
drain: requests 3000   failed 0   fewest ready 2   Pending seen yes
facts written: node toolkit/facts.js l26.2.drain

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE     VERSION
kc-c26-control-plane   Ready    control-plane   3m55s   v1.37.0
kc-c26-worker          Ready    <none>          3m45s   v1.37.0
kc-c26-worker2         Ready    <none>          3m45s   v1.37.0


==================================================================
Claim 2: the fence, from both sides
==================================================================

$ node challenges/lab-26-2-design-proof/run.mjs fence
context guard: ok (kind-kc-c26)
probe shop-a/api -> db.shop-b:5432: blocked
probe shop-b/api -> db.shop-b:5432: allowed
probe shop-b/intruder -> db.shop-b:5432: blocked
can-i get secrets -n shop-b as shop-a:api: no
can-i get secret/db-password -n shop-b as shop-b:api: yes
can-i list secrets -n shop-b as shop-b:api: no
facts written: node toolkit/facts.js l26.2.fence

$ kubectl auth can-i get secrets -n shop-b --as=system:serviceaccount:shop-a:api
no
(exit 1)

$ kubectl auth can-i get secret/db-password -n shop-b --as=system:serviceaccount:shop-b:api
yes


==================================================================
Facts, test, commit
==================================================================

$ node toolkit/facts.js l26.2
l26.2.drain.drain_s                    = 5.5
l26.2.drain.drained_node               = "kc-c26-worker2"
l26.2.drain.failed_requests            = 0
l26.2.drain.failures_by_kind           = {}
l26.2.drain.min_ready                  = 2
l26.2.drain.pending_seen               = true
l26.2.drain.prediction_failed_requests = 0
l26.2.drain.total_requests             = 3000
l26.2.drain.uncordoned                 = true
l26.2.fence.cross_tenant               = "blocked"
l26.2.fence.cross_tenant_secret        = "no"
l26.2.fence.intruder                   = "blocked"
l26.2.fence.own_list                   = "no"
l26.2.fence.own_secret                 = "yes"
l26.2.fence.prediction_cross_tenant    = "blocked"
l26.2.fence.same_tenant                = "allowed"

$ node --test challenges/lab-26-2-design-proof/test.mjs
✔ DESIGN.md: six sections, the brief's numbers, both proofs and what you did not prove (1.363187ms)
✔ prediction.json: both guesses, made before the run (0.211402ms)
✔ manifests/storefront.yaml: three copies that survive a drain (2.522044ms)
✔ manifests/pdb.yaml: a budget that lets the drain take one copy at a time (0.360071ms)
✔ manifests/fence.yaml: in each tenant, deny ingress, then allow api to db and the storefront to api (1.225846ms)
✔ manifests/rbac.yaml: no ClusterRoleBinding (0.96492ms)
✔ live: the debug binding is gone from the cluster, and the budget allows a disruption (141.141853ms)
✔ facts: the drain failed no request, and the fence holds both ways (0.537492ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 289.589265

$ git add challenges/lab-26-2-design-proof/DESIGN.md challenges/lab-26-2-design-proof/prediction.json challenges/lab-26-2-design-proof/manifests facts.json && git commit -m "Lab 26.2: design a platform and prove two claims"
[main 05bcc13] Lab 26.2: design a platform and prove two claims
 7 files changed, 131 insertions(+), 40 deletions(-)
 create mode 100644 facts.json

$ cat facts.json
{
  "c0.p1.cgroup_version": 2,
  "c0.p1.disk_free_gb": 12.7,
  "c0.p1.docker_engine_version": "28.0.4",
  "c0.p1.docker_mem_total_mb": 7933,
  "c0.p1.failed_checks": 0,
  "c0.p1.kind_version": "v0.33.0",
  "c0.p1.kubectl_client_version": "v1.37.2",
  "c0.p1.node_major": 24,
  "l26.2.drain.drain_s": 5.5,
  "l26.2.drain.drained_node": "kc-c26-worker2",
  "l26.2.drain.failed_requests": 0,
  "l26.2.drain.failures_by_kind": {},
  "l26.2.drain.min_ready": 2,
  "l26.2.drain.pending_seen": true,
  "l26.2.drain.prediction_failed_requests": 0,
  "l26.2.drain.total_requests": 3000,
  "l26.2.drain.uncordoned": true,
  "l26.2.fence.cross_tenant": "blocked",
  "l26.2.fence.cross_tenant_secret": "no",
  "l26.2.fence.intruder": "blocked",
  "l26.2.fence.own_list": "no",
  "l26.2.fence.own_secret": "yes",
  "l26.2.fence.prediction_cross_tenant": "blocked",
  "l26.2.fence.same_tenant": "allowed"
}

$ node --test challenges/lab-26-2-design-proof/test.mjs
✔ DESIGN.md: six sections, the brief's numbers, both proofs and what you did not prove (1.309348ms)
✔ prediction.json: both guesses, made before the run (0.17706ms)
✔ manifests/storefront.yaml: three copies that survive a drain (3.502948ms)
✔ manifests/pdb.yaml: a budget that lets the drain take one copy at a time (0.414941ms)
✔ manifests/fence.yaml: in each tenant, deny ingress, then allow api to db and the storefront to api (1.311971ms)
✔ manifests/rbac.yaml: no ClusterRoleBinding (1.001004ms)
✔ live: the debug binding is gone from the cluster, and the budget allows a disruption (135.28856ms)
✔ facts: the drain failed no request, and the fence holds both ways (0.484133ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 293.352921


node/kc-c26-worker2 already uncordoned
$ node toolkit/cluster.mjs delete kc-c26
cluster.mjs: deleting kc-c26
cluster.mjs: done
cleanup done (script exit 0)
```
