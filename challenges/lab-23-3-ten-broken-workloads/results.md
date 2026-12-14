# Lab 23.3: ten broken workloads: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: Each case got the one change of its reference file (case 03 only after the immutable-selector error showed). notes.md is the reference notes.

Key numbers: All ten cases fixed, 3 minutes from start.mjs to the ten (a script, not a person: the time is not a benchmark). Case 06 has 2 endpoints, case 07 resolves names with the deny in place, case 10 allows 1 disruption. The test passes (12 of 12).

```text
Before the lab: a three-node cluster, the images, the ten cases
==================================================================

$ node toolkit/cluster.mjs delete kc-c23
cluster.mjs: no cluster kc-c23, nothing to delete

$ node toolkit/cluster.mjs create kc-c23 --nodes 3
cluster.mjs: creating kc-c23 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c23-control-plane is Ready
cluster.mjs: node kc-c23-worker is Ready
cluster.mjs: node kc-c23-worker2 is Ready
cluster.mjs: current context is now kind-kc-c23
cluster.mjs: done in 59 s

$ kubectl config current-context
kind-kc-c23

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
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.0s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 24.12MB / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.2s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.2s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.7s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 3.0s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 1.0s done
#9 writing image sha256:f83279ada5f6ae670d70130a2a6628f9e917e1a2b0ad18671b8d52c384ecd7d6 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 1.0s

$ kind load docker-image daftar-api:1.0.0 --name kc-c23
Image: "daftar-api:1.0.0" with ID "sha256:f83279ada5f6ae670d70130a2a6628f9e917e1a2b0ad18671b8d52c384ecd7d6" not yet present on node "kc-c23-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:f83279ada5f6ae670d70130a2a6628f9e917e1a2b0ad18671b8d52c384ecd7d6" not yet present on node "kc-c23-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:f83279ada5f6ae670d70130a2a6628f9e917e1a2b0ad18671b8d52c384ecd7d6" not yet present on node "kc-c23-worker2", loading...

$ docker pull busybox:1.37.0
1.37.0: Pulling from library/busybox
68fe9bff2ad4: Pulling fs layer
68fe9bff2ad4: Verifying Checksum
68fe9bff2ad4: Download complete
68fe9bff2ad4: Pull complete
Digest: sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
Status: Downloaded newer image for busybox:1.37.0
docker.io/library/busybox:1.37.0

$ kind load docker-image busybox:1.37.0 --name kc-c23
Image: "busybox:1.37.0" with ID "sha256:30ecbe1509090b38ef3260f3609d64d8261230464eaa4d235901db496e9647fb" not yet present on node "kc-c23-worker", loading...
Image: "busybox:1.37.0" with ID "sha256:30ecbe1509090b38ef3260f3609d64d8261230464eaa4d235901db496e9647fb" not yet present on node "kc-c23-control-plane", loading...
Image: "busybox:1.37.0" with ID "sha256:30ecbe1509090b38ef3260f3609d64d8261230464eaa4d235901db496e9647fb" not yet present on node "kc-c23-worker2", loading...

# The test fails on the starter
$ node --test challenges/lab-23-3-ten-broken-workloads/test.mjs
✖ 01 label-printer (5.974118ms)
✖ 02 payments (2.096851ms)
✖ 03 invoice (0.913882ms)
✖ 04 daftar-api in a restricted namespace (1.450786ms)
✖ 05 stock-report (0.986698ms)
✖ 06 daftar-api behind a Service (1.082116ms)
✖ 07 stock-worker (1.369585ms)
✖ 08 daftar-api and its ServiceAccount (0.819611ms)
✖ 09 catalog under an image policy (0.754122ms)
✖ 10 checkout and its budget (0.799918ms)
✖ notes.md: three lines per case, with the evidence that named the cause (1.294745ms)
✖ facts: all ten fixed, and the time recorded (0.586217ms)
ℹ tests 12
ℹ suites 0
ℹ pass 0
ℹ fail 12
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 145.211765

✖ failing tests:

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:890:1
✖ 01 label-printer (5.974118ms)
  AssertionError [ERR_ASSERTION]: 01: the Pod's node selector asks for a label key no node has
  + actual - expected
  
    {
  +   disktype: 'ssd'
  -   disk: 'ssd'
    }
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:893:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: { disktype: 'ssd' },
    expected: { disk: 'ssd' },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:896:1
✖ 02 payments (2.096851ms)
  AssertionError [ERR_ASSERTION]: 02: the toleration does not match the payments node's taint
  + actual - expected
  
    [
      'dedicated',
      'Equal',
  +   'payment',
  -   'payments',
      'NoSchedule'
    ]
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:901:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'dedicated', 'Equal', 'payment', 'NoSchedule' ],
    expected: [ 'dedicated', 'Equal', 'payments', 'NoSchedule' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:904:1
✖ 03 invoice (0.913882ms)
  AssertionError [ERR_ASSERTION]: 03: the new release changes the Deployment's selector, which cannot change
  + actual - expected
  
    {
      matchLabels: {
        app: 'invoice',
  +     version: 'v2'
      }
    }
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:907:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: { matchLabels: { app: 'invoice', version: 'v2' } },
    expected: { matchLabels: { app: 'invoice' } },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:913:1
✖ 04 daftar-api in a restricted namespace (1.450786ms)
  AssertionError [ERR_ASSERTION]: 04: the template misses one check of the restricted level
  + actual - expected
  
  + undefined
  - 'RuntimeDefault'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:916:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'RuntimeDefault',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:920:1
✖ 05 stock-report (0.986698ms)
  AssertionError [ERR_ASSERTION]: 05: the RoleBinding gives the Role to a ServiceAccount in another namespace
  + actual - expected
  
    [
      'ServiceAccount',
      'stock-report',
  +   'default'
  -   'case-05'
    ]
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:924:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'ServiceAccount', 'stock-report', 'default' ],
    expected: [ 'ServiceAccount', 'stock-report', 'case-05' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:929:1
✖ 06 daftar-api behind a Service (1.082116ms)
  AssertionError [ERR_ASSERTION]: 06: the Service selects a label no Pod carries
  + actual - expected
  
    {
      app: 'daftar-api',
  +   tier: 'backend'
    }
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:931:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: { app: 'daftar-api', tier: 'backend' },
    expected: { app: 'daftar-api' },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:934:1
✖ 07 stock-worker (1.369585ms)
  AssertionError [ERR_ASSERTION]: 07: the DNS allow selects no Pod of the worker
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:938:10)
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

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:941:1
✖ 08 daftar-api and its ServiceAccount (0.819611ms)
  AssertionError [ERR_ASSERTION]: 08: the Pod names a ServiceAccount that does not exist in case-08
  + actual - expected
  
  + 'daftar-api'
  - 'api'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:943:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'daftar-api',
    expected: 'api',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:946:1
✖ 09 catalog under an image policy (0.754122ms)
  AssertionError [ERR_ASSERTION]: 09: the image has no pinned tag
  + actual - expected
  
  + 'daftar-api'
  - 'daftar-api:1.0.0'
               ^
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:951:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'daftar-api',
    expected: 'daftar-api:1.0.0',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:955:1
✖ 10 checkout and its budget (0.799918ms)
  AssertionError [ERR_ASSERTION]: 10: the budget allows no disruption with 2 replicas
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:959:10)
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

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:976:1
✖ notes.md: three lines per case, with the evidence that named the cause (1.294745ms)
  AssertionError [ERR_ASSERTION]: 01-label-printer: write the Symptom line (15 characters or more, no TODO)
  01-label-printer: write the Evidence line (15 characters or more, no TODO)
  01-label-printer: write the Fix line (15 characters or more, no TODO)
  02-payments: write the Symptom line (15 characters or more, no TODO)
  02-payments: write the Evidence line (15 characters or more, no TODO)
  02-payments: write the Fix line (15 characters or more, no TODO)
  03-invoice: write the Symptom line (15 characters or more, no TODO)
  03-invoice: write the Evidence line (15 characters or more, no TODO)
  03-invoice: write the Fix line (15 characters or more, no TODO)
  04-daftar-api: write the Symptom line (15 characters or more, no TODO)
  04-daftar-api: write the Evidence line (15 characters or more, no TODO)
  04-daftar-api: write the Fix line (15 characters or more, no TODO)
  05-stock-report: write the Symptom line (15 characters or more, no TODO)
  05-stock-report: write the Evidence line (15 characters or more, no TODO)
  05-stock-report: write the Fix line (15 characters or more, no TODO)
  06-daftar-api: write the Symptom line (15 characters or more, no TODO)
  06-daftar-api: write the Evidence line (15 characters or more, no TODO)
  06-daftar-api: write the Fix line (15 characters or more, no TODO)
  07-stock-worker: write the Symptom line (15 characters or more, no TODO)
  07-stock-worker: write the Evidence line (15 characters or more, no TODO)
  07-stock-worker: write the Fix line (15 characters or more, no TODO)
  08-daftar-api: write the Symptom line (15 characters or more, no TODO)
  08-daftar-api: write the Evidence line (15 characters or more, no TODO)
  08-daftar-api: write the Fix line (15 characters or more, no TODO)
  09-catalog: write the Symptom line (15 characters or more, no TODO)
  09-catalog: write the Evidence line (15 characters or more, no TODO)
  09-catalog: write the Fix line (15 characters or more, no TODO)
  10-checkout: write the Symptom line (15 characters or more, no TODO)
  10-checkout: write the Evidence line (15 characters or more, no TODO)
  10-checkout: write the Fix line (15 characters or more, no TODO)
  + actual - expected
  
  + [
  +   '01-label-printer: write the Symptom line (15 characters or more, no TODO)',
  +   '01-label-printer: write the Evidence line (15 characters or more, no TODO)',
  +   '01-label-printer: write the Fix line (15 characters or more, no TODO)',
  +   '02-payments: write the Symptom line (15 characters or more, no TODO)',
  +   '02-payments: write the Evidence line (15 characters or more, no TODO)',
  +   '02-payments: write the Fix line (15 characters or more, no TODO)',
  +   '03-invoice: write the Symptom line (15 characters or more, no TODO)',
  +   '03-invoice: write the Evidence line (15 characters or more, no TODO)',
  +   '03-invoice: write the Fix line (15 characters or more, no TODO)',
  +   '04-daftar-api: write the Symptom line (15 characters or more, no TODO)',
  +   '04-daftar-api: write the Evidence line (15 characters or more, no TODO)',
  +   '04-daftar-api: write the Fix line (15 characters or more, no TODO)',
  +   '05-stock-report: write the Symptom line (15 characters or more, no TODO)',
  +   '05-stock-report: write the Evidence line (15 characters or more, no TODO)',
  +   '05-stock-report: write the Fix line (15 characters or more, no TODO)',
  +   '06-daftar-api: write the Symptom line (15 characters or more, no TODO)',
  +   '06-daftar-api: write the Evidence line (15 characters or more, no TODO)',
  +   '06-daftar-api: write the Fix line (15 characters or more, no TODO)',
  +   '07-stock-worker: write the Symptom line (15 characters or more, no TODO)',
  +   '07-stock-worker: write the Evidence line (15 characters or more, no TODO)',
  +   '07-stock-worker: write the Fix line (15 characters or more, no TODO)',
  +   '08-daftar-api: write the Symptom line (15 characters or more, no TODO)',
  +   '08-daftar-api: write the Evidence line (15 characters or more, no TODO)',
  +   '08-daftar-api: write the Fix line (15 characters or more, no TODO)',
  +   '09-catalog: write the Symptom line (15 characters or more, no TODO)',
  +   '09-catalog: write the Evidence line (15 characters or more, no TODO)',
  +   '09-catalog: write the Fix line (15 characters or more, no TODO)',
  +   '10-checkout: write the Symptom line (15 characters or more, no TODO)',
  +   '10-checkout: write the Evidence line (15 characters or more, no TODO)',
  +   '10-checkout: write the Fix line (15 characters or more, no TODO)'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:988:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ '01-label-printer: write the Symptom line (15 characters or more, no TODO)', '01-label-printer: write the Evidence line (15 characters or more, no TODO)', '01-label-printer: write the Fix line (15 characters or more, no TODO)', '02-payments: write the Symptom line (15 characters or more, no TODO)', '02-payments: write the Evidence line (15 characters or more, no TODO)', '02-payments: write the Fix line (15 characters or more, no TODO)', '03-invoice: write the Symptom line (15 characters or more, no TODO)', '03-invoice: write the Evidence line (15 characters or more, no TODO)', '03-invoice: write the Fix line (15 characters or more, no TODO)', '04-daftar-api: write the Symptom line (15 characters or more, no TODO)', '04-daftar-api: write the Evidence line (15 characters or more, no TODO)', '04-daftar-api: write the Fix line (15 characters or more, no TODO)', '05-stock-report: write the Symptom line (15 characters or more, no TODO)', '05-stock-report: write the Evidence line (15 characters or more, no TODO)', '05-stock-report: write the Fix line (15 characters or more, no TODO)', '06-daftar-api: write the Symptom line (15 characters or more, no TODO)', '06-daftar-api: write the Evidence line (15 characters or more, no TODO)', '06-daftar-api: write the Fix line (15 characters or more, no TODO)', '07-stock-worker: write the Symptom line (15 characters or more, no TODO)', '07-stock-worker: write the Evidence line (15 characters or more, no TODO)', '07-stock-worker: write the Fix line (15 characters or more, no TODO)', '08-daftar-api: write the Symptom line (15 characters or more, no TODO)', '08-daftar-api: write the Evidence line (15 characters or more, no TODO)', '08-daftar-api: write the Fix line (15 characters or more, no TODO)', '09-catalog: write the Symptom line (15 characters or more, no TODO)', '09-catalog: write the Evidence line (15 characters or more, no TODO)', '09-catalog: write the Fix line (15 characters or more, no TODO)', '10-checkout: write the Symptom line (15 characters or more, no TODO)', '10-checkout: write the Evidence line (15 characters or more, no TODO)', '10-checkout: write the Fix line (15 characters or more, no TODO)' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-3-ten-broken-workloads/test.mjs:991:1
✖ facts: all ten fixed, and the time recorded (0.586217ms)
  AssertionError [ERR_ASSERTION]: l23.3.fixed_count is undefined, the goal is 10: node challenges/lab-23-3-ten-broken-workloads/run.mjs --record
  l23.3.c01_fixed is undefined
  l23.3.c02_fixed is undefined
  l23.3.c03_fixed is undefined
  l23.3.c04_fixed is undefined
  l23.3.c05_fixed is undefined
  l23.3.c06_fixed is undefined
  l23.3.c07_fixed is undefined
  l23.3.c08_fixed is undefined
  l23.3.c09_fixed is undefined
  l23.3.c10_fixed is undefined
  l23.3.minutes is missing: start.mjs first, then run.mjs --record with all ten fixed
  + actual - expected
  
  + [
  +   'l23.3.fixed_count is undefined, the goal is 10: node challenges/lab-23-3-ten-broken-workloads/run.mjs --record',
  +   'l23.3.c01_fixed is undefined',
  +   'l23.3.c02_fixed is undefined',
  +   'l23.3.c03_fixed is undefined',
  +   'l23.3.c04_fixed is undefined',
  +   'l23.3.c05_fixed is undefined',
  +   'l23.3.c06_fixed is undefined',
  +   'l23.3.c07_fixed is undefined',
  +   'l23.3.c08_fixed is undefined',
  +   'l23.3.c09_fixed is undefined',
  +   'l23.3.c10_fixed is undefined',
  +   'l23.3.minutes is missing: start.mjs first, then run.mjs --record with all ten fixed'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-3-ten-broken-workloads/test.mjs:997:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l23.3.fixed_count is undefined, the goal is 10: node challenges/lab-23-3-ten-broken-workloads/run.mjs --record', 'l23.3.c01_fixed is undefined', 'l23.3.c02_fixed is undefined', 'l23.3.c03_fixed is undefined', 'l23.3.c04_fixed is undefined', 'l23.3.c05_fixed is undefined', 'l23.3.c06_fixed is undefined', 'l23.3.c07_fixed is undefined', 'l23.3.c08_fixed is undefined', 'l23.3.c09_fixed is undefined', 'l23.3.c10_fixed is undefined', 'l23.3.minutes is missing: start.mjs first, then run.mjs --record with all ten fixed' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

$ node challenges/lab-23-3-ten-broken-workloads/start.mjs
context kind-kc-c23: ok
kc-c23-worker: disk=ssd; kc-c23-worker2: pool=payments, taint dedicated=payments:NoSchedule
applied cases/01-label-printer.yaml
applied cases/02-payments.yaml
applied cases/03-invoice-1.0.yaml
applied cases/04-daftar-api.yaml
applied cases/05-stock-report.yaml
applied cases/06-daftar-api.yaml
applied cases/07-stock-worker.yaml
applied cases/08-daftar-api.yaml
applied cases/10-checkout.yaml
applied cases/09-policy.yaml
applied cases/09-catalog.yaml
clock started: 2026-12-14T12:11:58.224Z. Target: all ten in 60 minutes.

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Pending 0/1
02 payments        Pending 0/2
03 invoice         Running 1/1   VERSION 1.0.0 (want 1.1.0)
04 daftar-api      no Pod   0/2
05 stock-report    can-i list pods: no
06 daftar-api      Running 2/2   endpoints 0
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 0 of 10   clock: 0 min since start.mjs


==================================================================
The ten cases, one at a time: evidence, one change, apply, run.mjs
==================================================================

# Case 01: the label printer has waited since it was created
$ kubectl get pods -n case-01 -o wide
NAME                             READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
label-printer-56b9bb8d49-vvnl2   0/1     Pending   0          44s   <none>   <none>   <none>           <none>

$ kubectl describe pod -n case-01 -l app=label-printer | tail -n 8
QoS Class:                   Burstable
Node-Selectors:              disktype=ssd
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  44s   default-scheduler  0/3 nodes are available: 1 node(s) didn't match Pod's node affinity/selector, 2 node(s) had untolerated taint(s). preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.

$ kubectl get nodes --show-labels
NAME                   STATUS   ROLES           AGE   VERSION   LABELS
kc-c23-control-plane   Ready    control-plane   93s   v1.37.0   beta.kubernetes.io/arch=amd64,beta.kubernetes.io/os=linux,kubernetes.io/arch=amd64,kubernetes.io/hostname=kc-c23-control-plane,kubernetes.io/os=linux,node-role.kubernetes.io/control-plane=,node.kubernetes.io/exclude-from-external-load-balancers=
kc-c23-worker          Ready    <none>          78s   v1.37.0   beta.kubernetes.io/arch=amd64,beta.kubernetes.io/os=linux,disk=ssd,kubernetes.io/arch=amd64,kubernetes.io/hostname=kc-c23-worker,kubernetes.io/os=linux
kc-c23-worker2         Ready    <none>          78s   v1.37.0   beta.kubernetes.io/arch=amd64,beta.kubernetes.io/os=linux,kubernetes.io/arch=amd64,kubernetes.io/hostname=kc-c23-worker2,kubernetes.io/os=linux,pool=payments

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/01-label-printer.yaml challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml
index 16845bf..0445f15 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml
@@ -26,7 +26,7 @@ spec:
         kc.lab: "23-3"
     spec:
       nodeSelector:
-        disktype: ssd
+        disk: ssd
       containers:
         - name: label-printer
           image: daftar-api:1.0.0

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/01-label-printer.yaml
namespace/case-01 unchanged
deployment.apps/label-printer configured

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Pending 0/2
03 invoice         Running 1/1   VERSION 1.0.0 (want 1.1.0)
04 daftar-api      no Pod   0/2
05 stock-report    can-i list pods: no
06 daftar-api      Running 2/2   endpoints 0
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 1 of 10   clock: 0 min since start.mjs

# Case 02: both payments Pods wait, and the payments node is empty
$ kubectl get pods -n case-02 -o wide
NAME                        READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
payments-65f7d4bb4c-gbbjv   0/1     Pending   0          65s   <none>   <none>   <none>           <none>
payments-65f7d4bb4c-spcn8   0/1     Pending   0          65s   <none>   <none>   <none>           <none>

$ kubectl describe pod -n case-02 -l app=payments | tail -n 8
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              pool=payments
Tolerations:                 dedicated=payment:NoSchedule
                             node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s

$ kubectl describe node kc-c23-worker2 | grep -i taint
Taints:             dedicated=payments:NoSchedule

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/02-payments.yaml challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml
index bebca06..e59b007 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml
@@ -30,7 +30,7 @@ spec:
       tolerations:
         - key: dedicated
           operator: Equal
-          value: payment
+          value: payments
           effect: NoSchedule
       containers:
         - name: payments

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/02-payments.yaml
namespace/case-02 unchanged
deployment.apps/payments configured

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.0.0 (want 1.1.0)
04 daftar-api      no Pod   0/2
05 stock-report    can-i list pods: no
06 daftar-api      Running 2/2   endpoints 0
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 2 of 10   clock: 1 min since start.mjs

# Case 03: invoice 1.1 never shipped; its apply step fails every time
$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml
The Deployment "invoice" is invalid: spec.selector: Invalid value: {"matchLabels":{"app":"invoice","version":"v2"}}: field is immutable
(exit 1)

# The error says the selector is immutable: remove version: v2 from the selector only (the reference fix)
$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/03-invoice.yaml challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml
index b0e9639..fc83837 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml
@@ -12,7 +12,6 @@ spec:
   selector:
     matchLabels:
       app: invoice
-      version: v2
   template:
     metadata:
       labels:

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/03-invoice.yaml
deployment.apps/invoice configured

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      no Pod   0/2
05 stock-report    can-i list pods: no
06 daftar-api      Running 2/2   endpoints 0
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 3 of 10   clock: 1 min since start.mjs

# Case 04: the api in a restricted namespace has no Pod
$ kubectl get pods -n case-04
No resources found in case-04 namespace.

$ kubectl describe replicaset -n case-04 -l app=daftar-api | tail -n 8
  Warning  FailedCreate  110s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-ds6lh" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  110s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-rc7fq" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  110s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-b2mwn" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  110s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-tgmrj" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  110s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-h6mw8" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  109s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-lmpj7" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  109s                replicaset-controller  Error creating: pods "daftar-api-754b7cb6b-59fdw" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
  Warning  FailedCreate  28s (x6 over 107s)  replicaset-controller  (combined from similar events): Error creating: pods "daftar-api-754b7cb6b-287wd" is forbidden: violates PodSecurity "restricted:latest": seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/04-daftar-api.yaml challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml
index 9f289a6..d503969 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml
@@ -30,6 +30,7 @@ spec:
         runAsNonRoot: true
         runAsUser: 10001
         runAsGroup: 10001
+        seccompProfile: { type: RuntimeDefault }
       containers:
         - name: daftar-api
           image: daftar-api:1.0.0

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/04-daftar-api.yaml
namespace/case-04 unchanged
deployment.apps/daftar-api configured

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: no
06 daftar-api      Running 2/2   endpoints 0
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 4 of 10   clock: 2 min since start.mjs

# Case 05: the stock report is forbidden to list pods
$ kubectl logs -n case-05 -l app=stock-report --tail 4
No resources found in case-05 namespace.

$ kubectl auth can-i list pods -n case-05 --as=system:serviceaccount:case-05:stock-report
no
(exit 1)

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/05-stock-report.yaml challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml
index 623ddbb..190bceb 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml
@@ -37,7 +37,7 @@ metadata:
 subjects:
   - kind: ServiceAccount
     name: stock-report
-    namespace: default
+    namespace: case-05
 roleRef:
   apiGroup: rbac.authorization.k8s.io
   kind: Role

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/05-stock-report.yaml
namespace/case-05 unchanged
serviceaccount/stock-report unchanged
role.rbac.authorization.k8s.io/pod-reader unchanged
rolebinding.rbac.authorization.k8s.io/stock-report configured

$ kubectl auth can-i list pods -n case-05 --as=system:serviceaccount:case-05:stock-report
yes

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 0
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 5 of 10   clock: 2 min since start.mjs

# Case 06: both api Pods are Ready, and calls to the Service fail
$ kubectl get endpointslices -n case-06 -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS     ENDPOINTS   AGE
daftar-api-2kw2s   IPv4          <unset>   <unset>     2m23s

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/06-daftar-api.yaml challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml
index 7cf75b5..3268f0d 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml
@@ -49,7 +49,6 @@ metadata:
 spec:
   selector:
     app: daftar-api
-    tier: backend
   ports:
     - port: 8080
       targetPort: 8080

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/06-daftar-api.yaml
namespace/case-06 unchanged
deployment.apps/daftar-api unchanged
service/daftar-api configured

$ kubectl get endpointslices -n case-06 -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS   ENDPOINTS               AGE
daftar-api-2kw2s   IPv4          8080    10.244.3.3,10.244.3.4   2m29s

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups failing
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 6 of 10   clock: 2 min since start.mjs

# Case 07: the stock worker finds no name since an egress deny went in
$ kubectl logs -n case-07 deploy/stock-worker --tail 4
;; connection timed out; no servers could be reached

;; connection timed out; no servers could be reached


$ kubectl get networkpolicy -n case-07 -o wide
NAME                  POD-SELECTOR     AGE
allow-dns             app=stock-sync   2m36s
default-deny-egress   <none>           2m36s

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/07-stock-worker.yaml challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml
index b945d6a..b5a9526 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml
@@ -60,7 +60,7 @@ metadata:
 spec:
   podSelector:
     matchLabels:
-      app: stock-sync
+      app: stock-worker
   policyTypes:
     - Egress
   egress:

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/07-stock-worker.yaml
namespace/case-07 unchanged
deployment.apps/stock-worker unchanged
networkpolicy.networking.k8s.io/default-deny-egress unchanged
networkpolicy.networking.k8s.io/allow-dns configured

$ kubectl logs -n case-07 deploy/stock-worker --tail 4
Name:	kubernetes.default.svc.cluster.local
Address: 10.96.0.1



$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups working
08 daftar-api      no Pod   0/1
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 7 of 10   clock: 2 min since start.mjs

# Case 08: the api has no Pod since its last change
$ kubectl get pods -n case-08
No resources found in case-08 namespace.

$ kubectl describe replicaset -n case-08 -l app=daftar-api | tail -n 8
Conditions:
  Type             Status  Reason
  ----             ------  ------
  ReplicaFailure   True    FailedCreate
Events:
  Type     Reason        Age                   From                   Message
  ----     ------        ----                  ----                   -------
  Warning  FailedCreate  14s (x16 over 2m58s)  replicaset-controller  Error creating: pods "daftar-api-55fbd9c847-" is forbidden: error looking up service account case-08/daftar-api: serviceaccount "daftar-api" not found

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/08-daftar-api.yaml challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml
index b391ff2..f7a92ae 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml
@@ -34,7 +34,7 @@ spec:
         app: daftar-api
         kc.lab: "23-3"
     spec:
-      serviceAccountName: daftar-api
+      serviceAccountName: api
       containers:
         - name: daftar-api
           image: daftar-api:1.0.0

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/08-daftar-api.yaml
namespace/case-08 unchanged
serviceaccount/api unchanged
deployment.apps/daftar-api configured

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups working
08 daftar-api      Running 1/1   ServiceAccount api
09 catalog         no Pod   0/1
10 checkout        Running 2/2   budget allows 0
fixed 8 of 10   clock: 3 min since start.mjs

# Case 09: the catalog has no Pod, in a namespace with an image policy
$ kubectl get pods -n case-09
No resources found in case-09 namespace.

$ kubectl describe replicaset -n case-09 -l app=catalog | tail -n 8
  Warning  FailedCreate  3m11s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-ptggr" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  3m11s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-ht8n2" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  3m11s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-rpwfn" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  3m11s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-fd7f7" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  3m11s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-7dtsp" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  3m11s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-jvkbt" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  3m10s               replicaset-controller  Error creating: pods "catalog-d5bc75f48-47dcn" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest
  Warning  FailedCreate  27s (x7 over 3m9s)  replicaset-controller  (combined from similar events): Error creating: pods "catalog-d5bc75f48-vq9ln" is forbidden: ValidatingAdmissionPolicy 'pinned-images' with binding 'pinned-images' denied request: every image needs a pinned tag that is not latest

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/09-catalog.yaml challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml
index 1a11d63..bfdf2d5 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml
@@ -20,7 +20,7 @@ spec:
     spec:
       containers:
         - name: catalog
-          image: daftar-api
+          image: daftar-api:1.0.0
           imagePullPolicy: IfNotPresent
           resources:
             requests:

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/09-catalog.yaml
deployment.apps/catalog configured

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups working
08 daftar-api      Running 1/1   ServiceAccount api
09 catalog         Running 1/1   image daftar-api:1.0.0
10 checkout        Running 2/2   budget allows 0
fixed 9 of 10   clock: 3 min since start.mjs

# Case 10: every drain of a node with a checkout Pod hangs
$ kubectl get pdb -n case-10
NAME       MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
checkout   2               N/A               0                     3m32s

$ cp challenges/lab-23-3-ten-broken-workloads/reference/cases/10-checkout.yaml challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml   (the reference fix of this file)

$ git diff -- challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml
diff --git a/challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml b/challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml
index 7efedfd..9e90588 100644
--- a/challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml
+++ b/challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml
@@ -45,7 +45,7 @@ metadata:
   labels:
     kc.lab: "23-3"
 spec:
-  minAvailable: 2
+  maxUnavailable: 1
   selector:
     matchLabels:
       app: checkout

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-3-ten-broken-workloads/cases/10-checkout.yaml
namespace/case-10 unchanged
deployment.apps/checkout unchanged
poddisruptionbudget.policy/checkout configured

$ kubectl get pdb -n case-10
NAME       MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
checkout   N/A             1                 1                     3m47s

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups working
08 daftar-api      Running 1/1   ServiceAccount api
09 catalog         Running 1/1   image daftar-api:1.0.0
10 checkout        Running 2/2   budget allows 1
fixed 10 of 10   clock: 3 min since start.mjs


==================================================================
Notes, record, test
==================================================================

# Wait until run.mjs shows all ten fixed (a ReplicaSet retries a refused Pod, a budget updates after a delay)
# notes.md: three lines per case (the reference notes, whose Evidence lines the test looks for)
$ cp challenges/lab-23-3-ten-broken-workloads/reference/notes.md challenges/lab-23-3-ten-broken-workloads/notes.md   (the reference fix of this file)

$ git diff --stat -- challenges/lab-23-3-ten-broken-workloads/notes.md
 challenges/lab-23-3-ten-broken-workloads/notes.md | 64 +++++++++++------------
 1 file changed, 32 insertions(+), 32 deletions(-)

$ node challenges/lab-23-3-ten-broken-workloads/run.mjs --record
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups working
08 daftar-api      Running 1/1   ServiceAccount api
09 catalog         Running 1/1   image daftar-api:1.0.0
10 checkout        Running 2/2   budget allows 1
fixed 10 of 10   clock: 3 min since start.mjs
facts written: l23.3 (minutes 3)

$ node toolkit/facts.js l23.3
l23.3.c01_fixed               = true
l23.3.c02_fixed               = true
l23.3.c03_fixed               = true
l23.3.c04_fixed               = true
l23.3.c05_fixed               = true
l23.3.c06_endpoints           = 2
l23.3.c06_fixed               = true
l23.3.c07_dns_ok              = true
l23.3.c07_fixed               = true
l23.3.c08_fixed               = true
l23.3.c09_fixed               = true
l23.3.c10_disruptions_allowed = 1
l23.3.c10_fixed               = true
l23.3.finished_at             = "2026-12-14T12:15:47.312Z"
l23.3.fixed_count             = 10
l23.3.minutes                 = 3
l23.3.started_at              = "2026-12-14T12:11:58.224Z"

$ cat challenges/lab-23-3-ten-broken-workloads/results.md
# Lab 23.3 results

Written by run.mjs --record on 2026-12-14T12:15:47.314Z: your own run, not the reference run.

```text
context kind-kc-c23: ok
01 label-printer   Running 1/1   on kc-c23-worker
02 payments        Running 2/2
03 invoice         Running 1/1   VERSION 1.1.0
04 daftar-api      Running 2/2
05 stock-report    can-i list pods: yes
06 daftar-api      Running 2/2   endpoints 2
07 stock-worker    Running 1/1   lookups working
08 daftar-api      Running 1/1   ServiceAccount api
09 catalog         Running 1/1   image daftar-api:1.0.0
10 checkout        Running 2/2   budget allows 1
fixed 10 of 10   clock: 3 min since start.mjs
facts written: l23.3 (minutes 3)
```

$ node --test challenges/lab-23-3-ten-broken-workloads/test.mjs
✔ 01 label-printer (5.590056ms)
✔ 02 payments (2.226905ms)
✔ 03 invoice (1.089077ms)
✔ 04 daftar-api in a restricted namespace (1.894223ms)
✔ 05 stock-report (3.133211ms)
✔ 06 daftar-api behind a Service (3.399078ms)
✔ 07 stock-worker (3.920965ms)
✔ 08 daftar-api and its ServiceAccount (2.297808ms)
✔ 09 catalog under an image policy (2.071054ms)
✔ 10 checkout and its budget (1.723364ms)
✔ notes.md: three lines per case, with the evidence that named the cause (2.430737ms)
✔ facts: all ten fixed, and the time recorded (0.490848ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 152.477851

$ git add challenges/lab-23-3-ten-broken-workloads facts.json

$ git commit -m "Lab 23.3: ten broken workloads, with my time"
[main b5bc783] Lab 23.3: ten broken workloads, with my time
 24 files changed, 75 insertions(+), 570 deletions(-)
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/01-label-printer.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/02-payments.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/03-invoice.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/04-daftar-api.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/05-stock-report.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/06-daftar-api.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/07-stock-worker.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/08-daftar-api.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/09-catalog.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/cases/10-checkout.yaml
 delete mode 100644 challenges/lab-23-3-ten-broken-workloads/reference/notes.md
 create mode 100644 facts.json
```
