# Challenge 17, part 4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49294668566 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core (an earlier run, 49280060175, had the same results for parts 1 and 2). Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none to the challenge. The script waited until the control plane had been steady for 60 s after the API server restart, and then for the garbage collector's ReplicaSet delete to reach the log: in the first run (49280060175) the controller manager was still restarting, the delete came later than `run.mjs` looked, and `c17.p4.rs_delete_user` was missing (challenge-bugs-batch3.md, note 3). The policy, the guess and `findings.md` are the reference files.

Update 2026-12-14: No challenge file changed. The wait for the controller manager was a CI matter. The README now tells the learner to wait a minute after the API server restart.

Key numbers: before the fix the log held no delete of a Deployment; after it, one line: amina deleted `daftar-api` in c17 with code **200**; the ReplicaSet was deleted by `system:serviceaccount:kube-system:generic-garbage-collector`; Amina's refused read of the Secret is logged at `Metadata` with code **403** and no body; the policy gives Secrets `Metadata` and Deployment deletes `RequestResponse`. The test passes (12 of 12).

```text
Part 4: who deleted it
============================================================


# Steps 2 to 5: the test fails, the guess (the reference value) is committed before the delete
$ node --test challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs
✔ files: the policy keeps omitStages: [RequestReceived] (4.145473ms)
✖ files: the policy records reads of Secrets at Metadata, never with bodies (1.370401ms)
✖ files: the policy records deletes of Deployments (0.601168ms)
✖ files: prediction.json holds your guess (0.724248ms)
✖ files: every line of findings.md is filled in (0.323943ms)
✔ git: your guess was committed before the run (18.781545ms)
✔ logic: first match, as the API server applies it (0.558941ms)
✔ logic: the log search finds the delete, the garbage collector and the refused read (0.893764ms)
✖ facts: the starter policy hid the first delete (0.538192ms)
✖ facts: the log names amina for the delete of daftar-api, with 200 (0.337719ms)
✖ facts: the garbage collector deleted the ReplicaSet (0.232373ms)
✖ facts: Amina's refused read is logged at Metadata, with no body (0.643557ms)
ℹ tests 12
ℹ suites 0
ℹ pass 4
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 144.897351

✖ failing tests:

test at challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:49:1
✖ files: the policy records reads of Secrets at Metadata, never with bodies (1.370401ms)
  AssertionError [ERR_ASSERTION]: your policy would copy Secret values into the log: put Secrets at Metadata, before any rule with bodies
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:52:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'RequestResponse',
    expected: 'RequestResponse',
    operator: 'notStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:56:1
✖ files: the policy records deletes of Deployments (0.601168ms)
  AssertionError [ERR_ASSERTION]: your policy still hides deletes of Deployments: the first rule that matches them sets level None
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:58:10)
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

test at challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:61:1
✖ files: prediction.json holds your guess (0.724248ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json: will the starter policy record Amina's delete, true or false? Then commit it before the delete
  + actual - expected
  
  + 'object'
  - 'boolean'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:65:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'object',
    expected: 'boolean',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:68:1
✖ files: every line of findings.md is filled in (0.323943ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:72:10)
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

test at challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:134:1
✖ facts: the starter policy hid the first delete (0.538192ms)
  AssertionError [ERR_ASSERTION]: c17.p4.found_before_fix is missing: run node challenges/challenge-17-control-plane/part-4-who-deleted-it/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:29:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:135:16)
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

test at challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs:138:1
[... 57 more lines of this output left out of this file; the full log is in the artifact ...]
$ cp challenges/challenge-17-control-plane/part-4-who-deleted-it/reference/prediction.json challenges/challenge-17-control-plane/part-4-who-deleted-it/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-17-control-plane/part-4-who-deleted-it/prediction.json
{ "first_delete_logged_guess": false }

$ git add challenges/challenge-17-control-plane/part-4-who-deleted-it/prediction.json && git commit -m "Challenge 17 part 4: my guess"
[main 2de0e58] Challenge 17 part 4: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Steps 6 and 7: Amina deletes the Deployment; the starter policy hides it, so the log has nothing
$ kubectl --context amina@kc-c17 delete deployment daftar-api
deployment.apps "daftar-api" deleted from c17 namespace

$ docker exec kc-c17-control-plane jq -r --arg r deployments --arg v delete 'select(.objectRef.resource==$r and .verb==$v) | [.stageTimestamp, .user.username, .objectRef.namespace, .objectRef.name, .responseStatus.code] | @tsv' /var/log/kubernetes/kube-apiserver-audit.log

# Steps 8 and 9: the policy fixed (the reference file), seen from the node
$ cp challenges/challenge-17-control-plane/part-4-who-deleted-it/reference/audit-policy.yaml challenges/challenge-17-control-plane/audit/audit-policy.yaml   (the reference fix)

$ git diff -- challenges/challenge-17-control-plane/audit/audit-policy.yaml
diff --git a/challenges/challenge-17-control-plane/audit/audit-policy.yaml b/challenges/challenge-17-control-plane/audit/audit-policy.yaml
index 6621fcc..83f199e 100644
--- a/challenges/challenge-17-control-plane/audit/audit-policy.yaml
+++ b/challenges/challenge-17-control-plane/audit/audit-policy.yaml
@@ -3,17 +3,16 @@ kind: Policy
 omitStages:
   - RequestReceived
 rules:
-  # Added last year: the log was too noisy
   - level: None
+    users: ["system:kube-proxy"]
+    verbs: ["watch"]
+  - level: Metadata
     resources:
-      - group: apps
-        resources: ["deployments", "replicasets"]
-  # Keep everything about Secrets
+      - group: ""
+        resources: ["secrets", "configmaps"]
   - level: RequestResponse
+    verbs: ["create", "update", "patch", "delete"]
     resources:
-      - group: ""
-        resources: ["secrets"]
-  - level: None
-    users: ["system:kube-proxy"]
-    verbs: ["watch"]
+      - group: apps
+        resources: ["deployments"]
   - level: Metadata

$ docker exec kc-c17-control-plane cat /etc/kubernetes/policies/audit-policy.yaml
apiVersion: audit.k8s.io/v1
kind: Policy
omitStages:
  - RequestReceived
rules:
  - level: None
    users: ["system:kube-proxy"]
    verbs: ["watch"]
  - level: Metadata
    resources:
      - group: ""
        resources: ["secrets", "configmaps"]
  - level: RequestResponse
    verbs: ["create", "update", "patch", "delete"]
    resources:
      - group: apps
        resources: ["deployments"]
  - level: Metadata

# Steps 10 and 11: restart the API server with the new rules
$ docker exec kc-c17-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/kube-apiserver.yaml /etc/kubernetes/manifests-off/ && sleep 20 && mv /etc/kubernetes/manifests-off/kube-apiserver.yaml /etc/kubernetes/manifests/"

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE     VERSION
kc-c17-control-plane   Ready    control-plane   8m41s   v1.37.0

# Not in the README: a person takes minutes here. The controller manager lost its lease while the API server was down and restarts with a delay,
# and the garbage collector is part of it. Wait until the control plane has been steady for 60 s before the second delete.
$ kubectl get pods -n kube-system
NAME                                           READY   STATUS    RESTARTS        AGE
coredns-559f6c778d-vgkfz                       1/1     Running   0               9m31s
coredns-559f6c778d-zg59j                       1/1     Running   0               9m31s
etcd-kc-c17-control-plane                      1/1     Running   1 (2m32s ago)   9m39s
kindnet-d8t2z                                  1/1     Running   0               9m31s
kube-apiserver-kc-c17-control-plane            1/1     Running   1 (65s ago)     9m40s
kube-controller-manager-kc-c17-control-plane   1/1     Running   3 (85s ago)     9m39s
kube-proxy-xkdx6                               1/1     Running   0               9m31s
kube-scheduler-kc-c17-control-plane            1/1     Running   3 (84s ago)     9m39s

# Steps 12 to 17: Kapra back, deleted again, and now the log knows who
$ kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/kapra.yaml
deployment.apps/daftar-api created
configmap/kapra-settings unchanged
secret/db-password configured

$ kubectl --context amina@kc-c17 delete deployment daftar-api
deployment.apps "daftar-api" deleted from c17 namespace

$ docker exec kc-c17-control-plane jq -r --arg r deployments --arg v delete 'select(.objectRef.resource==$r and .verb==$v) | [.stageTimestamp, .user.username, .objectRef.namespace, .objectRef.name, .responseStatus.code] | @tsv' /var/log/kubernetes/kube-apiserver-audit.log
2026-12-14T13:24:50.226795Z	amina	c17	daftar-api	200

$ docker exec kc-c17-control-plane jq -r --arg r replicasets --arg v delete 'select(.objectRef.resource==$r and .verb==$v) | [.stageTimestamp, .user.username, .objectRef.namespace, .objectRef.name, .responseStatus.code] | @tsv' /var/log/kubernetes/kube-apiserver-audit.log
2026-12-14T13:24:50.242175Z	system:serviceaccount:kube-system:generic-garbage-collector	c17	daftar-api-7b86c54dbb	200

$ kubectl --context amina@kc-c17 get secret db-password
Error from server (Forbidden): secrets "db-password" is forbidden: User "amina" cannot get resource "secrets" in API group "" in the namespace "c17"
(exit 1)

$ docker exec kc-c17-control-plane jq -r --arg r secrets --arg u amina 'select(.objectRef.resource==$r and .user.username==$u) | [.stageTimestamp, .level, .verb, .objectRef.name, .responseStatus.code] | @tsv' /var/log/kubernetes/kube-apiserver-audit.log
2026-12-14T13:23:03.501080Z	RequestResponse	list		403
2026-12-14T13:24:55.662372Z	Metadata	get	db-password	403

# Step 18: findings.md (the reference answers)
$ cp challenges/challenge-17-control-plane/part-4-who-deleted-it/reference/findings.md challenges/challenge-17-control-plane/part-4-who-deleted-it/findings.md   (the reference fix of this file)

# Steps 19 to 23: run.mjs --record, the facts, the test, commit
$ node challenges/challenge-17-control-plane/part-4-who-deleted-it/run.mjs --record
context guard: ok (kind-kc-c17)
API server started: 2026-12-14T13:23:44.034Z (5253 audit events read)
before fix:     no delete of deployments found
after fix:      2026-12-14T13:24:50.226795Z  amina  c17  daftar-api  200
ReplicaSet:     deleted by system:serviceaccount:kube-system:generic-garbage-collector
Secret read:    amina, level Metadata, code 403, no body
your policy:    secrets Metadata, delete deployments RequestResponse
                kube-proxy watch None
facts written: c17.p4 (node toolkit/facts.js c17.p4)
results.md written

$ node toolkit/facts.js c17.p4
c17.p4.delete_code                    = 200
c17.p4.delete_time                    = "2026-12-14T13:24:50.226795Z"
c17.p4.delete_user                    = "amina"
c17.p4.found_before_fix               = false
c17.p4.policy_deployment_delete_level = "RequestResponse"
c17.p4.policy_proxy_watch_level       = "None"
c17.p4.policy_secrets_level           = "Metadata"
c17.p4.rs_delete_user                 = "system:serviceaccount:kube-system:generic-garbage-collector"
c17.p4.secret_body_logged             = false
c17.p4.secret_get_code                = 403
c17.p4.secret_get_level               = "Metadata"

$ node --test challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs
✔ files: the policy keeps omitStages: [RequestReceived] (4.295704ms)
✔ files: the policy records reads of Secrets at Metadata, never with bodies (0.806355ms)
✔ files: the policy records deletes of Deployments (0.527274ms)
✔ files: prediction.json holds your guess (0.309929ms)
✔ files: every line of findings.md is filled in (0.354332ms)
✔ git: your guess was committed before the run (22.461067ms)
✔ logic: first match, as the API server applies it (0.580894ms)
✔ logic: the log search finds the delete, the garbage collector and the refused read (0.848854ms)
✔ facts: the starter policy hid the first delete (0.598897ms)
✔ facts: the log names amina for the delete of daftar-api, with 200 (0.477511ms)
✔ facts: the garbage collector deleted the ReplicaSet (0.244947ms)
✔ facts: Amina's refused read is logged at Metadata, with no body (0.244276ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 128.675282

$ git add challenges/challenge-17-control-plane/audit/audit-policy.yaml challenges/challenge-17-control-plane/part-4-who-deleted-it/findings.md challenges/challenge-17-control-plane/part-4-who-deleted-it/results.md facts.json && git commit -m "Challenge 17 part 4: who deleted it"
[main 68b9b92] Challenge 17 part 4: who deleted it
 4 files changed, 38 insertions(+), 16 deletions(-)
```
