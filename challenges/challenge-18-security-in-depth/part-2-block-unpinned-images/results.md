# Challenge 18, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The starter policy (`contains`, no init containers, `[Warn]`) was applied first and let the bad Pods through; then the reference `policy.yaml` was laid over it.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: binding actions **Deny**; allowed: pinned; denied: tagged, lookalike, other-registry and init-unpinned, each with the policy's own message (`images must be pinned by digest (@sha256:...)` or `images must come from registry.kapra.example`); the same tagged Pod in the namespace `c18` is allowed; the Deployment in `c18-shop` stays at **0** ready with `FailedCreate` events that name the policy. The test passes (10 of 10).

```text
Part 2: block unpinned images
============================================================


# Step 2: the test fails on the starter
$ node --test challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs
✖ files: policy.yaml checks the registry with startsWith, and init containers too (1.668424ms)
✖ files: the binding denies, and selects only c18-shop (4.612261ms)
✔ files: the two messages stay as given (2.990945ms)
✔ files: both objects carry kc.challenge: "18" (0.837945ms)
✔ files: the given Pods and Deployment are unchanged in shape (1.846777ms)
✖ facts: the binding denied, and only the pinned Pod got in (0.548224ms)
✖ facts: each refusal gives the right message (0.370742ms)
✖ facts: the other namespace is untouched, and the Deployment got no Pod (0.275534ms)
✖ cluster: the live binding denies and selects only c18-shop (176.419345ms)
✔ cluster: no Deployment daftar-api is left in c18-shop (187.11935ms)
ℹ tests 10
ℹ suites 0
ℹ pass 4
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 504.42477

✖ failing tests:

test at challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:51:1
✖ files: policy.yaml checks the registry with startsWith, and init containers too (1.668424ms)
  AssertionError [ERR_ASSERTION]: policy.yaml still checks the registry with contains: evil.example/registry.kapra.example/... passes; use startsWith('registry.kapra.example/')
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:53:10)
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

test at challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:58:1
✖ files: the binding denies, and selects only c18-shop (4.612261ms)
  AssertionError [ERR_ASSERTION]: the binding says validationActions: [Warn], so failed rules only warn: use [Deny]
  + actual - expected
  
    [
  +   'Warn'
  -   'Deny'
    ]
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:62:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'Warn' ],
    expected: [ 'Deny' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:92:1
✖ facts: the binding denied, and only the pinned Pod got in (0.548224ms)
  AssertionError [ERR_ASSERTION]: c18.p2.binding_actions is missing: run node challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:36:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:94:16)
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

test at challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:99:1
✖ facts: each refusal gives the right message (0.370742ms)
  AssertionError [ERR_ASSERTION]: c18.p2.messages is missing: run node challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:36:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:100:13)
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

test at challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:105:1
✖ facts: the other namespace is untouched, and the Deployment got no Pod (0.275534ms)
  AssertionError [ERR_ASSERTION]: c18.p2.other_namespace_allowed is missing: run node challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:36:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:107:16)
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

test at challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs:115:1
[... 21 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 3 to 6: the starter policy (contains, no init containers, Warn) lets the bad Pods through
$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml
validatingadmissionpolicy.admissionregistration.k8s.io/c18-trusted-images created
validatingadmissionpolicybinding.admissionregistration.k8s.io/c18-trusted-images created

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/tagged.yaml -n c18-shop
Warning: Validation failed for ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images': images must be pinned by digest (@sha256:...)
pod/tagged created (server dry run)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/lookalike.yaml -n c18-shop
pod/lookalike created (server dry run)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/init-unpinned.yaml -n c18-shop
pod/init-unpinned created (server dry run)

# Steps 7 and 8: the policy fixed (the reference file), applied
$ cp -R challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/reference/. challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/ && rm -rf challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml
diff --git a/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml b/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml
index 079adaf..21decd7 100644
--- a/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml
+++ b/challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml
@@ -12,11 +12,14 @@ spec:
         apiVersions: ["v1"]
         operations: ["CREATE", "UPDATE"]
         resources: ["pods"]
+  variables:
+    - name: images
+      expression: "object.spec.containers.map(c, c.image) + (has(object.spec.initContainers) ? object.spec.initContainers.map(c, c.image) : [])"
   validations:
-    - expression: "object.spec.containers.all(c, c.image.contains('registry.kapra.example/'))"
+    - expression: "variables.images.all(i, i.startsWith('registry.kapra.example/'))"
       message: "images must come from registry.kapra.example"
       reason: Forbidden
-    - expression: "object.spec.containers.all(c, c.image.contains('@sha256:'))"
+    - expression: "variables.images.all(i, i.contains('@sha256:'))"
       message: "images must be pinned by digest (@sha256:...)"
       reason: Forbidden
 ---
@@ -28,7 +31,7 @@ metadata:
     kc.challenge: "18"
 spec:
   policyName: c18-trusted-images
-  validationActions: [Warn]
+  validationActions: [Deny]
   matchResources:
     namespaceSelector:
       matchLabels:

$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml
validatingadmissionpolicy.admissionregistration.k8s.io/c18-trusted-images configured
validatingadmissionpolicybinding.admissionregistration.k8s.io/c18-trusted-images configured

# Steps 9 to 14: the pinned Pod is allowed; the rest are refused; another namespace is not affected
$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/pinned.yaml -n c18-shop
pod/pinned created (server dry run)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/tagged.yaml -n c18-shop
Error from server (Forbidden): error when creating "challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/tagged.yaml": pods "tagged" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must be pinned by digest (@sha256:...)
(exit 1)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/lookalike.yaml -n c18-shop
Error from server (Forbidden): error when creating "challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/lookalike.yaml": pods "lookalike" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
(exit 1)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/other-registry.yaml -n c18-shop
Error from server (Forbidden): error when creating "challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/other-registry.yaml": pods "other-registry" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
(exit 1)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/init-unpinned.yaml -n c18-shop
Error from server (Forbidden): error when creating "challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/init-unpinned.yaml": pods "init-unpinned" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must be pinned by digest (@sha256:...)
(exit 1)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/pods/tagged.yaml -n c18
pod/tagged created (server dry run)

# Steps 15 to 17: a Deployment with a bad image is stored, but its ReplicaSet cannot make a Pod
$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/deployment.yaml -n c18-shop
deployment.apps/daftar-api created

$ kubectl get deployment daftar-api -n c18-shop
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   0/1     0            0           10s

$ kubectl get events -n c18-shop --field-selector reason=FailedCreate
LAST SEEN   TYPE      REASON         OBJECT                             MESSAGE
10s         Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-6tthq" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
10s         Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-spkbz" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
10s         Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-k9v27" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
10s         Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-68qxf" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
10s         Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-swlq6" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
10s         Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-w69z5" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
9s          Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-p4lgb" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
9s          Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-qrdnf" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
8s          Warning   FailedCreate   replicaset/daftar-api-554755d68b   Error creating: pods "daftar-api-554755d68b-tw9k8" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example
5s          Warning   FailedCreate   replicaset/daftar-api-554755d68b   (combined from similar events): Error creating: pods "daftar-api-554755d68b-8vqtj" is forbidden: ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request: images must come from registry.kapra.example

# Steps 18 to 20: run.mjs, the facts, the test
$ node challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/run.mjs
context guard: ok (kind-kc-c18)
binding: Deny
allowed  pinned
denied   init-unpinned     images must be pinned by digest (@sha256:...)
denied   lookalike         images must come from registry.kapra.example
denied   other-registry    images must come from registry.kapra.example
denied   tagged            images must be pinned by digest (@sha256:...)
tagged in c18: allowed
deployment applied in c18-shop, waiting 20 s
deployment in c18-shop: 0/1 ready, FailedCreate names c18-trusted-images
deployment daftar-api deleted from c18-shop
facts: c18.p2 written (node toolkit/facts.js c18.p2)

$ node toolkit/facts.js c18.p2
c18.p2.allowed                    = ["pinned"]
c18.p2.binding_actions            = "Deny"
c18.p2.denied                     = ["init-unpinned","lookalike","other-registry","tagged"]
c18.p2.deployment_ready           = 0
c18.p2.failed_create_names_policy = true
c18.p2.messages                   = {"init-unpinned":"images must be pinned by digest (@sha256:...)","lookalike":"images must come from registry.kapra.example","other-registry":"images must come from registry.kapra.example","tagged":"images must be pinned by digest (@sha256:...)"}
c18.p2.other_namespace_allowed    = true

$ node --test challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs
✔ files: policy.yaml checks the registry with startsWith, and init containers too (1.254355ms)
✔ files: the binding denies, and selects only c18-shop (4.098224ms)
✔ files: the two messages stay as given (0.745394ms)
✔ files: both objects carry kc.challenge: "18" (2.108784ms)
✔ files: the given Pods and Deployment are unchanged in shape (1.868143ms)
✔ facts: the binding denied, and only the pinned Pod got in (0.600163ms)
✔ facts: each refusal gives the right message (0.280434ms)
✔ facts: the other namespace is untouched, and the Deployment got no Pod (0.199122ms)
✔ cluster: the live binding denies and selects only c18-shop (171.344458ms)
✔ cluster: no Deployment daftar-api is left in c18-shop (162.812302ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 457.405133

$ git add challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/policy.yaml facts.json && git commit -m "Challenge 18 part 2: block unpinned and foreign images"
[main a40003f] Challenge 18 part 2: block unpinned and foreign images
 2 files changed, 26 insertions(+), 4 deletions(-)
```
