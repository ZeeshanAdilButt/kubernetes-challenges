# Challenge 19, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0, kubectl v1.37.2, Helm v4.3.2, k9s v0.51.0 (version only), Node.js 24, Docker Engine 28.0.4. Run 49305548573 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop. On 2 CPUs a second daftar-api copy stays Pending, so tools/setup.mjs exits 1 after 180 s (challenge-bugs-batch4.md, item 2); the run goes on with one copy.

Fixes the run used: the guess true (reference value) committed first, then the Fluent Bit tail Path /var/log/containers/*_kapra_*.log (reference file) and a helm upgrade.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. (1) The challenge README says the lab needs 3 or more CPUs for `tools/setup.mjs` and 4 CPUs for the full path of part 3, and that on 2 CPUs a `daftar-api` copy stays Pending and the light path of part 3 is the one to take. (2) `tools/setup.mjs` waits until `daftar-api` is Available (one ready copy), so it no longer exits 1 on 2 CPUs. Part 2 itself needed no change.

Key numbers: the starter test passes 4 of 10, the final run **10 of 10**. The agent started and printed no records with the starter Path, then printed records with a kubernetes block after the fix; the marker was seen by the agent, the deleted Pod's folder on the node went away, kubectl logs of the deleted Pod answered NotFound, and the marker was still in the agent's output (the guess true was right).

```text
Part 2: logs on the node, and an agent that keeps them
==================================================================

# Step 1 to 3: the guess (the reference value) committed first
$ cp challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/reference/prediction.json challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/prediction.json
{ "marker_survives_in_agent": true }

$ git add challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/prediction.json && git commit -m "Challenge 19 part 2: my guess"
[main cb9301a] Challenge 19 part 2: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# The test fails on the starter
$ node --test challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs
✔ files: prediction.json holds true or false (1.0345ms)
✖ files: fluent-bit-values.yaml tails the kapra links under /var/log/containers (4.114933ms)
✔ files: fluent-bit-values.yaml keeps requests and limits, the Kubernetes filter and the stdout output (0.768602ms)
✔ files: the Path checker reads Fluent Bit's tail input as the agent does (0.814079ms)
✔ git: prediction.json was committed before the run (11.281891ms)
✖ cluster: the deployed fluent-bit release tails the kapra links under /var/log/containers (98.648936ms)
✖ cluster: the DaemonSet fluent-bit has one ready Pod per node (110.429812ms)
✖ facts: the agent saw the marker, before and after the delete (0.787483ms)
✖ facts: kubectl logs failed after the delete, the node file was gone (0.37282ms)
✖ facts: the c19.p2 facts exist (0.418279ms)
ℹ tests 10
ℹ suites 0
ℹ pass 4
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 335.177116

✖ failing tests:

test at challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:51:1
✖ files: fluent-bit-values.yaml tails the kapra links under /var/log/containers (4.114933ms)
  AssertionError [ERR_ASSERTION]: fluent-bit-values.yaml: the tail input reads /var/log/pods/*.log, but the files are at /var/log/pods/<ns>_<pod>_<uid>/<container>/<n>.log, two folders deeper, so a glob like /var/log/pods/*.log matches nothing: tail the links in /var/log/containers instead
  + actual - expected

  + [
  +   'the tail input reads /var/log/pods/*.log, but the files are at /var/log/pods/<ns>_<pod>_<uid>/<container>/<n>.log, two folders deeper, so a glob like /var/log/pods/*.log matches nothing: tail the links in /var/log/containers instead'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:53:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'the tail input reads /var/log/pods/*.log, but the files are at /var/log/pods/<ns>_<pod>_<uid>/<container>/<n>.log, two folders deeper, so a glob like /var/log/pods/*.log matches nothing: tail the links in /var/log/containers instead' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:91:1
✖ cluster: the deployed fluent-bit release tails the kapra links under /var/log/containers (98.648936ms)
  AssertionError [ERR_ASSERTION]: helm get values fluent-bit -n logging failed: install the chart first (Error: release: not found)

  1 !== 0

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:94:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:99:1
✖ cluster: the DaemonSet fluent-bit has one ready Pod per node (110.429812ms)
  AssertionError [ERR_ASSERTION]: no DaemonSet fluent-bit in logging: run the helm install of chapter 19.6, part 2

  1 !== 0

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:103:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:113:1
✖ facts: the agent saw the marker, before and after the delete (0.787483ms)
  AssertionError [ERR_ASSERTION]: c19.p2.agent_saw_marker is missing: run node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:38:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:115:16)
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

test at challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:119:1
✖ facts: kubectl logs failed after the delete, the node file was gone (0.37282ms)
  AssertionError [ERR_ASSERTION]: c19.p2.kubectl_logs_after_delete_ok is missing: run node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:38:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:121:16)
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

test at challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:125:1
✖ facts: the c19.p2 facts exist (0.418279ms)
  AssertionError [ERR_ASSERTION]: c19.p2.pod_log_dirs_kapra is missing: run node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:38:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs:127:242)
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

# Steps 4 to 6: the files on the node
$ docker exec kc-c19-control-plane ls /var/log/pods
headlamp_headlamp-5996ccb757-ljlqg_2540cb5b-cb9d-4857-97f2-07c3d72e2464
kapra_daftar-api-fcd98699d-zmzkp_7c0ce4b1-2f57-48bb-b908-f6c0d860c29d
kapra_daftar-report-5b77dfdddd-gcjst_9724b3f5-6b45-4242-b552-c645331a8514
kube-system_coredns-559f6c778d-rpj4c_2cf93485-d5b1-49b1-b5e4-db44eb5e4e0b
kube-system_coredns-559f6c778d-rr4vz_101207c1-b4e5-48ad-b36f-de07ea34e440
kube-system_etcd-kc-c19-control-plane_6b61a813a07563affad914019887af2e
kube-system_kindnet-p8p4x_2134bb9f-4170-4e67-a9cd-7f886fd0fa46
kube-system_kube-apiserver-kc-c19-control-plane_1a54e48eabc28a3bb5231d3dd39d6e4f
kube-system_kube-controller-manager-kc-c19-control-plane_841fc31d7bf24bee3368e99ec74edf7f
kube-system_kube-proxy-dl4zd_cdbe8598-1616-46f8-80d4-44b65c385188
kube-system_kube-scheduler-kc-c19-control-plane_12d1dd1251f14d203c5e3135966216a2
kube-system_metrics-server-76558b4bb9-rltrn_e11e04ea-dce3-4e30-90e8-50b85504f5a4
local-path-storage_local-path-provisioner-75f7fc7dc5-pf8gs_1dacf9d9-4080-40d1-9a91-0ced5a1a2783

$ docker exec kc-c19-control-plane sh -c 'ls -l /var/log/containers | grep kapra'
lrwxrwxrwx 1 root root 100 Dec 14 14:12 daftar-api-fcd98699d-zmzkp_kapra_daftar-api-e2182c0ca60dbc6844484523dd087b28a159145face94def8d2fc45dd194e719.log -> /var/log/pods/kapra_daftar-api-fcd98699d-zmzkp_7c0ce4b1-2f57-48bb-b908-f6c0d860c29d/daftar-api/0.log
lrwxrwxrwx 1 root root 107 Dec 14 14:15 daftar-report-5b77dfdddd-gcjst_kapra_daftar-report-a10d20087dcdfbb6a7de2bac3e071a1586fc87be6fb65f05f3f7389a4d06fc76.log -> /var/log/pods/kapra_daftar-report-5b77dfdddd-gcjst_9724b3f5-6b45-4242-b552-c645331a8514/daftar-report/6.log

$ docker exec kc-c19-control-plane sh -c 'ls /var/log/pods/kapra_daftar-report-*/daftar-report'
6.log

# Steps 7 to 11: Fluent Bit chart 0.58.3 with the starter values (reads nothing)
$ helm repo add fluent https://fluent.github.io/helm-charts
"fluent" has been added to your repositories

$ helm repo update
Hang tight while we grab the latest from your chart repositories...
...Successfully got an update from the "headlamp" chart repository
...Successfully got an update from the "fluent" chart repository
Update Complete. ⎈Happy Helming!⎈

$ helm --kube-context kind-kc-c19 install fluent-bit fluent/fluent-bit --version 0.58.3 -n logging --create-namespace -f challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml --wait
NAME: fluent-bit
LAST DEPLOYED: Mon Dec 14 14:15:38 2026
NAMESPACE: logging
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
NOTES:
Get Fluent Bit build information by running these commands:

export POD_NAME=$(kubectl get pods --namespace logging -l "app.kubernetes.io/name=fluent-bit,app.kubernetes.io/instance=fluent-bit" -o jsonpath="{.items[0].metadata.name}")
kubectl --namespace logging port-forward $POD_NAME 2020:2020
curl http://127.0.0.1:2020

$ kubectl -n logging get daemonset fluent-bit
NAME         DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR   AGE
fluent-bit   1         1         1       1            1           <none>          6s

$ kubectl -n logging logs daemonset/fluent-bit --tail 5
[2026/12/14 14:15:43.645] [ info] [filter:kubernetes:kubernetes.0] connectivity OK
[2026/12/14 14:15:43.645] [ info] [output:stdout:stdout.0] worker #0 started
[2026/12/14 14:15:43.646] [ info] [http_server] listen iface=0.0.0.0 tcp_port=2020
[2026/12/14 14:15:43.646] [ info] [sp] stream processor started
[2026/12/14 14:15:43.646] [ info] [engine] Shutdown Grace Period=5, Shutdown Input Grace Period=2

# Step 12: the tail Path fixed (the reference file)
$ cp challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/reference/fluent-bit-values.yaml challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml
diff --git a/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml b/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml
index d5b2c43..2d04c15 100644
--- a/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml
+++ b/challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml
@@ -20,7 +20,7 @@ config:
   inputs: |
     [INPUT]
         Name tail
-        Path /var/log/pods/*.log
+        Path /var/log/containers/*_kapra_*.log
         multiline.parser docker, cri
         Tag kube.*
         Mem_Buf_Limit 5MB

# Steps 13 and 14: upgrade, then records with a kubernetes block
$ helm --kube-context kind-kc-c19 upgrade fluent-bit fluent/fluent-bit --version 0.58.3 -n logging -f challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml --wait
Release "fluent-bit" has been upgraded. Happy Helming!
NAME: fluent-bit
LAST DEPLOYED: Mon Dec 14 14:15:44 2026
NAMESPACE: logging
STATUS: deployed
REVISION: 2
DESCRIPTION: Upgrade complete
NOTES:
Get Fluent Bit build information by running these commands:

export POD_NAME=$(kubectl get pods --namespace logging -l "app.kubernetes.io/name=fluent-bit,app.kubernetes.io/instance=fluent-bit" -o jsonpath="{.items[0].metadata.name}")
kubectl --namespace logging port-forward $POD_NAME 2020:2020
curl http://127.0.0.1:2020

$ kubectl -n logging logs daemonset/fluent-bit --tail 5
[2026/12/14 14:15:50.425] [ info] [http_server] listen iface=0.0.0.0 tcp_port=2020
[2026/12/14 14:15:50.425] [ info] [sp] stream processor started
[2026/12/14 14:15:50.425] [ info] [engine] Shutdown Grace Period=5, Shutdown Input Grace Period=2
[2026/12/14 14:15:50.425] [ info] [input:tail:tail.0] inotify_fs_add(): inode=4739742 watch_fd=1 name=/var/log/containers/daftar-api-fcd98699d-zmzkp_kapra_daftar-api-e2182c0ca60dbc6844484523dd087b28a159145face94def8d2fc45dd194e719.log
[2026/12/14 14:15:50.425] [ info] [input:tail:tail.0] inotify_fs_add(): inode=4738107 watch_fd=2 name=/var/log/containers/daftar-report-5b77dfdddd-gcjst_kapra_daftar-report-a10d20087dcdfbb6a7de2bac3e071a1586fc87be6fb65f05f3f7389a4d06fc76.log

# Steps 15 to 17: run.mjs, the facts, the test
$ node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs
context guard: ok (kind-kc-c19)
your guess: the marker survives in the agent: true
pod log folders for kapra in /var/log/pods: 2
daftar-report: restarts 6, log files 6.log
link in /var/log/containers for daftar-api-fcd98699d-zmzkp: points into /var/log/pods
agent pods: 1 (nodes: 1)
marker c19-af0f7e47 sent to daftar-api-fcd98699d-zmzkp
marker seen by the agent: yes
deleted daftar-api-fcd98699d-zmzkp
pod folder on the node: gone
kubectl logs of the deleted pod: NotFound
marker in the agent output after the delete: yes
your guess was right
facts written: c19.p2
results.md written

$ node toolkit/facts.js c19.p2
c19.p2.agent_pods                   = 1
c19.p2.agent_saw_marker             = true
c19.p2.kubectl_logs_after_delete_ok = false
c19.p2.marker_in_agent_after_delete = true
c19.p2.pod_folder_gone_after_delete = true
c19.p2.pod_log_dirs_kapra           = 2
c19.p2.prediction_marker_survives   = true
c19.p2.report_log_files             = ["6.log"]
c19.p2.report_restarts              = 6

$ node --test challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs
✔ files: prediction.json holds true or false (1.03595ms)
✔ files: fluent-bit-values.yaml tails the kapra links under /var/log/containers (2.971995ms)
✔ files: fluent-bit-values.yaml keeps requests and limits, the Kubernetes filter and the stdout output (2.083314ms)
✔ files: the Path checker reads Fluent Bit's tail input as the agent does (0.732322ms)
✔ git: prediction.json was committed before the run (9.846035ms)
✔ cluster: the deployed fluent-bit release tails the kapra links under /var/log/containers (99.077214ms)
✔ cluster: the DaemonSet fluent-bit has one ready Pod per node (104.352293ms)
✔ facts: the agent saw the marker, before and after the delete (0.232498ms)
✔ facts: kubectl logs failed after the delete, the node file was gone (0.299099ms)
✔ facts: the c19.p2 facts exist (0.473668ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 325.556598

$ git add challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/results.md facts.json && git commit -m "Challenge 19 part 2: an agent that reads the right files"
[main c9f69b9] Challenge 19 part 2: an agent that reads the right files
 3 files changed, 32 insertions(+), 3 deletions(-)

# The README's last step runs the tests of parts 1 and 2 again (they read the live cluster). They run here, before part 3, because the part 3 diagnostic below changes daftar-report
$ node --test challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs
✔ files: answers.json holds four non-empty answers (1.576089ms)
✔ files: each answer in answers.json looks like a Pod name or an event reason (0.418784ms)
✔ files: headlamp-values.yaml binds Headlamp to view, not cluster-admin (1.499128ms)
✔ files: headlamp-values.yaml keeps requests and limits (0.450548ms)
✔ files: viewer.yaml is a ServiceAccount viewer bound to the ClusterRole view (1.881103ms)
✔ files: the answer checker accepts the right answers and refuses BackOff (0.36886ms)
✔ cluster: every answer in answers.json matches kind-kc-c19 (155.603013ms)
✔ cluster: the Headlamp release exists and its ClusterRoleBinding points to view (121.037079ms)
✔ cluster: viewer can list Pods in kapra but not delete them (106.34557ms)
✔ facts: the c19.p1 facts exist and every answer was correct (0.754256ms)
✔ facts: Headlamp bound to view, viewer reads Pods but not Secrets (0.304033ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 503.822127

$ node --test challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs
✔ files: prediction.json holds true or false (1.030062ms)
✔ files: fluent-bit-values.yaml tails the kapra links under /var/log/containers (2.978162ms)
✔ files: fluent-bit-values.yaml keeps requests and limits, the Kubernetes filter and the stdout output (1.757493ms)
✔ files: the Path checker reads Fluent Bit's tail input as the agent does (0.70109ms)
✔ git: prediction.json was committed before the run (11.669775ms)
✔ cluster: the deployed fluent-bit release tails the kapra links under /var/log/containers (93.769806ms)
✔ cluster: the DaemonSet fluent-bit has one ready Pod per node (112.705701ms)
✔ facts: the agent saw the marker, before and after the delete (0.236675ms)
✔ facts: kubectl logs failed after the delete, the node file was gone (0.309202ms)
✔ facts: the c19.p2 facts exist (3.631577ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 332.675869


==================================================================
```
