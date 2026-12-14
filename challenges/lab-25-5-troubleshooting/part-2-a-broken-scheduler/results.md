# Lab 25.5 part 2: a broken scheduler, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The fix of reference/fix.md: read the container's log, copy the static Pod file out with `docker cp`, change scheduler-old.conf back to scheduler.conf, copy it back, and add the `fault 6:` line to part 1's evidence.md (the reference line). The 15 minutes are the learner's, not the script's. Nothing needed a person.

Key numbers: the scheduler Pod was Ready again and `canary` had its Pod; the test passes (4 of 4); finish.mjs recorded 1 minute (limit 15) for a script, not a time to compare with. After both parts: `l25.5.faults_fixed` 5, `l25.5.p2.fixed` true.

```text
==========
Part 2: a broken scheduler
==================================================================

# the test fails on purpose
$ node --test challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs
✖ evidence.md: the fault 6 line names the cause (1.275188ms)
✔ scheduler 1: fixed by you, not by reset.mjs (0.262205ms)
✔ scheduler 2: the static Pod file names scheduler.conf again (82.545103ms)
✖ scheduler 3: the scheduler runs, and canary has its Pod (140.146423ms)
ℹ tests 4
ℹ suites 0
ℹ pass 2
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 309.917545

✖ failing tests:

test at challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs:22:1
✖ evidence.md: the fault 6 line names the cause (1.275188ms)
  AssertionError [ERR_ASSERTION]: part 1's evidence.md has no fault 6: line: add one
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs:25:10)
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

test at challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs:40:1
✖ scheduler 3: the scheduler runs, and canary has its Pod (140.146423ms)
  AssertionError [ERR_ASSERTION]: canary in shop does not have 1 ready Pod yet
  
  '' !== '1'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs:46:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: '1',
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

$ node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/break.mjs
context guard: ok (kind-kc-c25)
saved the scheduler's static Pod file to .scheduler-backup.yaml
clock started: 2026-12-14T12:16:34.707Z. New Pods stay Pending and have no events at all. You have 15 minutes.

$ kubectl --context kind-kc-c25 get pods -n shop
NAME                        READY   STATUS    RESTARTS   AGE
canary-67d9d468f4-hhjl8     0/1     Pending   0          0s
cart-76c954c4d-b6tgg        1/1     Running   0          30s
cart-76c954c4d-ksxvr        1/1     Running   0          30s
orders-77848fdcd-btwgv      1/1     Running   0          29s
orders-77848fdcd-lwmtt      1/1     Running   0          28s
payments-7797b79df8-w2w5l   1/1     Running   0          29s
reports-855c655d9f-66q5v    1/1     Running   0          30s

$ kubectl --context kind-kc-c25 get pods -n kube-system -l component=kube-scheduler
NAME                                  READY   STATUS   RESTARTS   AGE
kube-scheduler-kc-c25-control-plane   0/1     Error    0          1s

$ docker exec kc-c25-control-plane crictl ps -a --name kube-scheduler
CONTAINER           IMAGE               CREATED                  STATE               NAME                ATTEMPT             POD ID              POD                                   NAMESPACE
1e6074fd42e37       1fabf80a1273a       Less than a second ago   Running             kube-scheduler      1                   bf35cf1ae41ba       kube-scheduler-kc-c25-control-plane   kube-system
1892e91ae3681       1fabf80a1273a       1 second ago             Exited              kube-scheduler      0                   bf35cf1ae41ba       kube-scheduler-kc-c25-control-plane   kube-system

$ docker exec kc-c25-control-plane sh -c 'crictl logs $(crictl ps -a --name kube-scheduler -q | head -1) 2>&1 | tail -5'

$ docker cp kc-c25-control-plane:/etc/kubernetes/manifests/kube-scheduler.yaml ./kube-scheduler.yaml

$ grep kubeconfig ./kube-scheduler.yaml
    - --authentication-kubeconfig=/etc/kubernetes/scheduler.conf
    - --authorization-kubeconfig=/etc/kubernetes/scheduler.conf
    - --kubeconfig=/etc/kubernetes/scheduler-old.conf
      name: kubeconfig
    name: kubeconfig

$ sed -i 's#scheduler-old.conf#scheduler.conf#' ./kube-scheduler.yaml

$ grep kubeconfig ./kube-scheduler.yaml
    - --authentication-kubeconfig=/etc/kubernetes/scheduler.conf
    - --authorization-kubeconfig=/etc/kubernetes/scheduler.conf
    - --kubeconfig=/etc/kubernetes/scheduler.conf
      name: kubeconfig
    name: kubeconfig

$ docker cp ./kube-scheduler.yaml kc-c25-control-plane:/etc/kubernetes/manifests/kube-scheduler.yaml

$ kubectl --context kind-kc-c25 get pods -n kube-system -l component=kube-scheduler
NAME                                  READY   STATUS    RESTARTS   AGE
kube-scheduler-kc-c25-control-plane   1/1     Running   0          14s

$ kubectl --context kind-kc-c25 rollout status deployment/canary -n shop --timeout=240s
deployment "canary" successfully rolled out

$ kubectl --context kind-kc-c25 get pods -n shop
NAME                        READY   STATUS    RESTARTS   AGE
canary-67d9d468f4-hhjl8     1/1     Running   0          26s
cart-76c954c4d-b6tgg        1/1     Running   0          56s
cart-76c954c4d-ksxvr        1/1     Running   0          56s
orders-77848fdcd-btwgv      1/1     Running   0          55s
orders-77848fdcd-lwmtt      1/1     Running   0          54s
payments-7797b79df8-w2w5l   1/1     Running   0          55s
reports-855c655d9f-66q5v    1/1     Running   0          56s

$ grep '^fault 6:' challenges/lab-25-5-troubleshooting/part-1-five-faults/reference/evidence.md >> challenges/lab-25-5-troubleshooting/part-1-five-faults/evidence.md

$ tail -n 2 challenges/lab-25-5-troubleshooting/part-1-five-faults/evidence.md
fault 5: reports Pod Pending, pod has unbound immediate PersistentVolumeClaims; claim event storageclass fast not found; reports-pv is class manual; recreated the claim with class manual
fault 6: new Pods Pending with no events, so no scheduler; kube-scheduler container exits, its log cannot read scheduler-old.conf; the static Pod manifest had --kubeconfig=/etc/kubernetes/scheduler-old.conf; fixed the flag in /etc/kubernetes/manifests, the kubelet restarted it

$ rm -f ./kube-scheduler.yaml

$ node --test challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs
✔ evidence.md: the fault 6 line names the cause (0.77784ms)
✔ scheduler 1: fixed by you, not by reset.mjs (0.137026ms)
✔ scheduler 2: the static Pod file names scheduler.conf again (73.627379ms)
✔ scheduler 3: the scheduler runs, and canary has its Pod (128.301882ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 278.416685

$ node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/finish.mjs
context guard: ok (kind-kc-c25)
scheduler fixed in 1 minutes (limit 15)
facts written: node toolkit/facts.js l25.5.p2


==================================================================
Facts, clocks, commit
==================================================================

$ node toolkit/facts.js l25.5
l25.5.faults_fixed  = 5
l25.5.limit_minutes = 30
l25.5.minutes       = 1
l25.5.p2.fixed      = true
l25.5.p2.minutes    = 1

$ node challenges/lab-25-5-troubleshooting/run.mjs
context guard: ok (kind-kc-c25)
part 1: 5 of 5 faults fixed after 2 minutes (limit 30)
part 2: scheduler fixed after 1 minutes (limit 15)

$ git add challenges/lab-25-5-troubleshooting facts.json && git commit -m "Lab 25.5: troubleshooting under time"
[main 916d17e] Lab 25.5: troubleshooting under time
 2 files changed, 13 insertions(+), 5 deletions(-)
 create mode 100644 facts.json

$ cat facts.json
{
  "l25.5.faults_fixed": 5,
  "l25.5.limit_minutes": 30,
  "l25.5.minutes": 1,
  "l25.5.p2.fixed": true,
  "l25.5.p2.minutes": 1
}

$ node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs
✔ evidence.md: a line for each of the five faults, naming its cause (1.426834ms)
✔ fault 1: every new Pod is Pending (219.433959ms)
✔ fault 2: cart has endpoints, but calls to it are refused (3510.632497ms)
✔ fault 3: orders shows 0/2 and has no Pods at all (134.268375ms)
✔ fault 4: payments shows 0/1 and has no Pods (102.259862ms)
✔ fault 5: the reports Pod is Pending (87.367689ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4132.197134

$ node --test challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs
✔ evidence.md: the fault 6 line names the cause (0.924811ms)
✔ scheduler 1: fixed by you, not by reset.mjs (0.143566ms)
✔ scheduler 2: the static Pod file names scheduler.conf again (75.818723ms)
✔ scheduler 3: the scheduler runs, and canary has its Pod (132.231381ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 282.585842


$ node toolkit/cluster.mjs delete kc-c25
cluster.mjs: deleting kc-c25
cluster.mjs: done
cleanup done (script exit 0)
```
