# Challenge 19, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0, kubectl v1.37.2, Helm v4.3.2, k9s v0.51.0 (version only), Node.js 24, Docker Engine 28.0.4. Run 49305548573 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop. On 2 CPUs a second daftar-api copy stays Pending, so tools/setup.mjs exits 1 after 180 s (challenge-bugs-batch4.md, item 2); the run goes on with one copy.

Fixes the run used: answers.json written from the Pod names kubectl showed (the Pending Pod picked by its daftar-batch label, because on 2 CPUs a daftar-api Pod is Pending too), clusterRoleName view in headlamp-values.yaml (reference file). k9s step 6 is an interactive screen and was skipped (only k9s version is read by run.mjs); the Headlamp port-forward was checked with one HTTP request (200), no browser.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. (1) The challenge README says the lab needs 3 or more CPUs for `tools/setup.mjs` and 4 CPUs for the full path of part 3, and that on 2 CPUs a `daftar-api` copy stays Pending and the light path of part 3 is the one to take. (2) `tools/setup.mjs` waits until `daftar-api` is Available (one ready copy), so it no longer exits 1 on 2 CPUs. (3) Step 3 of part 1 names the Pod by label (`kubectl get pods -n kapra -l app=daftar-batch`), so a Pending `daftar-api` Pod cannot be picked by mistake.

Key numbers: the starter test passes 4 of 11, the final run **11 of 11**. Answers correct 4 of 4 (Unhealthy and FailedScheduling are the reasons), Headlamp chart 0.46.0 bound to the ClusterRole view, viewer can list Pods but not delete them or read Secrets, k9s v0.51.0.

```text
Part 1: read the cluster three ways
==================================================================

# Wait (not in the README): daftar-report has restarted at least twice, so the events are there
# Step 1: the test fails on the starter
$ node --test challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs
✖ files: answers.json holds four non-empty answers (2.857005ms)
✔ files: each answer in answers.json looks like a Pod name or an event reason (0.278095ms)
✖ files: headlamp-values.yaml binds Headlamp to view, not cluster-admin (1.552127ms)
✔ files: headlamp-values.yaml keeps requests and limits (0.485299ms)
✔ files: viewer.yaml is a ServiceAccount viewer bound to the ClusterRole view (0.963222ms)
✔ files: the answer checker accepts the right answers and refuses BackOff (0.570895ms)
✖ cluster: every answer in answers.json matches kind-kc-c19 (155.882985ms)
✖ cluster: the Headlamp release exists and its ClusterRoleBinding points to view (49.358589ms)
✖ cluster: viewer can list Pods in kapra but not delete them (50.985402ms)
✖ facts: the c19.p1 facts exist and every answer was correct (0.680233ms)
✖ facts: Headlamp bound to view, viewer reads Pods but not Secrets (0.306224ms)
ℹ tests 11
ℹ suites 0
ℹ pass 4
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 375.632345

✖ failing tests:

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:44:1
✖ files: answers.json holds four non-empty answers (2.857005ms)
  AssertionError [ERR_ASSERTION]: answers.json: restarting_pod is empty: write it from evidence (kubectl get pods, kubectl events); restarting_event_reason is empty: write it from evidence (kubectl get pods, kubectl events); pending_pod is empty: write it from evidence (kubectl get pods, kubectl events); pending_event_reason is empty: write it from evidence (kubectl get pods, kubectl events)
  + actual - expected

  + [
  +   'restarting_pod is empty: write it from evidence (kubectl get pods, kubectl events)',
  +   'restarting_event_reason is empty: write it from evidence (kubectl get pods, kubectl events)',
  +   'pending_pod is empty: write it from evidence (kubectl get pods, kubectl events)',
  +   'pending_event_reason is empty: write it from evidence (kubectl get pods, kubectl events)'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:46:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'restarting_pod is empty: write it from evidence (kubectl get pods, kubectl events)', 'restarting_event_reason is empty: write it from evidence (kubectl get pods, kubectl events)', 'pending_pod is empty: write it from evidence (kubectl get pods, kubectl events)', 'pending_event_reason is empty: write it from evidence (kubectl get pods, kubectl events)' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:61:1
✖ files: headlamp-values.yaml binds Headlamp to view, not cluster-admin (1.552127ms)
  AssertionError [ERR_ASSERTION]: headlamp-values.yaml binds Headlamp's ServiceAccount to cluster-admin: anyone who reaches the UI can do anything. Set clusterRoleBinding.clusterRoleName to view
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:66:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'cluster-admin',
    expected: 'cluster-admin',
    operator: 'notStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:108:1
✖ cluster: every answer in answers.json matches kind-kc-c19 (155.882985ms)
  AssertionError [ERR_ASSERTION]: answers.json:
    restarting_pod: "" does not match: it is not the name of the daftar-report Pod that keeps restarting (kubectl get pods -n kapra --sort-by='.status.containerStatuses[0].restartCount')
    restarting_event_reason: "" does not match: write the reason of the warning that explains the restarts, not the BackOff that follows them (kubectl events -n kapra --types Warning)
    pending_pod: "" does not match: it is not the name of the Pending Pod (kubectl get pods -n kapra --field-selector=status.phase=Pending)
    pending_event_reason: "" does not match: write the reason of the warning on the Pending Pod (kubectl events -n kapra --types Warning)
  + actual - expected

  + [
  +   `restarting_pod: "" does not match: it is not the name of the daftar-report Pod that keeps restarting (kubectl get pods -n kapra --sort-by='.status.containerStatuses[0].restartCount')`,
  +   'restarting_event_reason: "" does not match: write the reason of the warning that explains the restarts, not the BackOff that follows them (kubectl events -n kapra --types Warning)',
  +   'pending_pod: "" does not match: it is not the name of the Pending Pod (kubectl get pods -n kapra --field-selector=status.phase=Pending)',
  +   'pending_event_reason: "" does not match: write the reason of the warning on the Pending Pod (kubectl events -n kapra --types Warning)'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:112:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ `restarting_pod: "" does not match: it is not the name of the daftar-report Pod that keeps restarting (kubectl get pods -n kapra --sort-by='.status.containerStatuses[0].restartCount')`, 'restarting_event_reason: "" does not match: write the reason of the warning that explains the restarts, not the BackOff that follows them (kubectl events -n kapra --types Warning)', 'pending_pod: "" does not match: it is not the name of the Pending Pod (kubectl get pods -n kapra --field-selector=status.phase=Pending)', 'pending_event_reason: "" does not match: write the reason of the warning on the Pending Pod (kubectl events -n kapra --types Warning)' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:115:1
✖ cluster: the Headlamp release exists and its ClusterRoleBinding points to view (49.358589ms)
  AssertionError [ERR_ASSERTION]: no Helm release headlamp in Namespace headlamp: run the helm install of chapter 19.6
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:119:10)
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

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:126:1
✖ cluster: viewer can list Pods in kapra but not delete them (50.985402ms)
  AssertionError [ERR_ASSERTION]: viewer cannot list Pods in kapra: apply viewer.yaml (kubectl apply -f .../viewer.yaml)

  false !== true

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:128:10)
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
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:135:1
✖ facts: the c19.p1 facts exist and every answer was correct (0.680233ms)
  AssertionError [ERR_ASSERTION]: c19.p1.k9s_version is missing: run node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:138:33)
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

test at challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:143:1
✖ facts: Headlamp bound to view, viewer reads Pods but not Secrets (0.306224ms)
  AssertionError [ERR_ASSERTION]: c19.p1.headlamp_cluster_role is missing: run node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs:145:10)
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

# Steps 2 to 5: kubectl formats and events
$ kubectl get pods -n kapra --sort-by='.status.containerStatuses[0].restartCount'
NAME                             READY   STATUS    RESTARTS      AGE
daftar-batch-6854647865-pq4bk    0/1     Pending   0             3m
daftar-api-fcd98699d-vl4h8       0/1     Pending   0             3m1s
daftar-api-fcd98699d-zmzkp       1/1     Running   0             3m1s
daftar-report-5b77dfdddd-gcjst   1/1     Running   6 (89s ago)   3m

$ kubectl get pods -n kapra --field-selector=status.phase=Pending
NAME                            READY   STATUS    RESTARTS   AGE
daftar-api-fcd98699d-vl4h8      0/1     Pending   0          3m1s
daftar-batch-6854647865-pq4bk   0/1     Pending   0          3m

$ kubectl get pods -n kapra -o custom-columns='POD:.metadata.name,PHASE:.status.phase,RESTARTS:.status.containerStatuses[0].restartCount'
POD                              PHASE     RESTARTS
daftar-api-fcd98699d-vl4h8       Pending   <none>
daftar-api-fcd98699d-zmzkp       Running   0
daftar-batch-6854647865-pq4bk    Pending   <none>
daftar-report-5b77dfdddd-gcjst   Running   6

$ kubectl events -n kapra --types Warning
LAST SEEN              TYPE      REASON             OBJECT                               MESSAGE
3m (x2 over 3m2s)      Warning   FailedScheduling   Pod/daftar-api-fcd98699d-vl4h8       0/1 nodes are available: 1 Insufficient cpu. preemption: 0/1 nodes are available: 1 No preemption victims found for incoming pod.
3m                     Warning   Unhealthy          Pod/daftar-api-fcd98699d-zmzkp       Readiness probe failed: Get "http://10.244.0.7:8080/ready": dial tcp 10.244.0.7:8080: connect: connection refused
3m (x2 over 3m1s)      Warning   FailedScheduling   Pod/daftar-batch-6854647865-pq4bk    0/1 nodes are available: 1 Insufficient cpu. preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
90s (x12 over 2m55s)   Warning   Unhealthy          Pod/daftar-report-5b77dfdddd-gcjst   Liveness probe failed: HTTP probe failed with statuscode: 404
17s (x5 over 2m20s)    Warning   BackOff            Pod/daftar-report-5b77dfdddd-gcjst   Back-off restarting failed container daftar-report in pod daftar-report-5b77dfdddd-gcjst_kapra(9724b3f5-6b45-4242-b552-c645331a8514)

# Step 5, the four answers written into answers.json (the Pod names come from the output above)
restarting Pod: daftar-report-5b77dfdddd-gcjst
pending Pod: daftar-batch-6854647865-pq4bk
$ kubectl events -n kapra --types Warning | grep -E 'Unhealthy|FailedScheduling' | head -n 4
3m (x2 over 3m2s)      Warning   FailedScheduling   Pod/daftar-api-fcd98699d-vl4h8       0/1 nodes are available: 1 Insufficient cpu. preemption: 0/1 nodes are available: 1 No preemption victims found for incoming pod.
3m                     Warning   Unhealthy          Pod/daftar-api-fcd98699d-zmzkp       Readiness probe failed: Get "http://10.244.0.7:8080/ready": dial tcp 10.244.0.7:8080: connect: connection refused
3m (x2 over 3m1s)      Warning   FailedScheduling   Pod/daftar-batch-6854647865-pq4bk    0/1 nodes are available: 1 Insufficient cpu. preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
90s (x12 over 2m55s)   Warning   Unhealthy          Pod/daftar-report-5b77dfdddd-gcjst   Liveness probe failed: HTTP probe failed with statuscode: 404

$ cat challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/answers.json
{
  "restarting_pod": "daftar-report-5b77dfdddd-gcjst",
  "restarting_event_reason": "Unhealthy",
  "pending_pod": "daftar-batch-6854647865-pq4bk",
  "pending_event_reason": "FailedScheduling"
}

# Step 6: k9s --context kind-kc-c19 --readonly -n kapra is an interactive screen: skipped (nobody at the keyboard). Its version is read below.
# Step 7: headlamp-values.yaml fixed (clusterRoleName: view), the reference file
$ cp challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/reference/headlamp-values.yaml challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml
diff --git a/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml b/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml
index b179552..34fb111 100644
--- a/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml
+++ b/challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml
@@ -4,7 +4,7 @@
 # Requests and limits keep the Pod small on a laptop.
 clusterRoleBinding:
   create: true
-  clusterRoleName: cluster-admin
+  clusterRoleName: view
 resources:
   requests:
     cpu: 50m

# Steps 8 to 10: the Headlamp chart 0.46.0
$ helm repo add headlamp https://kubernetes-sigs.github.io/headlamp/
"headlamp" has been added to your repositories

$ helm repo update
Hang tight while we grab the latest from your chart repositories...
...Successfully got an update from the "headlamp" chart repository
Update Complete. ⎈Happy Helming!⎈

$ helm --kube-context kind-kc-c19 install headlamp headlamp/headlamp --version 0.46.0 -n headlamp --create-namespace -f challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml --wait
NAME: headlamp
LAST DEPLOYED: Mon Dec 14 14:15:27 2026
NAMESPACE: headlamp
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
TEST SUITE: None
NOTES:
1. Get the application URL by running these commands:
  export POD_NAME=$(kubectl get pods --namespace headlamp -l "app.kubernetes.io/name=headlamp,app.kubernetes.io/instance=headlamp" -o jsonpath="{.items[0].metadata.name}")
  export CONTAINER_PORT=$(kubectl get pod --namespace headlamp $POD_NAME -o jsonpath="{.spec.containers[0].ports[0].containerPort}")
  echo "Visit http://127.0.0.1:8080 to use your application"
  kubectl --namespace headlamp port-forward $POD_NAME 8080:$CONTAINER_PORT
2. Get the token using
  kubectl create token headlamp --namespace headlamp

# Steps 11 and 12: the read-only viewer
$ kubectl --context kind-kc-c19 apply -f challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/viewer.yaml
Warning: resource namespaces/headlamp is missing the kubectl.kubernetes.io/last-applied-configuration annotation which is required by kubectl apply. kubectl apply should only be used on resources created declaratively by either kubectl create --save-config or kubectl apply. The missing annotation will be patched automatically.
namespace/headlamp configured
serviceaccount/viewer created
clusterrolebinding.rbac.authorization.k8s.io/headlamp-viewer created

$ kubectl auth can-i delete pods -n kapra --as=system:serviceaccount:headlamp:viewer
no
(exit 1)

# Step 13: a token for viewer (its length only: the value is never printed)
$ kubectl --context kind-kc-c19 create token viewer -n headlamp --duration 1h | wc -c
930

# Step 14: the port-forward to Headlamp, and one request to it (no browser)
$ curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:8080
HTTP 200

# Steps 15 to 17: run.mjs, the facts, the test
$ node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs
context guard: ok (kind-kc-c19)
k9s: v0.51.0
headlamp: release deployed, chart 0.46.0
headlamp's ClusterRoleBinding headlamp-admin: headlamp/headlamp -> ClusterRole view
headlamp's own ServiceAccount headlamp can delete pods in kapra: no
viewer can list pods in kapra: yes
viewer can delete pods in kapra: no
viewer can get secrets in kapra: no
daftar-report restarts: 6
restarting_pod: "daftar-report-5b77dfdddd-gcjst" matches the cluster
restarting_event_reason: "Unhealthy" matches the cluster
pending_pod: "daftar-batch-6854647865-pq4bk" matches the cluster
pending_event_reason: "FailedScheduling" matches the cluster
answers correct: 4 of 4
facts written: c19.p1
results.md written

$ node toolkit/facts.js c19.p1
c19.p1.answers_correct        = 4
c19.p1.answers_total          = 4
c19.p1.headlamp_chart_version = "0.46.0"
c19.p1.headlamp_cluster_role  = "view"
c19.p1.k9s_version            = "0.51.0"
c19.p1.report_restarts        = 6
c19.p1.viewer_can_delete_pods = false
c19.p1.viewer_can_get_secrets = false
c19.p1.viewer_can_list_pods   = true

$ node --test challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs
✔ files: answers.json holds four non-empty answers (1.605183ms)
✔ files: each answer in answers.json looks like a Pod name or an event reason (0.399563ms)
✔ files: headlamp-values.yaml binds Headlamp to view, not cluster-admin (1.528188ms)
✔ files: headlamp-values.yaml keeps requests and limits (0.440765ms)
✔ files: viewer.yaml is a ServiceAccount viewer bound to the ClusterRole view (1.901555ms)
✔ files: the answer checker accepts the right answers and refuses BackOff (0.363478ms)
✔ cluster: every answer in answers.json matches kind-kc-c19 (177.179021ms)
✔ cluster: the Headlamp release exists and its ClusterRoleBinding points to view (181.21414ms)
✔ cluster: viewer can list Pods in kapra but not delete them (108.022571ms)
✔ facts: the c19.p1 facts exist and every answer was correct (0.687899ms)
✔ facts: Headlamp bound to view, viewer reads Pods but not Secrets (0.244648ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 579.191755

$ git add challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/answers.json challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/results.md facts.json && git commit -m "Challenge 19 part 1: read the cluster three ways"
[main 89e50fb] Challenge 19 part 1: read the cluster three ways
 4 files changed, 46 insertions(+), 3 deletions(-)
 create mode 100644 facts.json


==================================================================
```
