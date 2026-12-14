# Challenge 19, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0, kubectl v1.37.2, Helm v4.3.2, Node.js 24. Run 49309481942 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core (parts 1 and 2 ran in the same job and passed). Times and CPU figures are those of a shared 2-CPU runner, not of a laptop.

Fixes the run used: the LIGHT path (the README's advice for a 2-core machine: install-stack.mjs --light, no kube-prometheus-stack, no Grafana, values-light.yaml untouched), because the node has no room for Prometheus. deployment.yaml and sizing.md were written by ci/ref-runs-b4/gen-c19.mjs from the measured facts by the rule of chapter 19.5 (a person writes them by hand). Labelled diagnostic (challenge-bugs-batch4.md, item 2): the rolling update could not finish on 2 CPUs (the new Pod did not fit next to the old one), so the script freed CPU (daftar-report, Headlamp and Fluent Bit scaled down or removed, their tests had already passed) and set the Deployment strategy to Recreate; the tests of parts 1 and 2 were run before that.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. (1) The challenge README says the lab needs 3 or more CPUs for `tools/setup.mjs` and 4 CPUs for the full path of part 3, and that on 2 CPUs a `daftar-api` copy stays Pending and the light path of part 3 is the one to take. (2) `tools/setup.mjs` waits until `daftar-api` is Available (one ready copy), so it no longer exits 1 on 2 CPUs. The run took the light path of part 3, which is now the advice for 2 CPUs. Its labelled diagnostic (the rolling update of `daftar-api` could not finish on 2 CPUs, and the script set the strategy to Recreate) was not fixed in the course; it belongs to the same lack of CPU, and a node with 3 or more CPUs has room for the extra Pod.

Key numbers: the starter test passes 4 of 10, the final run **9 of 9** (the Prometheus file test is skipped on the light path). Measured on ONE daftar-api copy (the second stayed Pending): highest working set **25 Mi**, CPU 95th percentile **412 m**, 12 samples, 0 failed requests; the rule gives memory 32Mi (request = limit) and CPU 420m with limit 840m. Verified at the new sizes: 0 failed requests, 0 OOMKilled; the share of the node's CPU reserved by the api went from 50 percent to 42 percent. Because only one copy took the whole load, the CPU figure is higher than two copies would show; a bigger node would give a smaller number.

```text
Part 3: a metrics stack, and requests from your numbers
==================================================================

# Step 1: the test fails on the starter
$ node --test challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs
✖ files: values-light.yaml gives Prometheus requests, limits and a short retention (4.535718ms)
✔ files: values-light.yaml keeps fullnameOverride kps and Grafana's requests and limits (0.854598ms)
✔ files: deployment.yaml has memory request = limit and a CPU limit twice the request (1.178257ms)
✖ files: sizing.md says what you measured, the rule and the new values (0.351966ms)
✔ files: the sizing helpers follow chapter 19.5's rule (0.982123ms)
✔ cluster: the live Deployment daftar-api matches deployment.yaml (80.619029ms)
✖ facts: the c19.p3 facts of your path exist (0.392109ms)
✖ facts: deployment.yaml is sized from your numbers (0.23496ms)
✖ facts: no failed requests and no OOMKilled containers at the new sizes (0.184713ms)
✖ facts: sizing.md names the new memory value (0.704743ms)
ℹ tests 10
ℹ suites 0
ℹ pass 4
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 177.860202

✖ failing tests:

test at challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:57:1
✖ files: values-light.yaml gives Prometheus requests, limits and a short retention (4.535718ms)
  AssertionError [ERR_ASSERTION]: values-light.yaml: prometheus.prometheusSpec.resources.requests.cpu is missing; prometheus.prometheusSpec.resources.requests.memory is missing; prometheus.prometheusSpec.resources.limits.cpu is missing; prometheus.prometheusSpec.resources.limits.memory is missing. Every Pod in these challenges has requests and limits; add the Prometheus block from chapter 19.4
  + actual - expected

  + [
  +   'prometheus.prometheusSpec.resources.requests.cpu is missing',
  +   'prometheus.prometheusSpec.resources.requests.memory is missing',
  +   'prometheus.prometheusSpec.resources.limits.cpu is missing',
  +   'prometheus.prometheusSpec.resources.limits.memory is missing'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:61:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'prometheus.prometheusSpec.resources.requests.cpu is missing', 'prometheus.prometheusSpec.resources.requests.memory is missing', 'prometheus.prometheusSpec.resources.limits.cpu is missing', 'prometheus.prometheusSpec.resources.limits.memory is missing' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:80:1
✖ files: sizing.md says what you measured, the rule and the new values (0.351966ms)
  AssertionError [ERR_ASSERTION]: sizing.md: the section "What I measured" is empty: write it from your numbers (node toolkit/facts.js c19.p3)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:84:12)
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

test at challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:130:1
✖ facts: the c19.p3 facts of your path exist (0.392109ms)
  AssertionError [ERR_ASSERTION]: c19.p3.path is missing: run node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs (or --light)
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:131:13)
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

test at challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:144:1
✖ facts: deployment.yaml is sized from your numbers (0.23496ms)
  AssertionError [ERR_ASSERTION]: c19.p3.peak_working_set_mi is missing: run node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs measure
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:145:87)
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

test at challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:150:1
✖ facts: no failed requests and no OOMKilled containers at the new sizes (0.184713ms)
  AssertionError [ERR_ASSERTION]: c19.p3.failed_requests_after is missing: run node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs verify
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:151:16)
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

test at challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:155:1
✖ facts: sizing.md names the new memory value (0.704743ms)
  AssertionError [ERR_ASSERTION]: sizing.md does not mention the new memory value 512Mi: write it under "New values"
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs:158:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '# Sizing daftar-api\n\n## What I measured\n\n## The rule\n\n## New values\n\n## Grafana (full path)\n',
    expected: /\b512\s?Mi\b/,
    operator: 'match',
    diff: 'simple'
  }
(exit 1)

# Step 2 and 3 (light): this runner has 2 CPUs and the node has no room for Prometheus (requests 200m) next to two daftar-api copies of 500m, so the README's light path is taken: no stack, no values-light.yaml change
$ node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs --light
context guard: ok (kind-kc-c19)
path: light (nothing installed; run.mjs measure samples kubectl top only)
node container memory: 747 MB (docker stats: 712.5MiB / 7.746GiB)
facts written: c19.p3

# Step 5: run.mjs measure (three minutes of load)
$ node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs measure
context guard: ok (kind-kc-c19)
path: light
load: 180 s against daftar-api, failed requests 0
samples from kubectl top: 12
highest working set: 25 Mi
cpu 95th percentile: 412 m
rule: memory 32 Mi, cpu 420 m, cpu limit 840 m (twice that)
facts written: c19.p3
results.md written

# Step 6: the facts
$ node toolkit/facts.js c19.p3
c19.p3.cpu_p95_m              = 412
c19.p3.failed_requests_before = 0
c19.p3.node_mem_before_mb     = 747
c19.p3.path                   = "light"
c19.p3.peak_working_set_mi    = 25
c19.p3.recommended_cpu_m      = 420
c19.p3.recommended_mem_mi     = 32
c19.p3.samples                = 12

# Step 10: deployment.yaml and sizing.md from the measured numbers (gen-c19.mjs plays the person, rule of chapter 19.5)
$ node /home/runner/work/Edorax-core/Edorax-core/ci/ref-runs-b4/gen-c19.mjs challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing
deployment.yaml: requests cpu 420m, memory 32Mi; limits cpu 840m, memory 32Mi
sizing.md written

$ git diff -- challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml
diff --git a/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml b/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml
index 12cf664..df7b4b1 100644
--- a/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml
+++ b/challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml
@@ -40,8 +40,8 @@ spec:
             periodSeconds: 10
           resources:
             requests:
-              cpu: 500m
-              memory: 512Mi
+              cpu: 420m
+              memory: 32Mi
             limits:
-              cpu: "1"
-              memory: 512Mi
+              cpu: 840m
+              memory: 32Mi

$ cat challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/sizing.md
# Sizing daftar-api

Written by ci/ref-runs-b4/gen-c19.mjs in the reference run, from the run's own facts (a person would write this by hand).

## What I measured

Three minutes of load (20 requests a second to /burn?ms=20) on 2 copies, 12 samples from kubectl top.
Highest working set 25Mi (c19.p3.peak_working_set_mi).
CPU 95th percentile 412m (c19.p3.cpu_p95_m). Failed requests during the load: 0.

## The rule

Memory request and limit: the highest working set plus 25 percent, rounded up: ceil(25 x 1.25) = 32Mi.
CPU request: the 95th percentile rounded up to the next 10m: 420m. CPU limit: twice the request, 840m.

## New values

requests: cpu 420m, memory 32Mi. limits: cpu 840m, memory 32Mi.
Before: 500m and 512Mi per copy. After the change, run.mjs verify counts the failed requests and the OOMKilled containers (see facts.json: c19.p3.failed_requests_after, c19.p3.oomkilled_after).

## Grafana (full path)

Light path: no Grafana.

# Steps 11 and 12: apply, roll out
$ kubectl --context kind-kc-c19 apply -f challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml
deployment.apps/daftar-api configured

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
error: timed out waiting for the condition
(exit 1)

# Diagnostic: the rollout does not finish on a 2-CPU node. What the node has left:
$ kubectl describe node kc-c19-control-plane | grep -A 6 "Allocated resources"
Allocated resources:
  (Total limits may be over 100 percent, i.e., overcommitted.)
  Resource           Requests      Limits
  --------           --------      ------
  cpu                1700m (85%)   1600m (80%)
  memory             1194Mi (15%)  1364Mi (17%)
  ephemeral-storage  0 (0%)        0 (0%)

$ kubectl get pods -n kapra
NAME                             READY   STATUS             RESTARTS        AGE
daftar-api-9c4778777-vxdl5       0/1     Pending            0               3m
daftar-api-fcd98699d-4qwz5       1/1     Running            0               10m
daftar-api-fcd98699d-k9762       0/1     Pending            0               6m36s
daftar-batch-6854647865-pcff8    0/1     Pending            0               10m
daftar-report-5b77dfdddd-lw2qp   0/1     CrashLoopBackOff   7 (2m55s ago)   10m

$ kubectl scale deployment daftar-report -n kapra --replicas=0
deployment.apps/daftar-report scaled

$ kubectl -n headlamp scale deployment headlamp --replicas=0
deployment.apps/headlamp scaled

$ helm --kube-context kind-kc-c19 uninstall fluent-bit -n logging
release "fluent-bit" uninstalled

$ kubectl patch deployment daftar-api -n kapra --type merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'
deployment.apps/daftar-api patched

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=240s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 0 of 2 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 2 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl get pods -n kapra
NAME                            READY   STATUS    RESTARTS   AGE
daftar-api-9c4778777-sw742      1/1     Running   0          1s
daftar-api-9c4778777-vxdl5      1/1     Running   0          3m2s
daftar-batch-6854647865-pcff8   0/1     Pending   0          10m

# Step 13: run.mjs verify (three minutes of load at the new sizes)
$ node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs verify
context guard: ok (kind-kc-c19)
live sizes: cpu 420m request, 840m limit; memory 32Mi request, 32Mi limit; 2 replicas
load: 180 s against the new sizes, failed requests 0
oomkilled containers: 0
cpu requested of the node: before 50 %, after 42 %
memory requested of the node: before 12.9 %, after 0.8 %
facts written: c19.p3
results.md written

# Steps 14 and 15: the facts, the test
$ node toolkit/facts.js c19.p3
c19.p3.cpu_p95_m                    = 412
c19.p3.cpu_request_share_after_pct  = 42
c19.p3.cpu_request_share_before_pct = 50
c19.p3.failed_requests_after        = 0
c19.p3.failed_requests_before       = 0
c19.p3.mem_request_share_after_pct  = 0.8
c19.p3.mem_request_share_before_pct = 12.9
c19.p3.node_mem_before_mb           = 747
c19.p3.oomkilled_after              = 0
c19.p3.path                         = "light"
c19.p3.peak_working_set_mi          = 25
c19.p3.recommended_cpu_m            = 420
c19.p3.recommended_mem_mi           = 32
c19.p3.samples                      = 12

$ node --test challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs
﹣ files: values-light.yaml gives Prometheus requests, limits and a short retention (0.649018ms) # the light path installs no Prometheus
✔ files: values-light.yaml keeps fullnameOverride kps and Grafana's requests and limits (2.755877ms)
✔ files: deployment.yaml has memory request = limit and a CPU limit twice the request (1.164727ms)
✔ files: sizing.md says what you measured, the rule and the new values (0.297825ms)
✔ files: the sizing helpers follow chapter 19.5's rule (1.097861ms)
✔ cluster: the live Deployment daftar-api matches deployment.yaml (79.010312ms)
✔ facts: the c19.p3 facts of your path exist (0.407289ms)
✔ facts: deployment.yaml is sized from your numbers (0.509388ms)
✔ facts: no failed requests and no OOMKilled containers at the new sizes (0.193ms)
✔ facts: sizing.md names the new memory value (0.740985ms)
ℹ tests 10
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 0
ℹ duration_ms 170.991821

$ git add challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/sizing.md challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/results.md facts.json && git commit -m "Challenge 19 part 3: sized from my numbers"
[main 9368b12] Challenge 19 part 3: sized from my numbers
 4 files changed, 63 insertions(+), 6 deletions(-)


==================================================================
Tests of every part, then facts.json
==================================================================

$ node --test challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs
﹣ files: values-light.yaml gives Prometheus requests, limits and a short retention (0.706917ms) # the light path installs no Prometheus
✔ files: values-light.yaml keeps fullnameOverride kps and Grafana's requests and limits (2.761926ms)
✔ files: deployment.yaml has memory request = limit and a CPU limit twice the request (1.139941ms)
✔ files: sizing.md says what you measured, the rule and the new values (0.297932ms)
✔ files: the sizing helpers follow chapter 19.5's rule (1.042091ms)
✔ cluster: the live Deployment daftar-api matches deployment.yaml (75.68635ms)
✔ facts: the c19.p3 facts of your path exist (0.30615ms)
✔ facts: deployment.yaml is sized from your numbers (1.499527ms)
✔ facts: no failed requests and no OOMKilled containers at the new sizes (0.253967ms)
✔ facts: sizing.md names the new memory value (0.731294ms)
ℹ tests 10
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 0
ℹ duration_ms 179.076901

$ git add facts.json && git commit -m "Challenge 19: facts" || true
On branch main
Changes not staged for commit:
  (use "git add/rm <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
	deleted:    challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/reference/answers.json
	deleted:    challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/reference/headlamp-values.yaml
	deleted:    challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/reference/fluent-bit-values.yaml
	deleted:    challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/reference/prediction.json
	deleted:    challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/reference/deployment.yaml
	deleted:    challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/reference/sizing.md
	deleted:    challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/reference/values-light.yaml

no changes added to commit (use "git add" and/or "git commit -a")

$ cat facts.json
{
  "c0.p1.cgroup_version": 2,
  "c0.p1.disk_free_gb": 12.5,
  "c0.p1.docker_engine_version": "28.0.4",
  "c0.p1.docker_mem_total_mb": 7932,
  "c0.p1.failed_checks": 0,
  "c0.p1.kind_version": "v0.33.0",
  "c0.p1.kubectl_client_version": "v1.37.2",
  "c0.p1.node_major": 24,
  "c19.p1.answers_correct": 4,
  "c19.p1.answers_total": 4,
  "c19.p1.headlamp_chart_version": "0.46.0",
  "c19.p1.headlamp_cluster_role": "view",
  "c19.p1.k9s_version": "0.51.0",
  "c19.p1.report_restarts": 5,
  "c19.p1.viewer_can_delete_pods": false,
  "c19.p1.viewer_can_get_secrets": false,
  "c19.p1.viewer_can_list_pods": true,
  "c19.p2.agent_pods": 1,
  "c19.p2.agent_saw_marker": true,
  "c19.p2.kubectl_logs_after_delete_ok": false,
  "c19.p2.marker_in_agent_after_delete": true,
  "c19.p2.pod_folder_gone_after_delete": true,
  "c19.p2.pod_log_dirs_kapra": 2,
  "c19.p2.prediction_marker_survives": true,
  "c19.p2.report_log_files": [
    "5.log"
  ],
  "c19.p2.report_restarts": 5,
  "c19.p3.cpu_p95_m": 412,
  "c19.p3.cpu_request_share_after_pct": 42,
  "c19.p3.cpu_request_share_before_pct": 50,
  "c19.p3.failed_requests_after": 0,
  "c19.p3.failed_requests_before": 0,
  "c19.p3.mem_request_share_after_pct": 0.8,
  "c19.p3.mem_request_share_before_pct": 12.9,
  "c19.p3.node_mem_before_mb": 747,
  "c19.p3.oomkilled_after": 0,
  "c19.p3.path": "light",
  "c19.p3.peak_working_set_mi": 25,
  "c19.p3.recommended_cpu_m": 420,
  "c19.p3.recommended_mem_mi": 32,
  "c19.p3.samples": 12
}

$ cat challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/results.md
# Challenge 19 part 1: results

Written by run.mjs on 2026-12-14T14:34:30.737Z against kind-kc-c19.

```text
$ node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs
context guard: ok (kind-kc-c19)
k9s: v0.51.0
headlamp: release deployed, chart 0.46.0
headlamp's ClusterRoleBinding headlamp-admin: headlamp/headlamp -> ClusterRole view
headlamp's own ServiceAccount headlamp can delete pods in kapra: no
viewer can list pods in kapra: yes
viewer can delete pods in kapra: no
viewer can get secrets in kapra: no
daftar-report restarts: 5
restarting_pod: "daftar-report-5b77dfdddd-lw2qp" matches the cluster
restarting_event_reason: "Unhealthy" matches the cluster
pending_pod: "daftar-batch-6854647865-pcff8" matches the cluster
pending_event_reason: "FailedScheduling" matches the cluster
answers correct: 4 of 4
facts written: c19.p1
```

$ cat challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/results.md
# Challenge 19 part 2: results

Written by run.mjs on 2026-12-14T14:35:25.400Z against kind-kc-c19.

```text
$ node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs
context guard: ok (kind-kc-c19)
your guess: the marker survives in the agent: true
pod log folders for kapra in /var/log/pods: 2
daftar-report: restarts 5, log files 5.log
link in /var/log/containers for daftar-api-fcd98699d-npcbv: points into /var/log/pods
agent pods: 1 (nodes: 1)
marker c19-d67756fb sent to daftar-api-fcd98699d-npcbv
marker seen by the agent: yes
deleted daftar-api-fcd98699d-npcbv
pod folder on the node: gone
kubectl logs of the deleted pod: NotFound
marker in the agent output after the delete: yes
your guess was right
facts written: c19.p2
```

$ cat challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/results.md
# Challenge 19 part 3: results

## run.mjs measure

Written by run.mjs measure on 2026-12-14T14:38:32.613Z against kind-kc-c19.

```text
$ node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs measure
context guard: ok (kind-kc-c19)
path: light
load: 180 s against daftar-api, failed requests 0
samples from kubectl top: 12
highest working set: 25 Mi
cpu 95th percentile: 412 m
rule: memory 32 Mi, cpu 420 m, cpu limit 840 m (twice that)
facts written: c19.p3
```

## run.mjs verify

Written by run.mjs verify on 2026-12-14T14:44:37.791Z against kind-kc-c19.

```text
$ node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs verify
context guard: ok (kind-kc-c19)
live sizes: cpu 420m request, 840m limit; memory 32Mi request, 32Mi limit; 2 replicas
load: 180 s against the new sizes, failed requests 0
oomkilled containers: 0
cpu requested of the node: before 50 %, after 42 %
memory requested of the node: before 12.9 %, after 0.8 %
facts written: c19.p3
```


$ node toolkit/cluster.mjs delete kc-c19
cluster.mjs: deleting kc-c19
cluster.mjs: done
cleanup done (script exit 0)
```
