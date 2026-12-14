# Challenge 12, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `policy.yaml` (allow a digest, find the tag after the last `/`, refuse `latest`, `validationActions: [Deny]`) laid over the starter after the starter had let `latest.yaml` through. The script waited until the API server enforced the new policy before the five dry runs.

Key numbers: denied `latest`, `port-no-tag` and `untagged`; allowed `pinned` and `digest`; `latest` in the namespace `default` passed. With the webhook that cannot answer (failurePolicy Fail) a create in c12 was refused after **1075 ms** (about 1 s, not the 5 s of the timeout, because the Service has no Pods and the connection is refused at once); reads still worked; with failurePolicy Ignore the create took **43 ms** and passed unchecked. The webhook was removed and the test passes.

```text
Part 3: an admission policy, and a webhook that cannot answer
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs
✖ policy.yaml: the binding refuses, and selects only c12 (4.029527ms)
▶ facts from run.mjs
  ✖ the binding denies (0.299687ms)
  ✖ the five Pods (0.169124ms)
  ✖ the broken webhook drill (0.144229ms)
✖ facts from run.mjs (1.039872ms)
✔ no broken webhook is left on kc-c12 (47.817203ms)
ℹ tests 5
ℹ suites 1
ℹ pass 1
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 180.136779

✖ failing tests:

test at challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:21:1
✖ policy.yaml: the binding refuses, and selects only c12 (4.029527ms)
  AssertionError [ERR_ASSERTION]: the binding only warns: change validationActions to [Deny]
  + actual - expected
  
    [
  +   'Warn'
  -   'Deny'
    ]
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:25:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'Warn' ],
    expected: [ 'Deny' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:36:3
✖ the binding denies (0.299687ms)
  AssertionError [ERR_ASSERTION]: c12.p3.binding_actions is missing: run node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs and node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs webhook first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:32:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:37:18)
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

test at challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:40:3
✖ the five Pods (0.169124ms)
  AssertionError [ERR_ASSERTION]: c12.p3.denied is missing: run node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs and node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs webhook first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:32:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:41:20)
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

test at challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:50:3
✖ the broken webhook drill (0.144229ms)
  AssertionError [ERR_ASSERTION]: c12.p3.webhook_fail_closed is missing: run node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs and node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs webhook first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:32:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs:51:18)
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

# Steps 2 and 3: the starter policy lets :latest through
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml
validatingadmissionpolicy.admissionregistration.k8s.io/c12-pinned-images created
validatingadmissionpolicybinding.admissionregistration.k8s.io/c12-pinned-images created

$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/latest.yaml -n c12
pod/latest created (server dry run)

# Steps 4 and 5: fix policy.yaml (allow a digest, find the tag, refuse latest, Deny) and apply it
$ cp challenges/challenge-12-internals/part-3-an-admission-policy/reference/policy.yaml challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml   (the reference answer for this file)

$ git diff -- challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml
diff --git a/challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml b/challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml
index 5cd5967..c20843f 100644
--- a/challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml
+++ b/challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml
@@ -13,7 +13,7 @@ spec:
         operations: ["CREATE", "UPDATE"]
         resources: ["pods"]
   validations:
-    - expression: "object.spec.containers.all(c, c.image.contains(':'))"
+    - expression: "object.spec.containers.all(c, c.image.contains('@sha256:') || (c.image.substring(c.image.lastIndexOf('/') + 1).contains(':') && !c.image.endsWith(':latest')))"
       message: "every container image needs a version tag or a digest, and the tag may not be latest"
       reason: Forbidden
 ---
@@ -25,7 +25,7 @@ metadata:
     kc.challenge: "12"
 spec:
   policyName: c12-pinned-images
-  validationActions: [Warn]
+  validationActions: [Deny]
   matchResources:
     namespaceSelector:
       matchLabels:

$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml
validatingadmissionpolicy.admissionregistration.k8s.io/c12-pinned-images configured
validatingadmissionpolicybinding.admissionregistration.k8s.io/c12-pinned-images configured

# Steps 6 to 11: the five Pods, dry run only
$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/pinned.yaml -n c12
pod/pinned created (server dry run)

$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/latest.yaml -n c12
Error from server (Forbidden): error when creating "challenges/challenge-12-internals/part-3-an-admission-policy/pods/latest.yaml": pods "latest" is forbidden: ValidatingAdmissionPolicy 'c12-pinned-images' with binding 'c12-pinned-images' denied request: every container image needs a version tag or a digest, and the tag may not be latest
(exit 1)

$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/untagged.yaml -n c12
Error from server (Forbidden): error when creating "challenges/challenge-12-internals/part-3-an-admission-policy/pods/untagged.yaml": pods "untagged" is forbidden: ValidatingAdmissionPolicy 'c12-pinned-images' with binding 'c12-pinned-images' denied request: every container image needs a version tag or a digest, and the tag may not be latest
(exit 1)

$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/port-no-tag.yaml -n c12
Error from server (Forbidden): error when creating "challenges/challenge-12-internals/part-3-an-admission-policy/pods/port-no-tag.yaml": pods "port-no-tag" is forbidden: ValidatingAdmissionPolicy 'c12-pinned-images' with binding 'c12-pinned-images' denied request: every container image needs a version tag or a digest, and the tag may not be latest
(exit 1)

$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/digest.yaml -n c12
pod/digest created (server dry run)

$ kubectl --context kind-kc-c12 apply --dry-run=server -f challenges/challenge-12-internals/part-3-an-admission-policy/pods/latest.yaml -n default
pod/latest created (server dry run)

# Step 12: run.mjs
$ node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs
context guard: ok (kind-kc-c12)
binding: Deny   policy failurePolicy: Fail
allowed  digest.yaml
denied   latest.yaml
allowed  pinned.yaml
denied   port-no-tag.yaml
denied   untagged.yaml
latest.yaml in default: allowed
message: pods "latest" is forbidden: ValidatingAdmissionPolicy 'c12-pinned-images' with binding 'c12-pinned-images' denied request: every container image needs a version tag or a digest, and the tag may not be latest
facts written: c12.p3 (node toolkit/facts.js c12.p3)

# Steps 13 to 16: the webhook that cannot answer (fail closed)
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-3-an-admission-policy/webhook.yaml
service/c12-checker created
validatingwebhookconfiguration.admissionregistration.k8s.io/c12-broken-checker created

$ time kubectl --context kind-kc-c12 create configmap probe -n c12 --from-literal=a=1
error: failed to create configmap: Internal error occurred: failed calling webhook "checker.c12.kc.example": failed to call webhook: Post "https://c12-checker.c12.svc:443/validate?timeout=5s": dial tcp 10.96.187.100:443: connect: connection refused

real	0m0.045s
user	0m0.032s
sys	0m0.014s
(exit 1)

$ kubectl get configmaps -n c12
NAME               DATA   AGE
kapra-settings     1      98s
kube-root-ca.crt   1      2m29s

$ kubectl --context kind-kc-c12 create configmap probe -n default --from-literal=a=1
configmap/probe created

# Steps 17 and 18: failurePolicy Ignore (fail open)
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-3-an-admission-policy/webhook-ignore.yaml
validatingwebhookconfiguration.admissionregistration.k8s.io/c12-broken-checker configured

$ kubectl --context kind-kc-c12 create configmap probe -n c12 --from-literal=a=1
configmap/probe created

# Steps 19 to 21: remove the webhook and the probes
$ kubectl --context kind-kc-c12 delete -f challenges/challenge-12-internals/part-3-an-admission-policy/webhook.yaml
service "c12-checker" deleted from c12 namespace
validatingwebhookconfiguration.admissionregistration.k8s.io "c12-broken-checker" deleted

$ kubectl --context kind-kc-c12 delete configmap probe -n c12
configmap "probe" deleted from c12 namespace

$ kubectl --context kind-kc-c12 delete configmap probe -n default
configmap "probe" deleted from default namespace

# Step 22: the drill again, measured
$ node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs webhook
context guard: ok (kind-kc-c12)
Fail:    create in c12 refused after 1075 ms: error: failed to create configmap: Internal error occurred: failed calling webhook "checker.c12.kc.example": failed to call webhook: Post "https://c12-checker.c12.svc:443/validate?timeout=5s": dial tcp 10.96.116.102:443: connect: connection refused
read:    get configmaps in c12 works
other:   create in default works
Ignore:  create in c12 works after 43 ms
removed: webhook configuration c12-broken-checker is gone
facts written: c12.p3 (node toolkit/facts.js c12.p3)

# Steps 23 and 24: the facts and the test
$ node toolkit/facts.js c12.p3
c12.p3.allowed                    = "digest,pinned"
c12.p3.binding_actions            = "Deny"
c12.p3.default_ns_latest_allowed  = true
c12.p3.denial_names_policy        = true
c12.p3.denied                     = "latest,port-no-tag,untagged"
c12.p3.other_namespace_unaffected = true
c12.p3.policy_failure_policy      = "Fail"
c12.p3.reads_still_work           = true
c12.p3.webhook_fail_closed        = true
c12.p3.webhook_fail_ms            = 1075
c12.p3.webhook_fail_open          = true
c12.p3.webhook_ignore_ms          = 43
c12.p3.webhook_removed            = true

$ node --test challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs
✔ policy.yaml: the binding refuses, and selects only c12 (3.394978ms)
▶ facts from run.mjs
  ✔ the binding denies (0.221877ms)
  ✔ the five Pods (0.154021ms)
  ✔ the broken webhook drill (0.130976ms)
✔ facts from run.mjs (0.848723ms)
✔ no broken webhook is left on kc-c12 (47.046633ms)
ℹ tests 5
ℹ suites 1
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 163.97937

$ git add challenges/challenge-12-internals/part-3-an-admission-policy/policy.yaml challenges/challenge-12-internals/part-3-an-admission-policy/results.md facts.json && git commit -m "Challenge 12 part 3: a policy and a webhook that cannot answer"
[main 3b1fabf] Challenge 12 part 3: a policy and a webhook that cannot answer
 3 files changed, 44 insertions(+), 4 deletions(-)
```
