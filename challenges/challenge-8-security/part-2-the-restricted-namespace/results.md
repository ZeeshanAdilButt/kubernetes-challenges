# Challenge 8, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276007714 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid the reference files over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose).

Key numbers: the starter api was admitted under baseline with a warning; after `enforce: restricted` the new Pod was refused with 4 failed checks and the old Pod kept running; the hardened api runs as uid 10001, root filesystem write gives `EROFS`, `/tmp` write `ok`, `/items` answers **200**; the control Pod is refused by a server dry run and never created. The test passes (22 of 22).

```text
==================================================================
Part 2: the restricted Namespace
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs
▶ files
  ✖ namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline (2.654338ms)
  ✔ api.yaml: Deployment daftar-api in kapra runs as the ServiceAccount daftar-api (0.782358ms)
  ✖ api.yaml: allowPrivilegeEscalation != false (1.511755ms)
  ✖ api.yaml: unrestricted capabilities (0.51839ms)
  ✖ api.yaml: runAsNonRoot != true, and runAsUser 10001 (0.507168ms)
  ✖ api.yaml: seccompProfile (0.49024ms)
  ✖ api.yaml: read-only root filesystem with an emptyDir at /tmp (0.505856ms)
  ✔ api.yaml: requests and limits (0.334064ms)
  ✔ control-pod.yaml is unchanged (no securityContext) (0.284175ms)
✖ files (8.901129ms)
▶ facts
  ✖ c8.p2.namespace_enforce is restricted (0.402019ms)
  ✖ c8.p2.namespace_warn is restricted (0.119109ms)
  ✖ c8.p2.namespace_audit is restricted (0.119374ms)
  ✖ c8.p2.control_admitted is false (0.144275ms)
  ✖ c8.p2.control_failed_checks is 4 (0.155468ms)
  ✖ c8.p2.control_created is false (0.134493ms)
  ✖ c8.p2.api_service_account is daftar-api (0.097ms)
  ✖ c8.p2.api_token_volume is false (0.088818ms)
  ✖ c8.p2.api_uid is 10001 (0.066814ms)
  ✖ c8.p2.api_tmp_write is ok (0.061034ms)
  ✖ c8.p2.items_status is 200 (0.059017ms)
  ✖ c8.p2.api_ready_replicas is 1 or more (0.2064ms)
  ✖ c8.p2.api_root_write is refused (0.162855ms)
✖ facts (2.344297ms)
ℹ tests 22
ℹ suites 2
ℹ pass 3
ℹ fail 19
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 77.700316

✖ failing tests:

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:29:3
✖ namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline (2.654338ms)
  AssertionError [ERR_ASSERTION]: kapra still enforces baseline: set pod-security.kubernetes.io/enforce to restricted
  + actual - expected
  
  + 'baseline'
  - 'restricted'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:35:12)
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
    actual: 'baseline',
    expected: 'restricted',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:49:3
✖ api.yaml: allowPrivilegeEscalation != false (1.511755ms)
  AssertionError [ERR_ASSERTION]: allowPrivilegeEscalation != false (container daftar-api must set securityContext.allowPrivilegeEscalation=false)
  + actual - expected
  
  + undefined
  - false
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:51:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:54:3
✖ api.yaml: unrestricted capabilities (0.51839ms)
  AssertionError [ERR_ASSERTION]: unrestricted capabilities (container daftar-api must set securityContext.capabilities.drop=["ALL"])
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:56:12)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:61:3
✖ api.yaml: runAsNonRoot != true, and runAsUser 10001 (0.507168ms)
  AssertionError [ERR_ASSERTION]: runAsNonRoot != true (pod or container daftar-api must set securityContext.runAsNonRoot=true)
  + actual - expected
  
  + undefined
  - true
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:63:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:67:3
✖ api.yaml: seccompProfile (0.49024ms)
  AssertionError [ERR_ASSERTION]: seccompProfile (pod or container daftar-api must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:70:12)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:73:3
✖ api.yaml: read-only root filesystem with an emptyDir at /tmp (0.505856ms)
  AssertionError [ERR_ASSERTION]: readOnlyRootFilesystem (container daftar-api should set securityContext.readOnlyRootFilesystem=true)
  + actual - expected
  
  + undefined
  - true
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:75:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.namespace_enforce is restricted (0.402019ms)
  AssertionError [ERR_ASSERTION]: c8.p2.namespace_enforce is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.namespace_warn is restricted (0.119109ms)
  AssertionError [ERR_ASSERTION]: c8.p2.namespace_warn is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.namespace_audit is restricted (0.119374ms)
  AssertionError [ERR_ASSERTION]: c8.p2.namespace_audit is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.control_admitted is false (0.144275ms)
  AssertionError [ERR_ASSERTION]: c8.p2.control_admitted is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.control_failed_checks is 4 (0.155468ms)
  AssertionError [ERR_ASSERTION]: c8.p2.control_failed_checks is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.control_created is false (0.134493ms)
  AssertionError [ERR_ASSERTION]: c8.p2.control_created is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.api_service_account is daftar-api (0.097ms)
  AssertionError [ERR_ASSERTION]: c8.p2.api_service_account is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.api_token_volume is false (0.088818ms)
  AssertionError [ERR_ASSERTION]: c8.p2.api_token_volume is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.api_uid is 10001 (0.066814ms)
  AssertionError [ERR_ASSERTION]: c8.p2.api_uid is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.api_tmp_write is ok (0.061034ms)
  AssertionError [ERR_ASSERTION]: c8.p2.api_tmp_write is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:120:5
✖ c8.p2.items_status is 200 (0.059017ms)
  AssertionError [ERR_ASSERTION]: c8.p2.items_status is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:121:17)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:125:3
✖ c8.p2.api_ready_replicas is 1 or more (0.2064ms)
  AssertionError [ERR_ASSERTION]: c8.p2.api_ready_replicas is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:126:15)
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

test at challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:129:3
✖ c8.p2.api_root_write is refused (0.162855ms)
  AssertionError [ERR_ASSERTION]: c8.p2.api_root_write is missing: run node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:116:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs:130:15)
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

# Steps 2 to 4: the Secrets and Postgres in kapra-data
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/secrets.yaml
secret/postgres-auth created
secret/daftar-db created

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/postgres.yaml
deployment.apps/postgres created
service/postgres created

$ kubectl rollout status deployment/postgres -n kapra-data --timeout=300s
Waiting for deployment "postgres" rollout to finish: 0 of 1 updated replicas are available...
deployment "postgres" successfully rolled out

# Steps 5 and 6: the starter api, admitted under baseline with a restricted warning
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml
Warning: would violate PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "daftar-api" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "daftar-api" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "daftar-api" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
deployment.apps/daftar-api created
service/daftar-api created

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 1 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Step 7: a server dry run of the stricter label
$ kubectl --context kind-kc-c8 label --dry-run=server --overwrite ns kapra pod-security.kubernetes.io/enforce=restricted
Warning: existing pods in namespace "kapra" violate the new PodSecurity enforce level "restricted:latest"
Warning: daftar-api-5fcb798c48-k4qfh: allowPrivilegeEscalation != false, unrestricted capabilities, runAsNonRoot != true, seccompProfile
namespace/kapra labeled (server dry run)

# Steps 8 and 9: enforce restricted for kapra (the reference namespaces.yaml, laid over ../namespaces.yaml)
$ cp challenges/challenge-8-security/part-2-the-restricted-namespace/reference/namespaces.yaml challenges/challenge-8-security/part-2-the-restricted-namespace/../namespaces.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-8-security/namespaces.yaml
diff --git a/challenges/challenge-8-security/namespaces.yaml b/challenges/challenge-8-security/namespaces.yaml
index 31a5e1b..46f45de 100644
--- a/challenges/challenge-8-security/namespaces.yaml
+++ b/challenges/challenge-8-security/namespaces.yaml
@@ -8,7 +8,7 @@ metadata:
   name: kapra
   labels:
     kc.challenge: "8"
-    pod-security.kubernetes.io/enforce: baseline
+    pod-security.kubernetes.io/enforce: restricted
     pod-security.kubernetes.io/warn: restricted
     pod-security.kubernetes.io/audit: restricted
 ---

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/namespaces.yaml
Warning: existing pods in namespace "kapra" violate the new PodSecurity enforce level "restricted:latest"
Warning: daftar-api-5fcb798c48-k4qfh: allowPrivilegeEscalation != false, unrestricted capabilities, runAsNonRoot != true, seccompProfile
namespace/kapra configured
namespace/kapra-data unchanged

# Steps 10 to 14: the old Pod runs on, the new one is refused
$ kubectl get pods -n kapra
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-5fcb798c48-k4qfh   1/1     Running   0          1s

$ kubectl --context kind-kc-c8 rollout restart deployment/daftar-api -n kapra
Warning: would violate PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "daftar-api" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "daftar-api" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "daftar-api" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
deployment.apps/daftar-api restarted

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=60s
Waiting for deployment spec update to be observed...
Waiting for deployment spec update to be observed...
Waiting for deployment "daftar-api" rollout to finish: 0 out of 1 new replicas have been updated...
error: timed out waiting for the condition
(exit 1)

$ kubectl get pods -n kapra
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-5fcb798c48-k4qfh   1/1     Running   0          62s

(wait timed out after 60 s: kubectl describe replicaset -n kapra -l app=daftar-api | grep -q "violates PodSecurity")
$ kubectl describe replicaset -n kapra -l app=daftar-api
Name:           daftar-api-5d4658d596
Namespace:      kapra
Selector:       app=daftar-api,pod-template-hash=5d4658d596
Labels:         app=daftar-api
                kc.challenge=8
                pod-template-hash=5d4658d596
Annotations:    deployment.kubernetes.io/desired-replicas: 1
                deployment.kubernetes.io/max-replicas: 2
                deployment.kubernetes.io/revision: 2
Controlled By:  Deployment/daftar-api
Replicas:       0 current / 1 desired
Pods Status:    0 Running / 0 Waiting / 0 Succeeded / 0 Failed
Pod Template:
  Labels:           app=daftar-api
                    kc.challenge=8
                    pod-template-hash=5d4658d596
  Annotations:      kubectl.kubernetes.io/restartedAt: 2026-12-14T11:31:03Z
  Service Account:  daftar-api
  Containers:
   daftar-api:
    Image:      daftar-api:1.0.0
    Port:       8080/TCP
    Host Port:  0/TCP
    Limits:
      cpu:     250m
      memory:  128Mi
    Requests:
      cpu:      50m
      memory:   64Mi
    Readiness:  http-get http://:8080/ready delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Environment:
      VERSION:     1.0.0
      DB_URL:      <set to the key 'DB_URL' in secret 'daftar-db'>  Optional: false
    Mounts:        <none>
  Volumes:         <none>
  Node-Selectors:  <none>
  Tolerations:     <none>
Conditions:
  Type             Status  Reason
  ----             ------  ------
  ReplicaFailure   True    FailedCreate


Name:           daftar-api-5fcb798c48
Namespace:      kapra
Selector:       app=daftar-api,pod-template-hash=5fcb798c48
Labels:         app=daftar-api
                kc.challenge=8
                pod-template-hash=5fcb798c48
Annotations:    deployment.kubernetes.io/desired-replicas: 1
                deployment.kubernetes.io/max-replicas: 2
                deployment.kubernetes.io/revision: 1
Controlled By:  Deployment/daftar-api
Replicas:       1 current / 1 desired
Pods Status:    1 Running / 0 Waiting / 0 Succeeded / 0 Failed
Pod Template:
  Labels:           app=daftar-api
                    kc.challenge=8
                    pod-template-hash=5fcb798c48
  Service Account:  daftar-api
  Containers:
   daftar-api:
    Image:      daftar-api:1.0.0
    Port:       8080/TCP
    Host Port:  0/TCP
    Limits:
      cpu:     250m
      memory:  128Mi
    Requests:
      cpu:      50m
      memory:   64Mi
    Readiness:  http-get http://:8080/ready delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Environment:
      VERSION:     1.0.0
      DB_URL:      <set to the key 'DB_URL' in secret 'daftar-db'>  Optional: false
    Mounts:        <none>
  Volumes:         <none>
  Node-Selectors:  <none>
  Tolerations:     <none>

# Steps 15 to 17: harden the api (the reference api.yaml), apply, roll out
$ cp challenges/challenge-8-security/part-2-the-restricted-namespace/reference/api.yaml challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml
diff --git a/challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml b/challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml
index cd6b8f5..c58888a 100644
--- a/challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml
+++ b/challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml
@@ -19,9 +19,20 @@ spec:
         kc.challenge: "8"
     spec:
       serviceAccountName: daftar-api
+      securityContext:
+        runAsNonRoot: true
+        runAsUser: 10001
+        runAsGroup: 10001
+        seccompProfile:
+          type: RuntimeDefault
       containers:
         - name: daftar-api
           image: daftar-api:1.0.0
+          securityContext:
+            allowPrivilegeEscalation: false
+            capabilities:
+              drop: ["ALL"]
+            readOnlyRootFilesystem: true
           imagePullPolicy: IfNotPresent
           ports:
             - containerPort: 8080
@@ -44,6 +55,12 @@ spec:
             limits:
               cpu: 250m
               memory: 128Mi
+          volumeMounts:
+            - name: tmp
+              mountPath: /tmp
+      volumes:
+        - name: tmp
+          emptyDir: {}
 ---
 apiVersion: v1
 kind: Service

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml
deployment.apps/daftar-api configured
service/daftar-api unchanged

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

# Steps 18 and 19: user 10001, and the api still reaches Postgres
$ kubectl exec -n kapra deploy/daftar-api -- node -e "console.log(process.getuid())"
10001

$ kubectl exec -n kapra deploy/daftar-api -- node -e "fetch('http://127.0.0.1:8080/items').then(r => console.log(r.status))"
200

# Steps 20 and 21: the control Pod is refused by a server dry run and never created
$ kubectl --context kind-kc-c8 apply --dry-run=server -f challenges/challenge-8-security/part-2-the-restricted-namespace/control-pod.yaml
Error from server (Forbidden): error when creating "challenges/challenge-8-security/part-2-the-restricted-namespace/control-pod.yaml": pods "daftar-api-check" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "daftar-api" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "daftar-api" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "daftar-api" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
(exit 1)

$ kubectl get pod daftar-api-check -n kapra
Error from server (NotFound): pods "daftar-api-check" not found
(exit 1)

# Steps 22 to 24: run.mjs --record, the facts, the test
$ node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record
context kind-kc-c8: ok
namespace kapra enforce: restricted   goal restricted
namespace kapra warn: restricted   goal restricted
namespace kapra audit: restricted   goal restricted
control daftar-api-check (dry run): refused, failed checks 4   expected refused, 4
  Error from server (Forbidden): error when creating "/home/runner/work/_temp/ref/challenges/challenge-8-security/part-2-the-restricted-namespace/control-pod.yaml": pods "daftar-api-check" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "daftar-api" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "daftar-api" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "daftar-api" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
control daftar-api-check exists: false   expected false
api ready replicas: 1   goal 1 or more
pod daftar-api-85d7f48956-772p7: serviceAccountName daftar-api   goal daftar-api
pod daftar-api-85d7f48956-772p7: token volume false   goal false
uid: 10001   goal 10001
write to /: EROFS   goal an error code
write to /tmp: ok   goal ok
GET /items: 200   goal 200
facts written: c8.p2
results.md written

$ node toolkit/facts.js c8.p2
c8.p2.api_ready_replicas    = 1
c8.p2.api_root_write        = "EROFS"
c8.p2.api_service_account   = "daftar-api"
c8.p2.api_tmp_write         = "ok"
c8.p2.api_token_volume      = false
c8.p2.api_uid               = 10001
c8.p2.control_admitted      = false
c8.p2.control_created       = false
c8.p2.control_failed_checks = 4
c8.p2.items_status          = 200
c8.p2.namespace_audit       = "restricted"
c8.p2.namespace_enforce     = "restricted"
c8.p2.namespace_warn        = "restricted"

$ node --test challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs
▶ files
  ✔ namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline (2.101483ms)
  ✔ api.yaml: Deployment daftar-api in kapra runs as the ServiceAccount daftar-api (1.018493ms)
  ✔ api.yaml: allowPrivilegeEscalation != false (1.84791ms)
  ✔ api.yaml: unrestricted capabilities (1.34397ms)
  ✔ api.yaml: runAsNonRoot != true, and runAsUser 10001 (0.482305ms)
  ✔ api.yaml: seccompProfile (0.410746ms)
  ✔ api.yaml: read-only root filesystem with an emptyDir at /tmp (0.406937ms)
  ✔ api.yaml: requests and limits (0.389031ms)
  ✔ control-pod.yaml is unchanged (no securityContext) (0.458263ms)
✔ files (9.823463ms)
▶ facts
  ✔ c8.p2.namespace_enforce is restricted (0.668326ms)
  ✔ c8.p2.namespace_warn is restricted (0.325051ms)
  ✔ c8.p2.namespace_audit is restricted (0.101196ms)
  ✔ c8.p2.control_admitted is false (0.10405ms)
  ✔ c8.p2.control_failed_checks is 4 (0.257792ms)
  ✔ c8.p2.control_created is false (0.134008ms)
  ✔ c8.p2.api_service_account is daftar-api (0.097572ms)
  ✔ c8.p2.api_token_volume is false (0.082451ms)
  ✔ c8.p2.api_uid is 10001 (0.061675ms)
  ✔ c8.p2.api_tmp_write is ok (0.052163ms)
  ✔ c8.p2.items_status is 200 (0.065674ms)
  ✔ c8.p2.api_ready_replicas is 1 or more (0.077692ms)
  ✔ c8.p2.api_root_write is refused (0.064247ms)
✔ facts (2.568156ms)
ℹ tests 22
ℹ suites 2
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 82.491609

$ git add -A challenges/challenge-8-security && git commit -m "Challenge 8 part 2: the restricted Namespace"
[main 583a044] Challenge 8 part 2: the restricted Namespace
 5 files changed, 36 insertions(+), 103 deletions(-)
 delete mode 100644 challenges/challenge-8-security/part-2-the-restricted-namespace/reference/api.yaml
 delete mode 100644 challenges/challenge-8-security/part-2-the-restricted-namespace/reference/namespaces.yaml
```
