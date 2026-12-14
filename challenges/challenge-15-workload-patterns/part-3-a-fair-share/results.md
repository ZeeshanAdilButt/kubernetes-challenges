# Challenge 15, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The reference LimitRange was laid over the starter at the README's step 7, and the reference `priority.yaml`, `checkout.yaml`, `report-worker.yaml` and `namespace.yaml` at step 15.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: with no LimitRange the quota refused every report worker (**0** Pods created: `failed quota: reports-quota: must specify limits.cpu ...`); with it, **2** Pods ran and `requests.cpu` used was **200m**; scaled to 6, only **4** ran (`exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4`); a Pod of class kapra-critical in `team-reports` was refused by `no-critical`. Each worker offered 2000m of CPU; the fillers left 100m free on each, so checkout (300m) had no room: the control checkout with no class stayed **Pending** with no preemption victims, and yours (priority 100000) was Running after **32.2 s** with **1** victim, whose 30 s grace period is most of that time. The test passes (10 of 10).

```text
Part 3: a fair share, and priority for checkout
============================================================


# Step 1: the test fails on the starter
$ node --test challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs
✖ files: limitrange.yaml gives every container defaults and a maximum (1.633834ms)
✖ files: priority.yaml has kapra-critical and batch-low (0.308197ms)
✔ files: namespace.yaml keeps reports-quota as given (2.348585ms)
✖ files: namespace.yaml has the scoped quota no-critical (0.445712ms)
✖ files: report-worker.yaml runs at batch-low and sets no resources (2.255919ms)
✖ files: checkout.yaml names kapra-critical (0.929331ms)
✖ facts: the control namespace without a LimitRange created no Pods (0.346662ms)
✖ facts: your team-reports runs 2, and 4 when scaled to 6 (0.220916ms)
✖ facts: kapra-critical is refused in team-reports (0.292156ms)
✖ facts: checkout with no class waits, yours preempts and runs (0.38618ms)
ℹ tests 10
ℹ suites 0
ℹ pass 1
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 119.784679

✖ failing tests:

test at challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:34:1
✖ files: limitrange.yaml gives every container defaults and a maximum (1.633834ms)
  AssertionError [ERR_ASSERTION]: limitrange.yaml is missing, so the quota refuses report-worker Pods that set no requests
      at docs (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:35:19)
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

test at challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:52:1
✖ files: priority.yaml has kapra-critical and batch-low (0.308197ms)
  AssertionError [ERR_ASSERTION]: priority.yaml is missing
      at docs (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:53:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:82:1
✖ files: namespace.yaml has the scoped quota no-critical (0.445712ms)
  AssertionError [ERR_ASSERTION]: no quota stops team-reports from using kapra-critical: add the ResourceQuota no-critical of chapter 15.6 to namespace.yaml
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:85:10)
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

test at challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:103:1
✖ files: report-worker.yaml runs at batch-low and sets no resources (2.255919ms)
  AssertionError [ERR_ASSERTION]: report-worker.yaml names no PriorityClass batch-low: its Pods run at priority 0, the same as anything without a class
  + actual - expected
  
  + undefined
  - 'batch-low'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:105:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'batch-low',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:111:1
✖ files: checkout.yaml names kapra-critical (0.929331ms)
  AssertionError [ERR_ASSERTION]: checkout.yaml names no PriorityClass
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:113:10)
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

test at challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:129:1
✖ facts: the control namespace without a LimitRange created no Pods (0.346662ms)
  AssertionError [ERR_ASSERTION]: c15.p3.control_pods_created is missing: run node challenges/challenge-15-workload-patterns/part-3-a-fair-share/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs:125:10)
[... 73 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 2 to 6: remove the taint, apply the namespace and the starter workers, read the refusal
$ kubectl --context kind-kc-c15 taint nodes kc-c15-worker2 dedicated-
node/kc-c15-worker2 untainted

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/namespace.yaml
namespace/team-reports created
resourcequota/reports-quota created

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/report-worker.yaml
deployment.apps/report-worker created

$ kubectl get deployment,replicaset,pods -n team-reports
NAME                            READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/report-worker   0/2     0            0           10s

NAME                                       DESIRED   CURRENT   READY   AGE
replicaset.apps/report-worker-5b7cc75dc9   2         0         0       10s

$ kubectl describe replicaset -n team-reports -l app=report-worker | tail -n 12
  Type     Reason        Age              From                   Message
  ----     ------        ----             ----                   -------
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-lm8hd" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-p5g48" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-89wtj" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-wnwsb" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-lgrqr" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-cjlqc" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-8rszm" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  10s              replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-7vfl8" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  9s               replicaset-controller  Error creating: pods "report-worker-5b7cc75dc9-k9mrv" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
  Warning  FailedCreate  5s (x2 over 8s)  replicaset-controller  (combined from similar events): Error creating: pods "report-worker-5b7cc75dc9-29gnf" is forbidden: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker

# Steps 7 to 10: the LimitRange (the reference file)
$ cp challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/limitrange.yaml challenges/challenge-15-workload-patterns/part-3-a-fair-share/limitrange.yaml   (the reference fix of this file)

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/limitrange.yaml
limitrange/reports-defaults created

$ kubectl get pods -n team-reports
NAME                             READY   STATUS    RESTARTS   AGE
report-worker-5b7cc75dc9-srkhp   1/1     Running   0          3s
report-worker-5b7cc75dc9-w5kwp   1/1     Running   0          3s

$ kubectl describe quota reports-quota -n team-reports
Name:            reports-quota
Namespace:       team-reports
Resource         Used   Hard
--------         ----   ----
limits.cpu       400m   1
limits.memory    256Mi  1Gi
pods             2      4
requests.cpu     200m   500m
requests.memory  128Mi  512Mi

# Steps 11 to 14: scale to 6, see the quota stop the fifth Pod, scale back
$ kubectl --context kind-kc-c15 scale deployment report-worker -n team-reports --replicas=6
deployment.apps/report-worker scaled

$ kubectl get pods -n team-reports
NAME                             READY   STATUS    RESTARTS   AGE
report-worker-5b7cc75dc9-nltlj   1/1     Running   0          20s
report-worker-5b7cc75dc9-srkhp   1/1     Running   0          23s
report-worker-5b7cc75dc9-w4f6m   1/1     Running   0          20s
report-worker-5b7cc75dc9-w5kwp   1/1     Running   0          23s

$ kubectl describe replicaset -n team-reports -l app=report-worker | grep -i "exceeded quota" | head -n 3
  Warning  FailedCreate      18s (x16 over 31s)  replicaset-controller  (combined from similar events): Error creating: pods "report-worker-5b7cc75dc9-kbc7d" is forbidden: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4

$ kubectl --context kind-kc-c15 scale deployment report-worker -n team-reports --replicas=2
deployment.apps/report-worker scaled

# Step 15: priority.yaml, the class names and the no-critical quota (the reference files)
$ cp challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/priority.yaml challenges/challenge-15-workload-patterns/part-3-a-fair-share/priority.yaml   (the reference fix of this file)

$ cp challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/checkout.yaml challenges/challenge-15-workload-patterns/part-3-a-fair-share/checkout.yaml   (the reference fix of this file)

$ cp challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/report-worker.yaml challenges/challenge-15-workload-patterns/part-3-a-fair-share/report-worker.yaml   (the reference fix of this file)

$ cp challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/namespace.yaml challenges/challenge-15-workload-patterns/part-3-a-fair-share/namespace.yaml   (the reference fix of this file)

$ git diff --stat -- challenges/challenge-15-workload-patterns/part-3-a-fair-share
 .../part-3-a-fair-share/checkout.yaml              |  3 +-
 .../part-3-a-fair-share/namespace.yaml             | 16 ++++++++++-
 .../part-3-a-fair-share/reference/checkout.yaml    | 31 ---------------------
 .../part-3-a-fair-share/reference/limitrange.yaml  | 18 ------------
 .../part-3-a-fair-share/reference/namespace.yaml   | 32 ----------------------
 .../part-3-a-fair-share/reference/priority.yaml    | 16 -----------
 .../reference/report-worker.yaml                   | 28 -------------------
 .../part-3-a-fair-share/report-worker.yaml         |  3 +-
 8 files changed, 19 insertions(+), 128 deletions(-)

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/priority.yaml
priorityclass.scheduling.k8s.io/kapra-critical created
priorityclass.scheduling.k8s.io/batch-low created

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/namespace.yaml
namespace/team-reports unchanged
resourcequota/reports-quota unchanged
resourcequota/no-critical created

$ kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/report-worker.yaml
deployment.apps/report-worker configured

$ kubectl get priorityclasses
NAME                      VALUE        GLOBAL-DEFAULT   AGE     PREEMPTIONPOLICY
batch-low                 -10          false            0s      PreemptLowerPriority
kapra-critical            100000       false            0s      PreemptLowerPriority
system-cluster-critical   2000000000   false            6m58s   PreemptLowerPriority
system-node-critical      2000001000   false            6m58s   PreemptLowerPriority

$ kubectl get pods -n team-reports -o custom-columns=NAME:.metadata.name,PRIORITY:.spec.priority
NAME                             PRIORITY
report-worker-5b7cc75dc9-nltlj   0
report-worker-5b7cc75dc9-srkhp   0
report-worker-5b7cc75dc9-w4f6m   0
report-worker-9844ddb6-45vb9     -10

# Steps 21 to 23: run.mjs --record, the facts, the test
$ node challenges/challenge-15-workload-patterns/part-3-a-fair-share/run.mjs --record
context guard: ok (kind-kc-c15)
control namespace: 0 Pods created, refusal: failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker
team-reports: 2 Pods running, quota requests.cpu used 200m
scaled to 6: 4 Pods running, refusal: exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4
kapra-critical in team-reports: refused by quota no-critical
fillers on kc-c15-worker and kc-c15-worker2, less than 300m free on each
  kc-c15-worker: allocatable 2000m, requested before 120m, filler 1780m, free now 100m
  kc-c15-worker2: allocatable 2000m, requested before 120m, filler 1780m, free now 100m
control checkout (no class): Pending, no preemption victims
your checkout (kapra-critical, 100000): Running after 32.2 s, victims 1
  victim: filler-kc-c15-worker, grace period 30 s (terminationGracePeriodSeconds)
cleaned up: namespace c15-filler and the checkout Deployment deleted, report-worker back to 2
facts written: node toolkit/facts.js c15.p3
results.md written

$ node toolkit/facts.js c15.p3
c15.p3.control_checkout_status     = "Pending"
c15.p3.control_pods_created        = 0
c15.p3.control_refusal             = "failed quota: reports-quota: must specify limits.cpu for: worker; limits.memory for: worker; requests.cpu for: worker; requests.memory for: worker"
c15.p3.critical_in_reports_refused = true
c15.p3.preempt_to_running_s        = 32.2
c15.p3.scaled_pods_running         = 4
c15.p3.scaled_refusal              = "exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4"
c15.p3.victims                     = 1
c15.p3.yours_checkout_priority     = 100000
c15.p3.yours_checkout_status       = "Running"
c15.p3.yours_pods_running          = 2
c15.p3.yours_quota_used_cpu_m      = 200

$ node --test challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs
✔ files: limitrange.yaml gives every container defaults and a maximum (3.308545ms)
✔ files: priority.yaml has kapra-critical and batch-low (0.77467ms)
✔ files: namespace.yaml keeps reports-quota as given (0.997403ms)
✔ files: namespace.yaml has the scoped quota no-critical (0.610348ms)
✔ files: report-worker.yaml runs at batch-low and sets no resources (1.81657ms)
✔ files: checkout.yaml names kapra-critical (0.895291ms)
✔ facts: the control namespace without a LimitRange created no Pods (0.436961ms)
✔ facts: your team-reports runs 2, and 4 when scaled to 6 (0.212126ms)
✔ facts: kapra-critical is refused in team-reports (0.33408ms)
✔ facts: checkout with no class waits, yours preempts and runs (0.464118ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 140.918339

$ git add challenges/challenge-15-workload-patterns/part-3-a-fair-share facts.json && git commit -m "Challenge 15 part 3: a fair share"
[main 974a6fc] Challenge 15 part 3: a fair share
 10 files changed, 47 insertions(+), 96 deletions(-)
 rename challenges/challenge-15-workload-patterns/part-3-a-fair-share/{reference => }/limitrange.yaml (100%)
 rename challenges/challenge-15-workload-patterns/part-3-a-fair-share/{reference => }/priority.yaml (100%)
 delete mode 100644 challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/checkout.yaml
 delete mode 100644 challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/namespace.yaml
 delete mode 100644 challenges/challenge-15-workload-patterns/part-3-a-fair-share/reference/report-worker.yaml
```
