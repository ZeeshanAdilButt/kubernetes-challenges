# Challenge 13, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, chart-testing v3.15.0 and Node.js 24, Docker Engine 28.0.4. Run 49277505387 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `prediction.json` (`false`); the labels line of `deployment.yaml` fixed with one `sed` as README step 6 says; then the reference `_helpers.tpl`, `deployment.yaml` and `service.yaml` laid over the chart (selector helper, `required`, `quote`). No challenge bug in this part.

Key numbers: `helm lint` fails first on a YAML parse error, then `--strict` passes; tests 1, 4 and 6 fail, then all seven pass; lint without a db host exits **0** and `helm template` without one exits **1** with the required message (the guess `false` was right); the install with a wait took **2.9 s**, revision 1, **2** ready endpoints, `helm test` `Succeeded`. The test passes.

```text
Part 1: helpers and a required value
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs
▶ the daftar-api chart, rendered
  ✖ the Service selects the Pods (68.488958ms)
  ✖ the selector holds nothing that changes (64.068302ms)
  ✖ every object has the full labels (64.695726ms)
  ✖ an empty db.host stops the render when postgres is off (63.358026ms)
  ✖ prod values render (63.081846ms)
  ✖ env values are strings (66.63776ms)
  ✖ dev values render (63.697158ms)
✖ the daftar-api chart, rendered (455.487741ms)
▶ the chart files (no Helm needed)
  ✖ _helpers.tpl has a selector helper that the labels helper includes (0.55028ms)
  ✖ _helpers.tpl requires db.host when postgres is off (0.416846ms)
  ✖ deployment.yaml and service.yaml use the helpers (0.335122ms)
  ✖ prediction.json holds your guess (0.720274ms)
✖ the chart files (no Helm needed) (2.395523ms)
✖ helm lint --strict passes (65.717362ms)
▶ facts from run.mjs
  ✖ the release installed and the Service has both Pods (0.202673ms)
  ✖ lint passed and template stopped without db.host (0.108262ms)
  ✖ helm test passed (0.062391ms)
✖ facts from run.mjs (0.505366ms)
ℹ tests 15
ℹ suites 3
ℹ pass 0
ℹ fail 15
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 589.67312

✖ failing tests:

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:19:3
✖ the Service selects the Pods (68.488958ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/lib.mjs:43:28)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:20:23)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:32:3
✖ the selector holds nothing that changes (64.068302ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/lib.mjs:43:28)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:33:30)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:39:3
✖ every object has the full labels (64.695726ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/lib.mjs:43:28)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:40:23)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:51:3
✖ an empty db.host stops the render when postgres is off (63.358026ms)
  AssertionError [ERR_ASSERTION]: the render failed, but not with the required message: Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:54:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key\n\nUse --debug flag to render out invalid YAML\n',
    expected: /db\.host is required when postgres\.enabled is false/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:57:3
✖ prod values render (63.081846ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/lib.mjs:43:28)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:58:23)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:68:3
✖ env values are strings (66.63776ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/lib.mjs:43:28)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:69:30)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:78:3
✖ dev values render (63.697158ms)
  AssertionError [ERR_ASSERTION]: helm template failed: fix helm lint first
  Error: YAML parse error on daftar-api/templates/deployment.yaml: error converting YAML to JSON: yaml: line 6: did not find expected key
      at render (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/lib.mjs:43:28)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:79:23)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:20:3
✖ _helpers.tpl has a selector helper that the labels helper includes (0.55028ms)
  AssertionError [ERR_ASSERTION]: the Service selects app: daftar-api, which no Pod has; use the selector helper in both places (define daftar-api.selectorLabels in _helpers.tpl)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:22:12)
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
    actual: '{{- define "daftar-api.labels" -}}\napp.kubernetes.io/name: {{ .Chart.Name }}\napp.kubernetes.io/instance: {{ .Release.Name }}\nhelm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}\napp.kubernetes.io/version: {{ .Chart.AppVersion | quote }}\napp.kubernetes.io/managed-by: {{ .Release.Service }}\nkc.challenge: "13"\n{{- end }}\n\n{{- define "daftar-api.image" -}}\n{{- if .Values.image.digest -}}\n{{ .Values.image.repository }}@{{ .Values.image.digest }}\n{{- else -}}\n{{ .Values.image.repository }}:{{ .Values.image.tag }}\n{{- end -}}\n{{- end }}\n\n{{- define "daftar-api.dbHost" -}}\n{{- if .Values.postgres.enabled -}}\n{{ .Release.Name }}-postgres\n{{- else -}}\n{{ default "localhost" .Values.db.host }}\n{{- end -}}\n{{- end }}\n',
    expected: /define\s+"daftar-api\.selectorLabels"/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:27:3
✖ _helpers.tpl requires db.host when postgres is off (0.416846ms)
  AssertionError [ERR_ASSERTION]: the render passed and DB_URL points at localhost; use required, not default
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:29:12)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:33:3
✖ deployment.yaml and service.yaml use the helpers (0.335122ms)
  AssertionError [ERR_ASSERTION]: deployment.yaml has an include with indent after spaces: a YAML parse error; use {{- include ... | nindent 4 }}
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:35:12)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:42:3
✖ prediction.json holds your guess (0.720274ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json and commit it before you run helm lint
  + actual - expected
  
  + 'object'
  - 'boolean'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:44:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'object',
    expected: 'boolean',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:48:1
✖ helm lint --strict passes (65.717362ms)
  AssertionError [ERR_ASSERTION]: helm lint --strict fails: [ERROR] templates/deployment.yaml: unable to parse YAML: error converting YAML to JSON: yaml: line 6: did not find expected key
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:52:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Suite.postRun (node:internal/test_runner/test:1542:19)
      at Suite.run (node:internal/test_runner/test:1921:10)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:62:3
✖ the release installed and the Service has both Pods (0.202673ms)
  AssertionError [ERR_ASSERTION]: c13.p1.install_ok is missing: run node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:58:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:63:18)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:67:3
✖ lint passed and template stopped without db.host (0.108262ms)
  AssertionError [ERR_ASSERTION]: c13.p1.lint_without_db_host_exit_code is missing: run node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:58:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:68:18)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:73:3
✖ helm test passed (0.062391ms)
  AssertionError [ERR_ASSERTION]: c13.p1.helm_test_phase is missing: run node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:58:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs:74:18)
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

# Steps 2 to 4: the guess (the reference value), committed before the lint
$ cp challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/reference/prediction.json challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/prediction.json
{ "lint_catches_missing_db_host": false }

$ git add challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/prediction.json && git commit -m "Challenge 13 part 1: my guess"
[main d757f29] Challenge 13 part 1: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Step 5: helm lint: a YAML parse error in deployment.yaml
$ helm lint challenges/challenge-13-helm-in-depth/charts/daftar-api
==> Linting challenges/challenge-13-helm-in-depth/charts/daftar-api
[INFO] Chart.yaml: icon is recommended
[ERROR] templates/deployment.yaml: unable to parse YAML: error converting YAML to JSON: yaml: line 6: did not find expected key

Error: 1 chart(s) linted, 1 chart(s) failed
(exit 1)

# Step 6: fix the metadata labels line of deployment.yaml (include with nindent)
$ sed -i 's#{{ include "daftar-api.labels" . | indent 4 }}#{{- include "daftar-api.labels" . | nindent 4 }}#' challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml

$ git diff -- challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml
diff --git a/challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml b/challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml
index f22d91d..010ce93 100644
--- a/challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml
+++ b/challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml
@@ -3,7 +3,7 @@ kind: Deployment
 metadata:
   name: {{ .Release.Name }}
   labels:
-    {{ include "daftar-api.labels" . | indent 4 }}
+    {{- include "daftar-api.labels" . | nindent 4 }}
 spec:
   replicas: {{ .Values.replicaCount }}
   selector:

# Step 7: lint --strict passes
$ helm lint challenges/challenge-13-helm-in-depth/charts/daftar-api --strict
==> Linting challenges/challenge-13-helm-in-depth/charts/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

# Step 8: tests 1, 4 and 6 fail
$ node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs
▶ the daftar-api chart, rendered
  ✖ the Service selects the Pods (78.088402ms)
  ✔ the selector holds nothing that changes (73.407901ms)
  ✔ every object has the full labels (66.298625ms)
  ✖ an empty db.host stops the render when postgres is off (64.298286ms)
  ✔ prod values render (65.667013ms)
  ✖ env values are strings (73.352504ms)
  ✔ dev values render (62.691283ms)
✖ the daftar-api chart, rendered (485.362753ms)
ℹ tests 7
ℹ suites 1
ℹ pass 4
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 551.222477

✖ failing tests:

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:19:3
✖ the Service selects the Pods (78.088402ms)
  AssertionError [ERR_ASSERTION]: the Service selects app: daftar-api, which no Pod has; use the selector helper in both places
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:25:12)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:51:3
✖ an empty db.host stops the render when postgres is off (64.298286ms)
  AssertionError [ERR_ASSERTION]: the render passed and DB_URL points at localhost; use required, not default
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:53:30)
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

test at challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:68:3
✖ env values are strings (73.352504ms)
  AssertionError [ERR_ASSERTION]: WARMUP_MS renders as a number; pipe it to quote
  
  'number' !== 'string'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs:71:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'number',
    expected: 'string',
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# Step 9: the selectorLabels helper, required for db.host, quote for WARMUP_MS (the reference templates)
$ cp challenges/challenge-13-helm-in-depth/reference/charts/daftar-api/templates/_helpers.tpl challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/_helpers.tpl   (the reference fix of this file)

$ cp challenges/challenge-13-helm-in-depth/reference/charts/daftar-api/templates/deployment.yaml challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/deployment.yaml   (the reference fix of this file)

$ cp challenges/challenge-13-helm-in-depth/reference/charts/daftar-api/templates/service.yaml challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/service.yaml   (the reference fix of this file)

$ git diff --stat -- challenges/challenge-13-helm-in-depth/charts/daftar-api
 .../charts/daftar-api/templates/_helpers.tpl                 |  8 ++++++--
 .../charts/daftar-api/templates/deployment.yaml              | 12 ++++--------
 .../charts/daftar-api/templates/service.yaml                 |  2 +-
 3 files changed, 11 insertions(+), 11 deletions(-)

# Step 10: lint without a db host still passes
$ helm lint challenges/challenge-13-helm-in-depth/charts/daftar-api --set postgres.enabled=false
level=WARN msg="missing required values" message="db.host is required when postgres.enabled is false"
==> Linting challenges/challenge-13-helm-in-depth/charts/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

# Step 11: template without a db host fails with the required message
$ helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar --set postgres.enabled=false
Error: execution error at (daftar-api/templates/deployment.yaml:34:75): db.host is required when postgres.enabled is false

Use --debug flag to render out invalid YAML
(exit 1)

# Step 12: prod values: replicas 3, DB_URL on kapra-db.prod.internal, limits 256Mi
$ helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/prod.yaml --show-only templates/deployment.yaml
---
# Source: daftar-api/templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  labels:
    app.kubernetes.io/name: daftar-api
    app.kubernetes.io/instance: daftar-api
    helm.sh/chart: daftar-api-0.2.0
    app.kubernetes.io/version: "1.0.0"
    app.kubernetes.io/managed-by: Helm
    kc.challenge: "13"
spec:
  replicas: 3
  selector:
    matchLabels:
      app.kubernetes.io/name: daftar-api
      app.kubernetes.io/instance: daftar-api
  template:
    metadata:
      labels:
        app.kubernetes.io/name: daftar-api
        app.kubernetes.io/instance: daftar-api
        helm.sh/chart: daftar-api-0.2.0
        app.kubernetes.io/version: "1.0.0"
        app.kubernetes.io/managed-by: Helm
        kc.challenge: "13"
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
            - name: LOG_LEVEL
              value: "info"
            - name: WARMUP_MS
              value: "0"
            - name: DB_URL
              value: "postgres://kapra@kapra-db.prod.internal:5432/kapra"
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: kapra-db-auth
                  key: POSTGRES_PASSWORD
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            periodSeconds: 2
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 10
          resources:
            limits:
              cpu: 500m
              memory: 256Mi
            requests:
              cpu: 100m
              memory: 128Mi


# Step 13: all seven template tests pass
$ node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs
▶ the daftar-api chart, rendered
  ✔ the Service selects the Pods (72.276946ms)
  ✔ the selector holds nothing that changes (72.472699ms)
  ✔ every object has the full labels (65.759718ms)
  ✔ an empty db.host stops the render when postgres is off (86.372301ms)
  ✔ prod values render (75.544707ms)
  ✔ env values are strings (74.918567ms)
  ✔ dev values render (65.082328ms)
✔ the daftar-api chart, rendered (514.079632ms)
ℹ tests 7
ℹ suites 1
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 571.183171

# Step 14: run.mjs
$ node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs
context guard: ok (kind-kc-c13)
helm v4.3.2+g8346aaa
lint with postgres off and no db.host: exit 0
template with postgres off and no db.host: exit 1, required message yes
install: ok in 2.9 s
service daftar-api: 2 ready endpoints
helm test: Succeeded
facts written: c13.p1

# Steps 15 and 16: the facts and the test
$ node toolkit/facts.js c13.p1
c13.p1.helm_test_phase                         = "Succeeded"
c13.p1.install_ok                              = true
c13.p1.install_s                               = 2.9
c13.p1.lint_without_db_host_exit_code          = 0
c13.p1.prediction_lint_catches_missing_db_host = false
c13.p1.required_message_seen                   = true
c13.p1.revision                                = 1
c13.p1.service_ready_endpoints                 = 2
c13.p1.template_without_db_host_exit_code      = 1

$ node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs
▶ the daftar-api chart, rendered
  ✔ the Service selects the Pods (71.042791ms)
  ✔ the selector holds nothing that changes (64.423207ms)
  ✔ every object has the full labels (67.725754ms)
  ✔ an empty db.host stops the render when postgres is off (66.110877ms)
  ✔ prod values render (72.150517ms)
  ✔ env values are strings (67.683424ms)
  ✔ dev values render (67.019194ms)
✔ the daftar-api chart, rendered (478.075371ms)
▶ the chart files (no Helm needed)
  ✔ _helpers.tpl has a selector helper that the labels helper includes (0.395586ms)
  ✔ _helpers.tpl requires db.host when postgres is off (0.269323ms)
  ✔ deployment.yaml and service.yaml use the helpers (0.363192ms)
  ✔ prediction.json holds your guess (0.251839ms)
✔ the chart files (no Helm needed) (1.625861ms)
✔ helm lint --strict passes (69.936278ms)
▶ facts from run.mjs
  ✔ the release installed and the Service has both Pods (0.222406ms)
  ✔ lint passed and template stopped without db.host (0.163675ms)
  ✔ helm test passed (0.078195ms)
✔ facts from run.mjs (0.678271ms)
ℹ tests 15
ℹ suites 3
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 611.463991

$ git add challenges/challenge-13-helm-in-depth/charts/daftar-api/templates challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values facts.json && git commit -m "Challenge 13 part 1: helpers and a required value"
[main f069e3f] Challenge 13 part 1: helpers and a required value
 5 files changed, 33 insertions(+), 12 deletions(-)
 create mode 100644 facts.json
```
