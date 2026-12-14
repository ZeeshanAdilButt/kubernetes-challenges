# Lab 25.3: timed CKAD style tasks, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The six tasks were done with the commands of reference/solution.sh, and the three answer files were generated with --dry-run=client -o yaml and then replaced by the reference files (the README says to add concurrencyPolicy, the serviceAccountName with the probe and securityContext, and the NetworkPolicy by hand). The 40 minutes are the learner's: the script does not keep to the clock, so the recorded minutes (1) are the speed of a script, not a time to compare with. Nothing needed a person.

Key numbers: all six tasks pass (6 of 6), including the traffic test of task 6 on kind's own NetworkPolicy enforcement; `web` ends at nginx:1.28 with revision above 1; the test passes (9 of 9). finish.mjs recorded 1 minute (limit 40).

```text
==================================================================
Before the clock: the cluster and start.mjs
==================================================================

$ node toolkit/cluster.mjs delete kc-c25
cluster.mjs: no cluster kc-c25, nothing to delete

$ node toolkit/cluster.mjs create kc-c25
cluster.mjs: creating kc-c25 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c25-control-plane is Ready
cluster.mjs: current context is now kind-kc-c25
cluster.mjs: done in 48 s

$ kubectl config use-context kind-kc-c25
Switched to context "kind-kc-c25".

# the starter test fails on purpose, before the clock starts
$ KC_STATIC_ONLY=1 node --test challenges/lab-25-3-ckad-tasks/test.mjs
✖ answers/cleanup.yaml: the CronJob of task 4, kept as a file (1.990331ms)
✖ answers/checker.yaml: the Pod of task 5, kept as a file (0.215244ms)
✖ answers/netpol.yaml: the NetworkPolicy of task 6, kept as a file (0.169034ms)
﹣ task 1: a Deployment and its Service (0.17333ms) # live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 2: settings and a token (0.382865ms) # live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 3: size and version (0.102274ms) # live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 4: a CronJob that never overlaps (0.182925ms) # live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 5: a Pod from a generated file (0.077156ms) # live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 6: a fence (0.416586ms) # live check: needs the cluster kc-c25 (KC_STATIC_ONLY=1)
ℹ tests 9
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 6
ℹ todo 0
ℹ duration_ms 181.74735

✖ failing tests:

test at challenges/lab-25-3-ckad-tasks/test.mjs:56:1
✖ answers/cleanup.yaml: the CronJob of task 4, kept as a file (1.990331ms)
  AssertionError [ERR_ASSERTION]: answers/cleanup.yaml does not exist: keep the file the task asks for
      at answerDoc (file:///home/runner/work/_temp/ref/challenges/lab-25-3-ckad-tasks/test.mjs:31:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-3-ckad-tasks/test.mjs:57:13)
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

test at challenges/lab-25-3-ckad-tasks/test.mjs:61:1
✖ answers/checker.yaml: the Pod of task 5, kept as a file (0.215244ms)
  AssertionError [ERR_ASSERTION]: answers/checker.yaml does not exist: keep the file the task asks for
      at answerDoc (file:///home/runner/work/_temp/ref/challenges/lab-25-3-ckad-tasks/test.mjs:31:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-3-ckad-tasks/test.mjs:62:13)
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

test at challenges/lab-25-3-ckad-tasks/test.mjs:67:1
✖ answers/netpol.yaml: the NetworkPolicy of task 6, kept as a file (0.169034ms)
  AssertionError [ERR_ASSERTION]: answers/netpol.yaml does not exist: keep the file the task asks for
      at answerDoc (file:///home/runner/work/_temp/ref/challenges/lab-25-3-ckad-tasks/test.mjs:31:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-3-ckad-tasks/test.mjs:68:13)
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

$ node challenges/lab-25-3-ckad-tasks/start.mjs
context guard: ok (kind-kc-c25)
applied demo.yaml: namespaces demo and ckad with the LimitRange kc-defaults, Deployment menu in demo
pulling nginx:1.27 into kc-c25-control-plane (not counted in your time)
pulling nginx:1.28 into kc-c25-control-plane (not counted in your time)
pulling busybox:1.36 into kc-c25-control-plane (not counted in your time)
clock started: 2026-12-14T12:15:40.059Z. You have 40 minutes for six tasks, in any order.


==================================================================
The six tasks
==================================================================

# Task 1: a Deployment and its Service
$ kubectl --context kind-kc-c25 create deployment web -n ckad --image=nginx:1.27 --replicas=3 --port=80
deployment.apps/web created

$ kubectl --context kind-kc-c25 expose deployment web -n ckad --port=80 --target-port=80
service/web exposed

# Task 2: settings and a token
$ kubectl --context kind-kc-c25 create configmap web-config -n ckad --from-literal=MODE=shop
configmap/web-config created

$ kubectl --context kind-kc-c25 create secret generic web-secret -n ckad --from-literal=API_TOKEN=lab-token-123
secret/web-secret created

$ kubectl --context kind-kc-c25 set env deployment/web -n ckad --from=configmap/web-config
deployment.apps/web env updated

$ kubectl --context kind-kc-c25 set env deployment/web -n ckad --from=secret/web-secret
deployment.apps/web env updated

# Task 3: size and version (the container is named after the image)
$ kubectl --context kind-kc-c25 get deployment web -n ckad -o jsonpath='{.spec.template.spec.containers[*].name}'
nginx

$ kubectl --context kind-kc-c25 set resources deployment/web -n ckad --requests=cpu=100m,memory=64Mi --limits=cpu=200m,memory=128Mi
deployment.apps/web resource requirements updated

$ kubectl --context kind-kc-c25 set image deployment/web -n ckad nginx=nginx:1.28
deployment.apps/web image updated

$ kubectl --context kind-kc-c25 rollout status deployment/web -n ckad --timeout=240s
Waiting for deployment spec update to be observed...
Waiting for deployment "web" rollout to finish: 0 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 0 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "web" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "web" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "web" rollout to finish: 1 old replicas are pending termination...
deployment "web" successfully rolled out

$ kubectl --context kind-kc-c25 get deployment web -n ckad
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    3/3     3            3           6s

$ kubectl --context kind-kc-c25 rollout history deployment/web -n ckad
deployment.apps/web 
REVISION  CHANGE-CAUSE
1         <none>
2         <none>
3         <none>
4         <none>
5         <none>


$ kubectl --context kind-kc-c25 get endpoints web -n ckad
Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
NAME   ENDPOINTS                                      AGE
web    10.244.0.13:80,10.244.0.14:80,10.244.0.15:80   5s

# Task 4: a CronJob that never overlaps, kept as a file
$ kubectl --context kind-kc-c25 create cronjob cleanup -n ckad --image=busybox:1.36 --schedule='*/15 * * * *' --dry-run=client -o yaml -- date > challenges/lab-25-3-ckad-tasks/answers/cleanup.yaml

# add concurrencyPolicy: Forbid under the top-level spec (the reference file has it)
$ cp challenges/lab-25-3-ckad-tasks/reference/answers/cleanup.yaml challenges/lab-25-3-ckad-tasks/answers/cleanup.yaml

$ kubectl --context kind-kc-c25 apply -n ckad -f challenges/lab-25-3-ckad-tasks/answers/cleanup.yaml
cronjob.batch/cleanup created

$ kubectl --context kind-kc-c25 get cronjob cleanup -n ckad
NAME      SCHEDULE       TIMEZONE   SUSPEND   ACTIVE   LAST SCHEDULE   AGE
cleanup   */15 * * * *   <none>     False     0        <none>          0s

# Task 5: a Pod from a generated file
$ kubectl --context kind-kc-c25 create serviceaccount checker -n ckad
serviceaccount/checker created

$ kubectl --context kind-kc-c25 run checker -n ckad --image=nginx:1.27 --dry-run=client -o yaml > challenges/lab-25-3-ckad-tasks/answers/checker.yaml

# add serviceAccountName, readinessProbe and securityContext (the reference file has them)
$ cp challenges/lab-25-3-ckad-tasks/reference/answers/checker.yaml challenges/lab-25-3-ckad-tasks/answers/checker.yaml

$ kubectl --context kind-kc-c25 apply -f challenges/lab-25-3-ckad-tasks/answers/checker.yaml
pod/checker created

$ kubectl --context kind-kc-c25 wait --for=condition=Ready pod/checker -n ckad --timeout=120s
pod/checker condition met

# Task 6: a fence
$ cp challenges/lab-25-3-ckad-tasks/reference/answers/netpol.yaml challenges/lab-25-3-ckad-tasks/answers/netpol.yaml

$ kubectl --context kind-kc-c25 apply -f challenges/lab-25-3-ckad-tasks/answers/netpol.yaml
networkpolicy.networking.k8s.io/web-from-frontend created

$ kubectl --context kind-kc-c25 describe networkpolicy web-from-frontend -n ckad
Name:         web-from-frontend
Namespace:    ckad
Created on:   2026-12-14 12:15:48 +0000 UTC
Labels:       <none>
Annotations:  <none>
Spec:
  PodSelector:     app=web
  Allowing ingress traffic:
    To Port: 80/TCP
    From:
      PodSelector: role=frontend
  Not affecting egress traffic
  Policy Types: Ingress


==================================================================
Check, stop the clock, commit
==================================================================

$ cp challenges/lab-25-3-ckad-tasks/reference/notes.md challenges/lab-25-3-ckad-tasks/notes.md

$ kubectl --context kind-kc-c25 get all -n ckad
NAME                       READY   STATUS        RESTARTS   AGE
pod/checker                1/1     Running       0          2s
pod/web-557577df75-gpr44   1/1     Terminating   0          8s
pod/web-557577df75-srvx4   1/1     Terminating   0          8s
pod/web-557577df75-wwwc4   1/1     Terminating   0          8s
pod/web-846c6cb55d-9c826   1/1     Running       0          5s
pod/web-846c6cb55d-hb2nq   1/1     Running       0          3s
pod/web-846c6cb55d-mn9lc   1/1     Running       0          6s

NAME          TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)   AGE
service/web   ClusterIP   10.96.6.206   <none>        80/TCP    8s

NAME                  READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/web   3/3     3            3           8s

NAME                             DESIRED   CURRENT   READY   AGE
replicaset.apps/web-557577df75   0         0         0       8s
replicaset.apps/web-5b566c85b4   0         0         0       7s
replicaset.apps/web-844666d6d5   0         0         0       6s
replicaset.apps/web-846c6cb55d   3         3         3       6s
replicaset.apps/web-d88745b86    0         0         0       7s

NAME                    SCHEDULE       TIMEZONE   SUSPEND   ACTIVE   LAST SCHEDULE   AGE
cronjob.batch/cleanup   */15 * * * *   <none>     False     0        <none>          2s

$ node --test challenges/lab-25-3-ckad-tasks/test.mjs
✔ answers/cleanup.yaml: the CronJob of task 4, kept as a file (2.290231ms)
✔ answers/checker.yaml: the Pod of task 5, kept as a file (0.293972ms)
✔ answers/netpol.yaml: the NetworkPolicy of task 6, kept as a file (0.273511ms)
✔ task 1: a Deployment and its Service (178.09041ms)
✔ task 2: settings and a token (132.929177ms)
✔ task 3: size and version (45.16904ms)
✔ task 4: a CronJob that never overlaps (46.081581ms)
✔ task 5: a Pod from a generated file (46.350255ms)
✔ task 6: a fence (9977.171755ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 10512.49174

$ node challenges/lab-25-3-ckad-tasks/finish.mjs
context guard: ok (kind-kc-c25)
6 of 6 tasks passed in 1 minutes (limit 40)
facts written: node toolkit/facts.js l25.3

$ node toolkit/facts.js l25.3
l25.3.limit_minutes = 40
l25.3.minutes       = 1
l25.3.tasks_passed  = 6

$ node challenges/lab-25-3-ckad-tasks/run.mjs
context guard: ok (kind-kc-c25)
6 of 6 tasks pass after 1 minutes (limit 40); finish.mjs records the time

$ git add challenges/lab-25-3-ckad-tasks/answers challenges/lab-25-3-ckad-tasks/notes.md facts.json && git commit -m "Lab 25.3: CKAD style tasks"
[main b94519d] Lab 25.3: CKAD style tasks
 5 files changed, 70 insertions(+), 13 deletions(-)
 create mode 100644 challenges/lab-25-3-ckad-tasks/answers/checker.yaml
 create mode 100644 challenges/lab-25-3-ckad-tasks/answers/cleanup.yaml
 create mode 100644 challenges/lab-25-3-ckad-tasks/answers/netpol.yaml
 create mode 100644 facts.json

$ cat facts.json
{
  "l25.3.limit_minutes": 40,
  "l25.3.minutes": 1,
  "l25.3.tasks_passed": 6
}

$ node --test challenges/lab-25-3-ckad-tasks/test.mjs
✔ answers/cleanup.yaml: the CronJob of task 4, kept as a file (2.314181ms)
✔ answers/checker.yaml: the Pod of task 5, kept as a file (0.329799ms)
✔ answers/netpol.yaml: the NetworkPolicy of task 6, kept as a file (0.274635ms)
✔ task 1: a Deployment and its Service (170.784722ms)
✔ task 2: settings and a token (135.684539ms)
✔ task 3: size and version (45.852621ms)
✔ task 4: a CronJob that never overlaps (46.078047ms)
✔ task 5: a Pod from a generated file (45.519387ms)
✔ task 6: a fence (9957.120976ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 10481.927305


$ node toolkit/cluster.mjs delete kc-c25
cluster.mjs: deleting kc-c25
cluster.mjs: done
cleanup done (script exit 0)
```
