# Challenge 9, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference files laid over the starter one file at a time, in the README order (service.yaml first, then deployment.yaml, _helpers.tpl and the seventh template test). No challenge bug was found in this part.

Key numbers: `helm lint` fails on the broken gap at first, then `--strict` passes; the template tests fail on tests 1, 2, 4, 5 and 7 and then all seven pass; the install with `--wait` took **1.8 s**, `helm test` gave `Phase: Succeeded`; the bad upgrade (readiness `/never-ready`, rollback on failure, 60 s) failed with exit 1 after **60.3 s**; the history has **5 revisions** and revision 5 is deployed with 2 replicas. The guess was `false` (helm lint does not catch a wrong probe path), and it was right. The test passes.

```text
Part 1: a chart
==================================================================

# Step 6: the test fails on purpose
$ node --test challenges/challenge-9-shipping/part-1-a-chart/test.mjs
▶ helm template
  ✖ defaults: image by tag and the probe paths (34.144816ms)
  ✖ defaults: resources from values (30.665216ms)
  ✖ replicaCount from --set (28.354202ms)
  ✖ memory limit from --set (29.245059ms)
  ✖ image by digest (27.776408ms)
  ✖ Service selects the Pods (27.996934ms)
  ✖ the Service port comes from values (0.124184ms)
✖ helm template (179.569219ms)
▶ files
  ✖ prediction.json holds your guess (0.654885ms)
✖ files (0.861849ms)
▶ helm lint
  ✖ helm lint --strict passes (28.461162ms)
✖ helm lint (28.615516ms)
▶ facts
  ✖ the chart installed and its test passed (0.458096ms)
  ✖ the live Deployment has the probe path and limit from values (0.157664ms)
  ✖ the bad upgrade failed and was rolled back (0.127597ms)
  ✖ the rollback to revision 1 brought back 2 replicas (0.101549ms)
✖ facts (0.983493ms)
ℹ tests 13
ℹ suites 4
ℹ pass 0
ℹ fail 13
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 277.240428

✖ failing tests:

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:76:3
✖ defaults: image by tag and the probe paths (34.144816ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:26:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:77:19)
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
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:86:3
✖ defaults: resources from values (30.665216ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:26:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:87:19)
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
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:94:3
✖ replicaCount from --set (28.354202ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:26:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:95:19)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:99:3
✖ memory limit from --set (29.245059ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:26:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:100:19)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:106:3
✖ image by digest (27.776408ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:26:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:107:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:116:3
✖ Service selects the Pods (27.996934ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:26:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:117:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:127:3
✖ the Service port comes from values (0.124184ms)
  AssertionError [ERR_ASSERTION]: write this test: render with --set service.port=8081 and check the Service
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:128:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/test.mjs:23:3
✖ prediction.json holds your guess (0.654885ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json and commit it before you run helm lint
  + actual - expected
  
  + 'object'
  - 'boolean'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:30:12)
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
    actual: 'object',
    expected: 'boolean',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/test.mjs:35:3
✖ helm lint --strict passes (28.461162ms)
  AssertionError [ERR_ASSERTION]: helm lint --strict fails: [ERROR] templates/: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:39:12)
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
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/test.mjs:49:3
✖ the chart installed and its test passed (0.458096ms)
  AssertionError [ERR_ASSERTION]: c9.p1.install_ok is missing: run node challenges/challenge-9-shipping/part-1-a-chart/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:44:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:51:18)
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

test at challenges/challenge-9-shipping/part-1-a-chart/test.mjs:55:3
✖ the live Deployment has the probe path and limit from values (0.157664ms)
  AssertionError [ERR_ASSERTION]: c9.p1.live_readiness_path is missing: run node challenges/challenge-9-shipping/part-1-a-chart/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:44:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:57:18)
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

test at challenges/challenge-9-shipping/part-1-a-chart/test.mjs:61:3
✖ the bad upgrade failed and was rolled back (0.127597ms)
  AssertionError [ERR_ASSERTION]: c9.p1.bad_upgrade_exit_code is missing: run node challenges/challenge-9-shipping/part-1-a-chart/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:44:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:63:21)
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

test at challenges/challenge-9-shipping/part-1-a-chart/test.mjs:69:3
✖ the rollback to revision 1 brought back 2 replicas (0.101549ms)
  AssertionError [ERR_ASSERTION]: c9.p1.replicas_after_rollback is missing: run node challenges/challenge-9-shipping/part-1-a-chart/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:44:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/test.mjs:71:18)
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

# Steps 7 to 9: the guess (the reference value), committed before the lint
$ cp challenges/challenge-9-shipping/part-1-a-chart/reference/prediction.json challenges/challenge-9-shipping/part-1-a-chart/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-9-shipping/part-1-a-chart/prediction.json
{ "lint_catches_probe_fault": false }

$ git add challenges/challenge-9-shipping/part-1-a-chart/prediction.json && git commit -m "Challenge 9 part 1: my guess"
[main 794acea] Challenge 9 part 1: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Step 10: helm lint fails on the broken gap in service.yaml
$ helm lint challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api
==> Linting challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api
[INFO] Chart.yaml: icon is recommended
[ERROR] templates/: parse error at (daftar-api/templates/service.yaml:11): unexpected "}" in operand

Error: 1 chart(s) linted, 1 chart(s) failed
(exit 1)

# Step 11: fix templates/service.yaml (both closing braces)
$ cp challenges/challenge-9-shipping/part-1-a-chart/reference/chart/daftar-api/templates/service.yaml challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/service.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/service.yaml
diff --git a/challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/service.yaml b/challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/service.yaml
index 8bf85ff..0b756e0 100644
--- a/challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/service.yaml
+++ b/challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/service.yaml
@@ -8,7 +8,7 @@ metadata:
 spec:
   selector:
     app.kubernetes.io/name: daftar-api
-    app.kubernetes.io/instance: {{ .Release.Name }
+    app.kubernetes.io/instance: {{ .Release.Name }}
   ports:
     - port: {{ .Values.service.port }}
       targetPort: 8080

# Step 12: lint --strict passes
$ helm lint challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --strict
==> Linting challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

# Step 13: the rendered Deployment: readiness probe on /health, no resources
$ helm template daftar-api challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --show-only templates/deployment.yaml
---
# Source: daftar-api/templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  labels:
    app.kubernetes.io/name: daftar-api
    app.kubernetes.io/instance: daftar-api
    kc.challenge: "9"
spec:
  replicas: 2
  selector:
    matchLabels:
      app.kubernetes.io/name: daftar-api
      app.kubernetes.io/instance: daftar-api
  template:
    metadata:
      labels:
        app.kubernetes.io/name: daftar-api
        app.kubernetes.io/instance: daftar-api
        kc.challenge: "9"
    spec:
      containers:
        - name: daftar-api
          image: daftar-api:1.0.0
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 8080
          env:
            - name: VERSION
              value: "1.0.0"
          readinessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 2
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 10


# Step 14: the template tests fail on purpose (1, 2, 4, 5 and 7)
$ node --test challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs
▶ helm template
  ✖ defaults: image by tag and the probe paths (33.813746ms)
  ✖ defaults: resources from values (32.518991ms)
  ✔ replicaCount from --set (29.870959ms)
  ✖ memory limit from --set (31.734352ms)
  ✖ image by digest (30.764369ms)
  ✔ Service selects the Pods (29.008257ms)
  ✖ the Service port comes from values (0.180768ms)
✖ helm template (189.072147ms)
ℹ tests 7
ℹ suites 1
ℹ pass 2
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 238.255753

✖ failing tests:

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:76:3
✖ defaults: image by tag and the probe paths (33.813746ms)
  AssertionError [ERR_ASSERTION]: readinessProbe checks /health; it should read .Values.probes.readiness.path (/ready)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:82:12)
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
    actual: '            httpGet:\n              path: /health\n              port: 8080\n            periodSeconds: 2',
    expected: /path: \/ready\s*$/m,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:86:3
✖ defaults: resources from values (32.518991ms)
  AssertionError [ERR_ASSERTION]: no resources in the rendered Deployment: values.yaml has them, but the template never renders them
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:89:12)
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
    actual: '',
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:99:3
✖ memory limit from --set (31.734352ms)
  AssertionError [ERR_ASSERTION]: no resources in the rendered Deployment: values.yaml has them, but the template never renders them
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:102:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:106:3
✖ image by digest (30.764369ms)
  AssertionError [ERR_ASSERTION]: image.digest is set but the image is still daftar-api:1.0.0
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:111:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '\n# Source: daftar-api/templates/deployment.yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: t\n  labels:\n    app.kubernetes.io/name: daftar-api\n    app.kubernetes.io/instance: t\n    kc.challenge: "9"\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app.kubernetes.io/name: daftar-api\n      app.kubernetes.io/instance: t\n  template:\n    metadata:\n      labels:\n        app.kubernetes.io/name: daftar-api\n        app.kubernetes.io/instance: t\n        kc.challenge: "9"\n    spec:\n      containers:\n        - name: daftar-api\n          image: daftar-api:1.0.0\n          imagePullPolicy: IfNotPresent\n          ports:\n            - containerPort: 8080\n          env:\n            - name: VERSION\n              value: "1.0.0"\n          readinessProbe:\n            httpGet:\n              path: /health\n              port: 8080\n            periodSeconds: 2\n          livenessProbe:\n            httpGet:\n              path: /health\n              port: 8080\n            periodSeconds: 10\n',
    expected: /daftar-api:1\.0\.0/,
    operator: 'doesNotMatch',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:127:3
✖ the Service port comes from values (0.180768ms)
  AssertionError [ERR_ASSERTION]: write this test: render with --set service.port=8081 and check the Service
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs:128:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }
(exit 1)

# Step 15: fix deployment.yaml and _helpers.tpl, write test 7
$ cp challenges/challenge-9-shipping/part-1-a-chart/reference/chart/daftar-api/templates/deployment.yaml challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/deployment.yaml   (the reference fix of this file)

$ cp challenges/challenge-9-shipping/part-1-a-chart/reference/chart/daftar-api/templates/_helpers.tpl challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api/templates/_helpers.tpl   (the reference fix of this file)

$ cp challenges/challenge-9-shipping/part-1-a-chart/reference/template.test.mjs challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs   (the reference fix of this file)

$ git diff --stat -- challenges/challenge-9-shipping/part-1-a-chart
 .../part-1-a-chart/chart/daftar-api/templates/_helpers.tpl            | 4 ++++
 .../part-1-a-chart/chart/daftar-api/templates/deployment.yaml         | 4 +++-
 .../part-1-a-chart/chart/daftar-api/templates/service.yaml            | 2 +-
 challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs      | 4 +++-
 4 files changed, 11 insertions(+), 3 deletions(-)

# Step 16: all seven template tests pass
$ node --test challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs
▶ helm template
  ✔ defaults: image by tag and the probe paths (30.650355ms)
  ✔ defaults: resources from values (29.244861ms)
  ✔ replicaCount from --set (28.289188ms)
  ✔ memory limit from --set (27.912419ms)
  ✔ image by digest (32.166272ms)
  ✔ Service selects the Pods (31.339339ms)
  ✔ the Service port comes from values (27.657097ms)
✔ helm template (208.337704ms)
ℹ tests 7
ℹ suites 1
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 254.780987

# Step 17: install with a wait
$ helm --kube-context kind-kc-c9 upgrade --install daftar-api challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --namespace daftar --create-namespace --wait --timeout 180s
Release "daftar-api" does not exist. Installing it now.
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:10:20 2026
NAMESPACE: daftar
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete

# Step 18: one revision
$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS  	CHART           	APP VERSION	DESCRIPTION     
1       	Mon Dec 14 11:10:20 2026	deployed	daftar-api-0.1.0	1.0.0      	Install complete

# Step 19: the chart's test Pod
$ helm test daftar-api -n daftar --logs --kube-context kind-kc-c9
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:10:20 2026
NAMESPACE: daftar
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
TEST SUITE:     daftar-api-test-ready
Last Started:   Mon Dec 14 11:10:22 2026
Last Completed: Mon Dec 14 11:10:25 2026
Phase:          Succeeded

POD LOGS: daftar-api-test-ready (check)
ready 200


# Step 20: run.mjs (it includes a bad upgrade with a 60 s timeout)
$ node challenges/challenge-9-shipping/part-1-a-chart/run.mjs
context guard: ok (kind-kc-c9)
context kind-kc-c9: ok
helm v4.3.2
helm lint --strict: ok
install, wait: deployed, revision 1
helm test: Succeeded
live Deployment: image daftar-api:1.0.0, readiness /ready, memory limit 128Mi
bad upgrade (readiness /never-ready, rollback on failure, 60 s): failed, exit 1
upgrade replicaCount=3: deployed, revision 4
rollback to 1: deployed, revision 5, replicas 2
revision 1: superseded, Install complete
revision 2: failed, Upgrade "daftar-api" failed: resource Deployment/daftar/daftar-api not ready. status: InProgress, message: Updated: 1/2
context deadline exceeded
revision 3: superseded, Rollback to 1
revision 4: superseded, Upgrade complete
revision 5: deployed, Rollback to 1
facts written: c9.p1

# Step 21: the facts
$ node toolkit/facts.js c9.p1
c9.p1.bad_upgrade_exit_code               = 1
c9.p1.bad_upgrade_s                       = 60.3
c9.p1.deployed_revision                   = 5
c9.p1.helm_test_phase                     = "Succeeded"
c9.p1.helm_version                        = "v4.3.2"
c9.p1.history                             = [{"revision":1,"status":"superseded","description":"Install complete"},{"revision":2,"status":"failed","description":"Upgrade \"daftar-api\" failed: resource Deployment/daftar/daftar-api not ready. status: InProgress, message: Updated: 1/2\ncontext deadline exceeded"},{"revision":3,"status":"superseded","description":"Rollback to 1"},{"revision":4,"status":"superseded","description":"Upgrade complete"},{"revision":5,"status":"deployed","description":"Rollback to 1"}]
c9.p1.install_ok                          = true
c9.p1.install_s                           = 1.8
c9.p1.lint_ok                             = true
c9.p1.live_image                          = "daftar-api:1.0.0"
c9.p1.live_memory_limit                   = "128Mi"
c9.p1.live_readiness_path                 = "/ready"
c9.p1.prediction_lint_catches_probe_fault = false
c9.p1.replicas_after_rollback             = 2
c9.p1.revisions_count                     = 5
c9.p1.rollback_ok                         = true
c9.p1.scaled_replicas                     = 3

# Step 22: the test passes
$ node --test challenges/challenge-9-shipping/part-1-a-chart/test.mjs
▶ helm template
  ✔ defaults: image by tag and the probe paths (30.368469ms)
  ✔ defaults: resources from values (27.70304ms)
  ✔ replicaCount from --set (28.031343ms)
  ✔ memory limit from --set (28.078628ms)
  ✔ image by digest (28.49548ms)
  ✔ Service selects the Pods (33.423226ms)
  ✔ the Service port comes from values (29.298153ms)
✔ helm template (206.434747ms)
▶ files
  ✔ prediction.json holds your guess (0.287751ms)
✔ files (1.54455ms)
▶ helm lint
  ✔ helm lint --strict passes (35.072993ms)
✔ helm lint (35.226284ms)
▶ facts
  ✔ the chart installed and its test passed (0.577437ms)
  ✔ the live Deployment has the probe path and limit from values (0.217517ms)
  ✔ the bad upgrade failed and was rolled back (0.202218ms)
  ✔ the rollback to revision 1 brought back 2 replicas (0.155646ms)
✔ facts (1.404731ms)
ℹ tests 13
ℹ suites 4
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 301.730331

$ git add challenges/challenge-9-shipping/part-1-a-chart facts.json && git commit -m "Challenge 9 part 1: a chart that tests green"
[main 3193db1] Challenge 9 part 1: a chart that tests green
 6 files changed, 85 insertions(+), 5 deletions(-)
 create mode 100644 facts.json
```
