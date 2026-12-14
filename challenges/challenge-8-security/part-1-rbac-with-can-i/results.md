# Challenge 8, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276007714 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: one fix to `run.mjs`, tried first on a copy. Kubernetes 1.37 ships two ClusterRoleBindings for the group `system:serviceaccounts` (`system:cluster-trust-bundle-discovery` and `system:service-account-issuer-discovery`), and `run.mjs` counted them as wide bindings to kapra, so `c8.p1.wide_bindings_to_kapra` was 2 and the test failed (14 of 15). A copy that skipped bindings named `system:*` gave 0 and the test passed (15 of 15). This fix is now in the course (2026-12-14): `run.mjs` skips bindings named `system:*`, and the README and chapter 9.6 say so. The record below was made before the fix. See challenge-bugs-batch1.md, bug 1. Everything else ran as the README says; the reference files were laid over at steps 11, 15 and 16.

Key numbers: the inherited binding let `kapra:default` list Secrets in every Namespace (`yes`) and read `kapra-data` (`yes`); after deleting it both are `no`; the deployer can patch Deployments in `kapra` (`yes`) but not in `default`, cannot read Secrets, cannot create Pods; the api ServiceAccount has `automountServiceAccountToken: false`; 3 of 3 guesses right. The record below holds the unpatched run (test 14 of 15) and the diagnostic (15 of 15).

```text
==================================================================
Part 1: RBAC with can-i
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs
▶ files
  ✖ inherited.yaml is gone (3.699993ms)
  ✖ serviceaccounts.yaml: daftar-api has no token, kapra-deployer exists (1.93534ms)
  ✖ deployer-rbac.yaml: a Role in kapra with least privilege (0.913405ms)
  ✔ deployer-rbac.yaml: RoleBinding deployer gives Role deployer to kapra:kapra-deployer (0.566532ms)
  ✖ prediction.json has three guesses (0.413814ms)
✖ files (10.005839ms)
▶ facts
  ✖ c8.p1.default_list_secrets_all_ns is false (1.201405ms)
  ✖ c8.p1.default_get_secrets_kapra_data is false (0.186059ms)
  ✖ c8.p1.api_get_secrets_kapra is false (0.12411ms)
  ✖ c8.p1.api_automount_token is false (0.160598ms)
  ✖ c8.p1.deployer_patch_deployments_kapra is true (0.218751ms)
  ✖ c8.p1.deployer_patch_deployments_default is false (0.159321ms)
  ✖ c8.p1.deployer_get_secrets_kapra is false (0.088265ms)
  ✖ c8.p1.deployer_create_pods_kapra is false (0.060013ms)
  ✖ c8.p1.wide_bindings_to_kapra is 0 (0.054865ms)
  ✖ c8.p1.predictions_right is recorded (0.130775ms)
✖ facts (2.823221ms)
ℹ tests 15
ℹ suites 2
ℹ pass 1
ℹ fail 14
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 81.734533

✖ failing tests:

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:25:3
✖ inherited.yaml is gone (3.699993ms)
  AssertionError [ERR_ASSERTION]: inherited.yaml is still here: it binds kapra:default to read Secrets in every Namespace. Delete it from the cluster with kubectl delete -f, then from Git with git rm
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:26:12)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:30:3
✖ serviceaccounts.yaml: daftar-api has no token, kapra-deployer exists (1.93534ms)
  AssertionError [ERR_ASSERTION]: daftar-api never calls the API server, so set automountServiceAccountToken: false on its ServiceAccount
  + actual - expected
  
  + undefined
  - false
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:34:12)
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
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:39:3
✖ deployer-rbac.yaml: a Role in kapra with least privilege (0.913405ms)
  AssertionError [ERR_ASSERTION]: deployments and replicasets are in the API group apps, not the core group "": the rule matches nothing
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:54:12)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:73:3
✖ prediction.json has three guesses (0.413814ms)
  AssertionError [ERR_ASSERTION]: write your three guesses in prediction.json and commit them before the run
  + actual - expected
  
  + 'object'
  - 'boolean'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:76:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.default_list_secrets_all_ns is false (1.201405ms)
  AssertionError [ERR_ASSERTION]: c8.p1.default_list_secrets_all_ns is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.default_get_secrets_kapra_data is false (0.186059ms)
  AssertionError [ERR_ASSERTION]: c8.p1.default_get_secrets_kapra_data is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.api_get_secrets_kapra is false (0.12411ms)
  AssertionError [ERR_ASSERTION]: c8.p1.api_get_secrets_kapra is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.api_automount_token is false (0.160598ms)
  AssertionError [ERR_ASSERTION]: c8.p1.api_automount_token is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.deployer_patch_deployments_kapra is true (0.218751ms)
  AssertionError [ERR_ASSERTION]: c8.p1.deployer_patch_deployments_kapra is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.deployer_patch_deployments_default is false (0.159321ms)
  AssertionError [ERR_ASSERTION]: c8.p1.deployer_patch_deployments_default is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.deployer_get_secrets_kapra is false (0.088265ms)
  AssertionError [ERR_ASSERTION]: c8.p1.deployer_get_secrets_kapra is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.deployer_create_pods_kapra is false (0.060013ms)
  AssertionError [ERR_ASSERTION]: c8.p1.deployer_create_pods_kapra is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.wide_bindings_to_kapra is 0 (0.054865ms)
  AssertionError [ERR_ASSERTION]: c8.p1.wide_bindings_to_kapra is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:96:14)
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

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:100:3
✖ c8.p1.predictions_right is recorded (0.130775ms)
  AssertionError [ERR_ASSERTION]: c8.p1.predictions_right is missing: run node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:102:12)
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

# Steps 2 to 5: the inherited shortcut
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml
clusterrole.rbac.authorization.k8s.io/kapra-read-all created
clusterrolebinding.rbac.authorization.k8s.io/kapra-default-read-all created

$ kubectl auth can-i list secrets --all-namespaces --as=system:serviceaccount:kapra:default
yes

$ kubectl auth can-i get secrets -n kapra-data --as=system:serviceaccount:kapra:default
yes

$ kubectl get clusterrolebinding kapra-default-read-all -o wide
NAME                     ROLE                         AGE   USERS   GROUPS   SERVICEACCOUNTS
kapra-default-read-all   ClusterRole/kapra-read-all   0s                     kapra/default

# Steps 6 to 8: delete it from the cluster and from Git
$ kubectl --context kind-kc-c8 delete -f challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml
clusterrole.rbac.authorization.k8s.io "kapra-read-all" deleted
clusterrolebinding.rbac.authorization.k8s.io "kapra-default-read-all" deleted

$ git rm challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml
rm 'challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml'

$ git commit -m "Challenge 8 part 1: remove the inherited binding"
[main 9ffa871] Challenge 8 part 1: remove the inherited binding
 1 file changed, 26 deletions(-)
 delete mode 100644 challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml

$ kubectl auth can-i list secrets --all-namespaces --as=system:serviceaccount:kapra:default
no
(exit 1)

# Steps 9 to 12: ServiceAccounts, the api's token mount switched off (the reference fix)
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml
serviceaccount/daftar-api created
serviceaccount/kapra-deployer created

$ kubectl get serviceaccount daftar-api -n kapra -o jsonpath='{.automountServiceAccountToken}'


$ cp challenges/challenge-8-security/part-1-rbac-with-can-i/reference/serviceaccounts.yaml challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml
diff --git a/challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml b/challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml
index 57566f0..987d2d9 100644
--- a/challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml
+++ b/challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml
@@ -8,6 +8,7 @@ metadata:
   namespace: kapra
   labels:
     kc.challenge: "8"
+automountServiceAccountToken: false
 ---
 apiVersion: v1
 kind: ServiceAccount

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml
serviceaccount/daftar-api configured
serviceaccount/kapra-deployer unchanged

$ kubectl get serviceaccount daftar-api -n kapra -o jsonpath='{.automountServiceAccountToken}'
false

# Steps 13 and 14: the pipeline's Role matches the wrong API group
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml
role.rbac.authorization.k8s.io/deployer created
rolebinding.rbac.authorization.k8s.io/deployer created

$ kubectl auth can-i patch deployments.apps -n kapra --as=system:serviceaccount:kapra:kapra-deployer
no
(exit 1)

# Steps 15 to 18: fix the rules (reference), the three guesses (reference), commit the guesses, no apply yet
$ cp challenges/challenge-8-security/part-1-rbac-with-can-i/reference/deployer-rbac.yaml challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml   (the reference fix of this file)

$ cp challenges/challenge-8-security/part-1-rbac-with-can-i/reference/prediction.json challenges/challenge-8-security/part-1-rbac-with-can-i/prediction.json   (the reference fix of this file)

$ git diff -- challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml
diff --git a/challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml b/challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml
index 322b6e5..e421533 100644
--- a/challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml
+++ b/challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml
@@ -7,10 +7,10 @@ metadata:
   labels:
     kc.challenge: "8"
 rules:
-  - apiGroups: [""]
+  - apiGroups: ["apps"]
     resources: ["deployments"]
     verbs: ["get", "list", "watch", "update", "patch"]
-  - apiGroups: [""]
+  - apiGroups: ["apps"]
     resources: ["replicasets"]
     verbs: ["get", "list", "watch"]
   - apiGroups: [""]

$ cat challenges/challenge-8-security/part-1-rbac-with-can-i/prediction.json
{
  "deployer_patch_deployments_kapra": true,
  "deployer_patch_deployments_default": false,
  "deployer_get_secrets_kapra": false
}

$ git add challenges/challenge-8-security/part-1-rbac-with-can-i/prediction.json && git commit -m "Challenge 8 part 1: my can-i guesses"
[main 4e2b681] Challenge 8 part 1: my can-i guesses
 1 file changed, 3 insertions(+), 3 deletions(-)

# Steps 19 to 24: apply and ask the API server
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml
role.rbac.authorization.k8s.io/deployer configured
rolebinding.rbac.authorization.k8s.io/deployer unchanged

$ kubectl auth can-i patch deployments.apps -n kapra --as=system:serviceaccount:kapra:kapra-deployer
yes

$ kubectl auth can-i patch deployments.apps -n default --as=system:serviceaccount:kapra:kapra-deployer
no
(exit 1)

$ kubectl auth can-i get secrets -n kapra --as=system:serviceaccount:kapra:kapra-deployer
no
(exit 1)

$ kubectl auth can-i get secrets -n kapra --as=system:serviceaccount:kapra:daftar-api
no
(exit 1)

$ kubectl get rolebinding deployer -n kapra -o wide
NAME       ROLE            AGE   USERS   GROUPS   SERVICEACCOUNTS
deployer   Role/deployer   1s                     kapra/kapra-deployer

# Steps 25 to 27: run.mjs --record, the facts, the test
$ node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record
context kind-kc-c8: ok
can-i list secrets --all-namespaces as kapra:default: no   goal no
can-i get secrets -n kapra-data as kapra:default: no   goal no
can-i get secrets -n kapra as kapra:daftar-api: no   goal no
can-i patch deployments.apps -n kapra as kapra:kapra-deployer: yes   goal yes
can-i patch deployments.apps -n default as kapra:kapra-deployer: no   goal no
can-i get secrets -n kapra as kapra:kapra-deployer: no   goal no
can-i create pods -n kapra as kapra:kapra-deployer: no   goal no
serviceaccount kapra/daftar-api automountServiceAccountToken: false   goal false
clusterrolebindings that reach kapra: 2 (system:cluster-trust-bundle-discovery, system:service-account-issuer-discovery)   goal 0
guess deployer_patch_deployments_kapra: true   measured true   right
guess deployer_patch_deployments_default: false   measured false   right
guess deployer_get_secrets_kapra: false   measured false   right
predictions right: 3 of 3
facts written: c8.p1
results.md written

$ node toolkit/facts.js c8.p1
c8.p1.api_automount_token                = false
c8.p1.api_get_secrets_kapra              = false
c8.p1.default_get_secrets_kapra_data     = false
c8.p1.default_list_secrets_all_ns        = false
c8.p1.deployer_create_pods_kapra         = false
c8.p1.deployer_get_secrets_kapra         = false
c8.p1.deployer_patch_deployments_default = false
c8.p1.deployer_patch_deployments_kapra   = true
c8.p1.predictions_right                  = 3
c8.p1.wide_bindings_to_kapra             = 2

$ node --test challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs
▶ files
  ✔ inherited.yaml is gone (0.574817ms)
  ✔ serviceaccounts.yaml: daftar-api has no token, kapra-deployer exists (1.449767ms)
  ✔ deployer-rbac.yaml: a Role in kapra with least privilege (0.80985ms)
  ✔ deployer-rbac.yaml: RoleBinding deployer gives Role deployer to kapra:kapra-deployer (0.485247ms)
  ✔ prediction.json has three guesses (0.249362ms)
✔ files (4.544747ms)
▶ facts
  ✔ c8.p1.default_list_secrets_all_ns is false (1.193744ms)
  ✔ c8.p1.default_get_secrets_kapra_data is false (0.159663ms)
  ✔ c8.p1.api_get_secrets_kapra is false (0.131381ms)
  ✔ c8.p1.api_automount_token is false (0.146996ms)
  ✔ c8.p1.deployer_patch_deployments_kapra is true (0.183801ms)
  ✔ c8.p1.deployer_patch_deployments_default is false (0.11692ms)
  ✔ c8.p1.deployer_get_secrets_kapra is false (0.086756ms)
  ✔ c8.p1.deployer_create_pods_kapra is false (0.107704ms)
  ✖ c8.p1.wide_bindings_to_kapra is 0 (0.863373ms)
  ✔ c8.p1.predictions_right is recorded (0.140999ms)
✖ facts (3.665911ms)
ℹ tests 15
ℹ suites 2
ℹ pass 14
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 66.974973

✖ failing tests:

test at challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:94:5
✖ c8.p1.wide_bindings_to_kapra is 0 (0.863373ms)
  AssertionError [ERR_ASSERTION]: c8.p1.wide_bindings_to_kapra is 2, the goal is 0
  
  2 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs:97:14)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

--- diagnostics 
NAME                  STATUS   ROLES           AGE   VERSION   INTERNAL-IP   EXTERNAL-IP   OS-IMAGE                       KERNEL-VERSION           CONTAINER-RUNTIME
kc-c8-control-plane   Ready    control-plane   33s   v1.37.0   172.18.0.2    <none>        Debian GNU/Linux 13 (trixie)   7.0.0-1018-aws (amd64)   containerd://2.3.4
NAMESPACE            NAME                                          READY   STATUS    RESTARTS   AGE   IP           NODE                  NOMINATED NODE   READINESS GATES
kube-system          coredns-559f6c778d-stsnd                      1/1     Running   0          23s   10.244.0.2   kc-c8-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-t5wtd                      1/1     Running   0          23s   10.244.0.3   kc-c8-control-plane   <none>           <none>
kube-system          etcd-kc-c8-control-plane                      1/1     Running   0          31s   172.18.0.2   kc-c8-control-plane   <none>           <none>
kube-system          kindnet-zkfgh                                 1/1     Running   0          24s   172.18.0.2   kc-c8-control-plane   <none>           <none>
kube-system          kube-apiserver-kc-c8-control-plane            1/1     Running   0          31s   172.18.0.2   kc-c8-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c8-control-plane   1/1     Running   0          31s   172.18.0.2   kc-c8-control-plane   <none>           <none>
kube-system          kube-proxy-7clq8                              1/1     Running   0          24s   172.18.0.2   kc-c8-control-plane   <none>           <none>
kube-system          kube-scheduler-kc-c8-control-plane            1/1     Running   0          31s   172.18.0.2   kc-c8-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-hjvsl       1/1     Running   0          23s   10.244.0.4   kc-c8-control-plane   <none>           <none>
default              32s         Normal    NodeHasNoDiskPressure     node/kc-c8-control-plane                       Node kc-c8-control-plane status is now: NodeHasNoDiskPressure
default              32s         Normal    NodeHasSufficientPID      node/kc-c8-control-plane                       Node kc-c8-control-plane status is now: NodeHasSufficientPID
default              32s         Normal    Starting                  node/kc-c8-control-plane                       Starting kubelet.
kube-system          31s         Warning   Unhealthy                 pod/kube-scheduler-kc-c8-control-plane         Readiness probe failed: HTTP probe failed with statuscode: 500
kube-system          31s         Normal    LeaderElection            lease/kube-controller-manager                  kc-c8-control-plane_30b6025f-6de2-4e7a-9b52-6459d4bcc3a0 became leader
kube-system          30s         Normal    LeaderElection            lease/kube-scheduler                           kc-c8-control-plane_83e81113-3a89-41a0-ac55-6a2415d22318 became leader
default              26s         Normal    RegisteredNode            node/kc-c8-control-plane                       Node kc-c8-control-plane event: Registered Node kc-c8-control-plane in Controller
kube-system          25s         Normal    ScalingReplicaSet         deployment/coredns                             Scaled up replica set coredns-559f6c778d from 0 to 2
kube-system          25s         Normal    SuccessfulCreate          daemonset/kube-proxy                           Created pod: kube-proxy-7clq8
local-path-storage   25s         Normal    ScalingReplicaSet         deployment/local-path-provisioner              Scaled up replica set local-path-provisioner-75f7fc7dc5 from 0 to 1
kube-system          25s         Normal    Scheduled                 pod/kube-proxy-7clq8                           Successfully assigned kube-system/kube-proxy-7clq8 to kc-c8-control-plane
kube-system          25s         Normal    SuccessfulCreate          daemonset/kindnet                              Created pod: kindnet-zkfgh
kube-system          25s         Normal    Scheduled                 pod/kindnet-zkfgh                              Successfully assigned kube-system/kindnet-zkfgh to kc-c8-control-plane
kube-system          24s         Normal    Pulled                    pod/kube-proxy-7clq8                           Container image "registry.k8s.io/kube-proxy:v1.37.0" already present on machine and can be accessed by the pod
kube-system          24s         Normal    Created                   pod/kube-proxy-7clq8                           Container created
local-path-storage   24s         Normal    SuccessfulCreate          replicaset/local-path-provisioner-75f7fc7dc5   Created pod: local-path-provisioner-75f7fc7dc5-hjvsl
local-path-storage   24s         Warning   FailedScheduling          pod/local-path-provisioner-75f7fc7dc5-hjvsl    0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
kube-system          24s         Normal    SuccessfulCreate          replicaset/coredns-559f6c778d                  Created pod: coredns-559f6c778d-stsnd
kube-system          24s         Normal    SuccessfulCreate          replicaset/coredns-559f6c778d                  Created pod: coredns-559f6c778d-t5wtd
kube-system          24s         Warning   FailedScheduling          pod/coredns-559f6c778d-stsnd                   0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
kube-system          24s         Normal    Started                   pod/kube-proxy-7clq8                           Container started
kube-system          24s         Normal    Pulled                    pod/kindnet-zkfgh                              Container image "docker.io/kindest/kindnetd:v20260820-69b56db7" already present on machine and can be accessed by the pod
kube-system          24s         Warning   FailedScheduling          pod/coredns-559f6c778d-t5wtd                   0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
kube-system          23s         Normal    Created                   pod/kindnet-zkfgh                              Container created
kube-system          23s         Normal    Started                   pod/kindnet-zkfgh                              Container started
kube-system          13s         Normal    Scheduled                 pod/coredns-559f6c778d-t5wtd                   Successfully assigned kube-system/coredns-559f6c778d-t5wtd to kc-c8-control-plane
kube-system          13s         Normal    Scheduled                 pod/coredns-559f6c778d-stsnd                   Successfully assigned kube-system/coredns-559f6c778d-stsnd to kc-c8-control-plane
default              13s         Normal    NodeReady                 node/kc-c8-control-plane                       Node kc-c8-control-plane status is now: NodeReady
local-path-storage   13s         Normal    Scheduled                 pod/local-path-provisioner-75f7fc7dc5-hjvsl    Successfully assigned local-path-storage/local-path-provisioner-75f7fc7dc5-hjvsl to kc-c8-control-plane
local-path-storage   12s         Normal    Pulled                    pod/local-path-provisioner-75f7fc7dc5-hjvsl    Container image "docker.io/kindest/local-path-provisioner:v20260820-69b56db7" already present on machine and can be accessed by the pod
kube-system          12s         Normal    Pulled                    pod/coredns-559f6c778d-stsnd                   Container image "registry.k8s.io/coredns/coredns:v1.14.6" already present on machine and can be accessed by the pod
kube-system          12s         Normal    Pulled                    pod/coredns-559f6c778d-t5wtd                   Container image "registry.k8s.io/coredns/coredns:v1.14.6" already present on machine and can be accessed by the pod
local-path-storage   12s         Normal    Created                   pod/local-path-provisioner-75f7fc7dc5-hjvsl    Container created
kube-system          11s         Normal    Created                   pod/coredns-559f6c778d-t5wtd                   Container created
kube-system          11s         Warning   Unhealthy                 pod/coredns-559f6c778d-t5wtd                   Readiness probe failed: Get "http://10.244.0.3:8181/ready": dial tcp 10.244.0.3:8181: connect: connection refused
kube-system          11s         Warning   Unhealthy                 pod/coredns-559f6c778d-stsnd                   Readiness probe failed: Get "http://10.244.0.2:8181/ready": dial tcp 10.244.0.2:8181: connect: connection refused
kube-system          11s         Normal    Started                   pod/coredns-559f6c778d-stsnd                   Container started
local-path-storage   11s         Normal    Started                   pod/local-path-provisioner-75f7fc7dc5-hjvsl    Container started
kube-system          11s         Normal    Started                   pod/coredns-559f6c778d-t5wtd                   Container started
kube-system          11s         Normal    Created                   pod/coredns-559f6c778d-stsnd                   Container created
facts.json:
{
  "c8.p1.api_automount_token": false,
  "c8.p1.api_get_secrets_kapra": false,
  "c8.p1.default_get_secrets_kapra_data": false,
  "c8.p1.default_list_secrets_all_ns": false,
  "c8.p1.deployer_create_pods_kapra": false,
  "c8.p1.deployer_get_secrets_kapra": false,
  "c8.p1.deployer_patch_deployments_default": false,
  "c8.p1.deployer_patch_deployments_kapra": true,
  "c8.p1.predictions_right": 3,
  "c8.p1.wide_bindings_to_kapra": 2
}
--- end of diagnostics

# DIAGNOSTIC: part 1 run.mjs with the built-in system: bindings left out of the wide-binding count
$ kubectl get clusterrolebindings -o custom-columns=NAME:.metadata.name,SUBJECTS:.subjects[*].name | grep serviceaccounts
system:cluster-trust-bundle-discovery                                   system:serviceaccounts
system:service-account-issuer-discovery                                 system:serviceaccounts

$ diff challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs challenges/challenge-8-security/part-1-rbac-with-can-i/run.verify.mjs
73c73
< const wide = crbs.filter((b) => (b.subjects ?? []).some((s) =>
---
> const wide = crbs.filter((b) => !b.metadata.name.startsWith("system:") && (b.subjects ?? []).some((s) =>
(exit 1)

$ node challenges/challenge-8-security/part-1-rbac-with-can-i/run.verify.mjs
context kind-kc-c8: ok
can-i list secrets --all-namespaces as kapra:default: no   goal no
can-i get secrets -n kapra-data as kapra:default: no   goal no
can-i get secrets -n kapra as kapra:daftar-api: no   goal no
can-i patch deployments.apps -n kapra as kapra:kapra-deployer: yes   goal yes
can-i patch deployments.apps -n default as kapra:kapra-deployer: no   goal no
can-i get secrets -n kapra as kapra:kapra-deployer: no   goal no
can-i create pods -n kapra as kapra:kapra-deployer: no   goal no
serviceaccount kapra/daftar-api automountServiceAccountToken: false   goal false
clusterrolebindings that reach kapra: 0   goal 0
guess deployer_patch_deployments_kapra: true   measured true   right
guess deployer_patch_deployments_default: false   measured false   right
guess deployer_get_secrets_kapra: false   measured false   right
predictions right: 3 of 3
facts written: c8.p1

$ node toolkit/facts.js c8.p1
c8.p1.api_automount_token                = false
c8.p1.api_get_secrets_kapra              = false
c8.p1.default_get_secrets_kapra_data     = false
c8.p1.default_list_secrets_all_ns        = false
c8.p1.deployer_create_pods_kapra         = false
c8.p1.deployer_get_secrets_kapra         = false
c8.p1.deployer_patch_deployments_default = false
c8.p1.deployer_patch_deployments_kapra   = true
c8.p1.predictions_right                  = 3
c8.p1.wide_bindings_to_kapra             = 0

$ node --test challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs
▶ files
  ✔ inherited.yaml is gone (0.601255ms)
  ✔ serviceaccounts.yaml: daftar-api has no token, kapra-deployer exists (1.421418ms)
  ✔ deployer-rbac.yaml: a Role in kapra with least privilege (0.800844ms)
  ✔ deployer-rbac.yaml: RoleBinding deployer gives Role deployer to kapra:kapra-deployer (0.593689ms)
  ✔ prediction.json has three guesses (0.228798ms)
✔ files (4.587553ms)
▶ facts
  ✔ c8.p1.default_list_secrets_all_ns is false (1.45932ms)
  ✔ c8.p1.default_get_secrets_kapra_data is false (0.263171ms)
  ✔ c8.p1.api_get_secrets_kapra is false (0.431663ms)
  ✔ c8.p1.api_automount_token is false (0.11562ms)
  ✔ c8.p1.deployer_patch_deployments_kapra is true (0.189962ms)
  ✔ c8.p1.deployer_patch_deployments_default is false (0.120634ms)
  ✔ c8.p1.deployer_get_secrets_kapra is false (0.092808ms)
  ✔ c8.p1.deployer_create_pods_kapra is false (0.118777ms)
  ✔ c8.p1.wide_bindings_to_kapra is 0 (0.139173ms)
  ✔ c8.p1.predictions_right is recorded (0.174688ms)
✔ facts (3.695148ms)
ℹ tests 15
ℹ suites 2
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 63.817466

$ git add -A challenges/challenge-8-security/part-1-rbac-with-can-i && git commit -m "Challenge 8 part 1: RBAC with can-i"
[main 026f974] Challenge 8 part 1: RBAC with can-i
 6 files changed, 21 insertions(+), 63 deletions(-)
 delete mode 100644 challenges/challenge-8-security/part-1-rbac-with-can-i/reference/deployer-rbac.yaml
 delete mode 100644 challenges/challenge-8-security/part-1-rbac-with-can-i/reference/prediction.json
 delete mode 100644 challenges/challenge-8-security/part-1-rbac-with-can-i/reference/serviceaccounts.yaml
```
