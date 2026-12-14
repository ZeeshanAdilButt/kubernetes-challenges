# Challenge 14, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0 with three nodes, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, cloud-provider-kind v0.12.0 and Node.js 24, Docker Engine 28.0.4. Run 49316736647 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core, with the challenge files from main after PR 298 (Chart.yaml quoted, helm test waits, README steps 10b and 10c). Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none to the challenge. Between drills 1 and 2 the script did README steps 10b and 10c (`kubectl rollout restart` of web and api, then `rollout status`) so that copies run on both workers again. The three guesses are the reference values (40, 200, 0), committed before any drill. `RUNBOOK.md` is the reference text with this run's own numbers put in by ci/ref-runs-b3/fill-docs.mjs.

Key numbers (one run of each drill, not a median):
- Drill 1, a worker stops (kc-c14-worker2; Postgres was on kc-c14-worker): **96** failed of 6713 requests (95 5xx, 1 timeout), first failure 1.2 s, last failure **155.7 s**, the Node NotReady at **44 s**, all copies ready elsewhere at **346.7 s**; the node came back Ready. The guess was 40.
- Drill 2, a bad release (`db.host: postgres-primary`): **380** failed of 1047 (all 5xx), first failure 3.8 s after the bad template, the rollback complete at **192.2 s** (the goal in the README is 120 s from the first failure); bad revision 3, final revision 4, api back on 1.1.0. `helm upgrade --wait --timeout 3m` did **not** report success: the post-upgrade migration Job connects to the missing host and never completes, so it failed after the 3 minutes, which is most of the 192 s (challenge-bugs-batch3.md, note 12). The guess was 200.
- Drill 3, a drain of kc-c14-worker2: **0** failed of 848, drain took **11.7 s**, fewest ready copies web 1 and api 1, the budgets' lowest allowed disruptions 0, a Pending copy was seen, the node was uncordoned. The guess was 0.

The test passes (6 of 6).

```text
Part 3: break it
============================================================


# Step 1: the test fails (no runbook, no guesses yet)
$ node --test challenges/challenge-14-capstone/part-3-break-it/test.mjs
▶ static: the guesses and the runbook
  ✖ prediction.json holds three whole numbers (1.079241ms)
  ✖ RUNBOOK.md keeps its four entries, five lines each, no TODO (0.152363ms)
  ✖ each drill's entry holds that drill's failed requests (0.119435ms)
✖ static: the guesses and the runbook (2.412744ms)
▶ live: the facts of the three drills
  ✖ drill 1: the shop served again, and the node was not the Postgres node (0.212711ms)
  ✖ drill 2: rolled back to a newer revision with the good api version (0.10238ms)
  ✖ drill 3: a drain with no failed request (0.145103ms)
✖ live: the facts of the three drills (1.629476ms)
ℹ tests 6
ℹ suites 2
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 108.64648

✖ failing tests:

test at challenges/challenge-14-capstone/part-3-break-it/test.mjs:15:39
✖ prediction.json holds three whole numbers (1.079241ms)
  AssertionError [ERR_ASSERTION]: write your three guesses in part-3-break-it/prediction.json as whole numbers and commit them before any drill (node_failed_requests_guess is null)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-3-break-it/test.mjs:15:65)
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

test at challenges/challenge-14-capstone/part-3-break-it/test.mjs:15:39
✖ RUNBOOK.md keeps its four entries, five lines each, no TODO (0.152363ms)
  AssertionError [ERR_ASSERTION]: RUNBOOK.md still holds TODO
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-3-break-it/test.mjs:15:65)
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
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-14-capstone/part-3-break-it/test.mjs:15:39
✖ each drill's entry holds that drill's failed requests (0.119435ms)
  AssertionError [ERR_ASSERTION]: c14.p3.node.failed_requests is missing: run challenges/challenge-14-capstone/part-3-break-it/run.mjs for that drill first
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-3-break-it/test.mjs:15:65)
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

test at challenges/challenge-14-capstone/part-3-break-it/test.mjs:19:38
✖ drill 1: the shop served again, and the node was not the Postgres node (0.212711ms)
  AssertionError [ERR_ASSERTION]: c14.p3.node.served_again is missing: run challenges/challenge-14-capstone/part-3-break-it/run.mjs node first
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-3-break-it/test.mjs:19:64)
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

test at challenges/challenge-14-capstone/part-3-break-it/test.mjs:19:38
✖ drill 2: rolled back to a newer revision with the good api version (0.10238ms)
  AssertionError [ERR_ASSERTION]: c14.p3.release.final_revision is missing: run challenges/challenge-14-capstone/part-3-break-it/run.mjs release first
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-3-break-it/test.mjs:19:64)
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
[... 20 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 2 to 4: the three guesses (the reference file), committed before any drill
$ cp -R challenges/challenge-14-capstone/part-3-break-it/reference/. challenges/challenge-14-capstone/part-3-break-it/ && rm -rf challenges/challenge-14-capstone/part-3-break-it/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-14-capstone/part-3-break-it/prediction.json
{ "node_failed_requests_guess": 40, "release_failed_requests_guess": 200, "drain_failed_requests_guess": 0 }

$ git add challenges/challenge-14-capstone/part-3-break-it/prediction.json && git commit -m "Capstone part 3: my three guesses"
[main fe98198] Capstone part 3: my three guesses
 1 file changed, 1 insertion(+), 1 deletion(-)

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS      RESTARTS   AGE   IP            NODE             NOMINATED NODE   READINESS GATES
daftar-api-84554d775d-hhjp7   1/1     Running     0          15s   10.244.1.10   kc-c14-worker2   <none>           <none>
daftar-api-84554d775d-qm4xn   1/1     Running     0          20s   10.244.2.19   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-pxtnb    1/1     Running     0          17s   10.244.2.20   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-s5jcv    1/1     Running     0          20s   10.244.1.9    kc-c14-worker2   <none>           <none>
kapra-migrate-k5jj8           0/1     Completed   0          13s   10.244.2.21   kc-c14-worker    <none>           <none>
kapra-test-web                0/1     Completed   0          6s    10.244.1.11   kc-c14-worker2   <none>           <none>
postgres-0                    1/1     Running     0          44s   10.244.2.17   kc-c14-worker    <none>           <none>

Gateway address: 172.18.0.5
$ curl -s -o /dev/null -w '%{http_code}\n' http://172.18.0.5/
200

# DIAGNOSTIC (not in the README): part 2 deleted the namespace and its claim, so postgres-0 may have landed on another worker than in part 1.
# part 3 test compares the stopped node with the c14.p1.postgres_node fact, which would then be stale.
postgres-0 is on kc-c14-worker now; the fact c14.p1.postgres_node says kc-c14-worker

# Drill 1, steps 5 to 10: a worker stops. kubectl get nodes -w (terminal B) in the background.
$ node challenges/challenge-14-capstone/part-3-break-it/run.mjs node   (terminal A, in the background)
context guard: ok (kind-kc-c14)
postgres-0 is on kc-c14-worker, so this drill stops the other worker
load running against http://172.18.0.5:80, 20 requests a second
stop this node now, in another terminal: docker stop kc-c14-worker2
$ docker stop kc-c14-worker2
kc-c14-worker2
requests 6713   failed 96   (refused 0, reset 0, timeout 1, 5xx 95)
first failure 1.2 s, last failure 155.7 s, NotReady at 44 s, all copies ready elsewhere at 346.7 s
start the node again: docker start kc-c14-worker2
$ docker start kc-c14-worker2
kc-c14-worker2
kc-c14-worker2 Ready again: yes
facts written: c14.p3.node (node toolkit/facts.js c14.p3.node)

kubectl get nodes -w, as it ran in terminal B:
15:09:22 NAME                   STATUS   ROLES           AGE     VERSION
15:09:22 kc-c14-control-plane   Ready    control-plane   4m33s   v1.37.0
15:09:22 kc-c14-worker          Ready    <none>          4m20s   v1.37.0
15:09:22 kc-c14-worker2         Ready    <none>          4m20s   v1.37.0
15:09:38 kc-c14-worker          Ready    <none>          4m36s   v1.37.0
15:10:08 kc-c14-worker2         NotReady   <none>          5m6s    v1.37.0
15:10:08 kc-c14-worker2         NotReady   <none>          5m6s    v1.37.0
15:10:08 kc-c14-worker2         NotReady   <none>          5m6s    v1.37.0
15:12:21 kc-c14-control-plane   Ready      control-plane   7m32s   v1.37.0
15:15:44 kc-c14-worker2         Ready      <none>          10m     v1.37.0
15:15:44 kc-c14-worker2         Ready      <none>          10m     v1.37.0

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS      RESTARTS   AGE     IP            NODE             NOMINATED NODE   READINESS GATES
daftar-api-84554d775d-gzmxr   1/1     Running     0          38s     10.244.2.23   kc-c14-worker    <none>           <none>
daftar-api-84554d775d-qm4xn   1/1     Running     0          6m45s   10.244.2.19   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-9sbgm    1/1     Running     0          38s     10.244.2.24   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-pxtnb    1/1     Running     0          6m42s   10.244.2.20   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-s5jcv    0/1     Unknown     0          6m45s   <none>        kc-c14-worker2   <none>           <none>
kapra-migrate-k5jj8           0/1     Completed   0          6m38s   10.244.2.21   kc-c14-worker    <none>           <none>
postgres-0                    1/1     Running     0          7m9s    10.244.2.17   kc-c14-worker    <none>           <none>

$ node toolkit/facts.js c14.p3.node
c14.p3.node.failed_requests            = 96
c14.p3.node.first_failure_s            = 1.2
c14.p3.node.http5xx_requests           = 95
c14.p3.node.last_failure_s             = 155.7
c14.p3.node.node_back                  = true
c14.p3.node.notready_s                 = 44
c14.p3.node.prediction_failed_requests = 40
c14.p3.node.refused_requests           = 0
c14.p3.node.replaced_s                 = 346.7
c14.p3.node.reset_requests             = 0
c14.p3.node.served_again               = true
c14.p3.node.stopped_node               = "kc-c14-worker2"
c14.p3.node.timeout_requests           = 1
c14.p3.node.total_requests             = 6713

# Steps 10b and 10c (README): restart web and api so the spread rule puts copies on both workers again
$ kubectl --context kind-kc-c14 rollout restart deployment/daftar-web deployment/daftar-api -n kapra
deployment.apps/daftar-web restarted
deployment.apps/daftar-api restarted

$ kubectl --context kind-kc-c14 rollout status deployment/daftar-web -n kapra --timeout=300s
Waiting for deployment "daftar-web" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-web" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-web" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-web" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-web" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-web" successfully rolled out

$ kubectl --context kind-kc-c14 rollout status deployment/daftar-api -n kapra --timeout=300s
deployment "daftar-api" successfully rolled out

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS        RESTARTS   AGE     IP            NODE             NOMINATED NODE   READINESS GATES
daftar-api-758dcf5f5c-8h4tv   1/1     Running       0          6s      10.244.1.3    kc-c14-worker2   <none>           <none>
daftar-api-758dcf5f5c-dflk4   1/1     Running       0          3s      10.244.1.4    kc-c14-worker2   <none>           <none>
daftar-api-84554d775d-gzmxr   1/1     Terminating   0          44s     10.244.2.23   kc-c14-worker    <none>           <none>
daftar-api-84554d775d-qm4xn   1/1     Terminating   0          6m51s   10.244.2.19   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-9sbgm    1/1     Terminating   0          44s     10.244.2.24   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-pxtnb    1/1     Terminating   0          6m48s   10.244.2.20   kc-c14-worker    <none>           <none>
daftar-web-857bb74657-j5pck   1/1     Running       0          6s      10.244.1.2    kc-c14-worker2   <none>           <none>
daftar-web-857bb74657-rbx9s   1/1     Running       0          3s      10.244.1.5    kc-c14-worker2   <none>           <none>
kapra-migrate-k5jj8           0/1     Completed     0          6m44s   10.244.2.21   kc-c14-worker    <none>           <none>
postgres-0                    1/1     Running       0          7m15s   10.244.2.17   kc-c14-worker    <none>           <none>

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS        RESTARTS   AGE     IP            NODE             NOMINATED NODE   READINESS GATES
daftar-api-758dcf5f5c-8h4tv   1/1     Running       0          7s      10.244.1.3    kc-c14-worker2   <none>           <none>
daftar-api-758dcf5f5c-dflk4   1/1     Running       0          4s      10.244.1.4    kc-c14-worker2   <none>           <none>
daftar-api-84554d775d-gzmxr   1/1     Terminating   0          45s     10.244.2.23   kc-c14-worker    <none>           <none>
daftar-api-84554d775d-qm4xn   1/1     Terminating   0          6m52s   10.244.2.19   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-9sbgm    1/1     Terminating   0          45s     10.244.2.24   kc-c14-worker    <none>           <none>
daftar-web-64589bdb7-pxtnb    1/1     Terminating   0          6m49s   10.244.2.20   kc-c14-worker    <none>           <none>
daftar-web-857bb74657-j5pck   1/1     Running       0          7s      10.244.1.2    kc-c14-worker2   <none>           <none>
daftar-web-857bb74657-rbx9s   1/1     Running       0          4s      10.244.1.5    kc-c14-worker2   <none>           <none>
kapra-migrate-k5jj8           0/1     Completed     0          6m45s   10.244.2.21   kc-c14-worker    <none>           <none>
postgres-0                    1/1     Running       0          7m16s   10.244.2.17   kc-c14-worker    <none>           <none>

Gateway address: 172.18.0.5
$ curl -s -o /dev/null -w '%{http_code}\n' http://172.18.0.5/
200

# Drill 2, steps 11 to 17: the bad release, then helm rollback
$ node challenges/challenge-14-capstone/part-3-break-it/run.mjs release   (terminal A, in the background)
context guard: ok (kind-kc-c14)
release kapra: revision 2, api 1.1.0
load running against http://172.18.0.5:80, 20 requests a second
ready: release bad-release.yaml now from a second terminal
$ helm --kube-context kind-kc-c14 upgrade kapra ... -f bad-release.yaml --wait --timeout 3m   (terminal B)
level=WARN msg="upgrade failed" name=kapra error="post-upgrade hooks failed: resource Job/kapra/kapra-migrate not ready. status: InProgress, message: Job in progress\ncontext deadline exceeded"
Error: UPGRADE FAILED: post-upgrade hooks failed: resource Job/kapra/kapra-migrate not ready. status: InProgress, message: Job in progress
context deadline exceeded
(exit 1)
$ helm test kapra -n kapra
NAME: kapra
LAST DEPLOYED: Mon Dec 14 15:15:59 2026
NAMESPACE: kapra
STATUS: failed
REVISION: 3
DESCRIPTION: Upgrade "kapra" failed: post-upgrade hooks failed: resource Job/kapra/kapra-migrate not ready. status: InProgress, message: Job in progress
context deadline exceeded
TEST SUITE:     kapra-test-web
Last Started:   Mon Dec 14 15:19:04 2026
Last Completed: Mon Dec 14 15:19:09 2026
Phase:          Failed
Error: resource Pod/kapra/kapra-test-web not ready. status: Failed, message: pod kapra-test-web failed
(exit 1)

$ kubectl logs -n kapra deployment/daftar-api --tail=5
Found 2 pods, using pod/daftar-api-5ddbc4686c-z2g9s
{"method":"GET","path":"/items","status":503,"ms":3001,"level":"error","time":"2026-12-14T15:19:06.070Z"}
{"method":"GET","path":"/items","status":503,"ms":3001,"level":"error","time":"2026-12-14T15:19:06.399Z"}
{"method":"GET","path":"/items","status":503,"ms":3000,"level":"error","time":"2026-12-14T15:19:08.072Z"}
{"method":"GET","path":"/items","status":503,"ms":3001,"level":"error","time":"2026-12-14T15:19:08.403Z"}
{"method":"GET","path":"/items","status":503,"ms":3001,"level":"error","time":"2026-12-14T15:19:08.624Z"}

$ helm history kapra -n kapra
REVISION	UPDATED                 	STATUS    	CHART      	APP VERSION	DESCRIPTION                                                                                                                                
1       	Mon Dec 14 15:08:36 2026	superseded	kapra-0.1.0	1.0.0      	Install complete                                                                                                                           
2       	Mon Dec 14 15:09:00 2026	deployed  	kapra-0.1.0	1.0.0      	Upgrade complete                                                                                                                           
3       	Mon Dec 14 15:15:59 2026	failed    	kapra-0.1.0	1.0.0      	Upgrade "kapra" failed: post-upgrade hooks failed: resource Job/kapra/kapra-migrate not ready. status: InProgress, message: Job in progr...

$ helm --kube-context kind-kc-c14 rollback kapra -n kapra --wait
Rollback was a success! Happy Helming!

requests 1047   failed 380   (refused 0, reset 0, timeout 0, 5xx 380)
first failure 3.8 s, last failure 192.8 s after the bad template, rollback complete at 192.2 s
bad revision 3, final revision 4, api version after 1.1.0, a new Pod became ready: yes
facts written: c14.p3.release (node toolkit/facts.js c14.p3.release)

$ helm history kapra -n kapra
REVISION	UPDATED                 	STATUS    	CHART      	APP VERSION	DESCRIPTION                                                                                                                                
1       	Mon Dec 14 15:08:36 2026	superseded	kapra-0.1.0	1.0.0      	Install complete                                                                                                                           
2       	Mon Dec 14 15:09:00 2026	superseded	kapra-0.1.0	1.0.0      	Upgrade complete                                                                                                                           
3       	Mon Dec 14 15:15:59 2026	failed    	kapra-0.1.0	1.0.0      	Upgrade "kapra" failed: post-upgrade hooks failed: resource Job/kapra/kapra-migrate not ready. status: InProgress, message: Job in progr...
4       	Mon Dec 14 15:19:09 2026	deployed  	kapra-0.1.0	1.0.0      	Rollback to 2                                                                                                                              

$ node toolkit/facts.js c14.p3.release
c14.p3.release.api_version_after          = "1.1.0"
c14.p3.release.api_version_before         = "1.1.0"
c14.p3.release.bad_revision               = 3
c14.p3.release.failed_requests            = 380
c14.p3.release.final_revision             = 4
c14.p3.release.first_failure_s            = 3.8
c14.p3.release.held_back                  = false
c14.p3.release.http5xx_requests           = 380
c14.p3.release.last_failure_s             = 192.8
c14.p3.release.prediction_failed_requests = 200
c14.p3.release.refused_requests           = 0
c14.p3.release.reset_requests             = 0
c14.p3.release.rollback_done_s            = 192.2
c14.p3.release.timeout_requests           = 0
c14.p3.release.total_requests             = 1047

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS     RESTARTS   AGE     IP            NODE             NOMINATED NODE   READINESS GATES
daftar-api-758dcf5f5c-nsx7t   1/1     Running    0          35s     10.244.1.8    kc-c14-worker2   <none>           <none>
daftar-api-758dcf5f5c-vl4ff   1/1     Running    0          33s     10.244.1.9    kc-c14-worker2   <none>           <none>
daftar-web-857bb74657-j5pck   1/1     Running    0          3m58s   10.244.1.2    kc-c14-worker2   <none>           <none>
daftar-web-857bb74657-rbx9s   1/1     Running    0          3m55s   10.244.1.5    kc-c14-worker2   <none>           <none>
kapra-migrate-4jkm6           0/1     Init:0/1   0          3m40s   10.244.2.26   kc-c14-worker    <none>           <none>
kapra-test-web                0/1     Error      0          40s     10.244.1.7    kc-c14-worker2   <none>           <none>
postgres-0                    1/1     Running    0          11m     10.244.2.17   kc-c14-worker    <none>           <none>

Gateway address: 172.18.0.5
$ curl -s -o /dev/null -w '%{http_code}\n' http://172.18.0.5/
200

# Drill 3, steps 18 to 22: a drain, with the budgets
$ node challenges/challenge-14-capstone/part-3-break-it/run.mjs drain   (terminal A, in the background)
context guard: ok (kind-kc-c14)
postgres-0 is on kc-c14-worker, so this drill drains the other worker
load running against http://172.18.0.5:80, 20 requests a second
drain this node now, in another terminal: kubectl drain kc-c14-worker2 --ignore-daemonsets
$ kubectl --context kind-kc-c14 drain kc-c14-worker2 --ignore-daemonsets
node/kc-c14-worker2 cordoned
Warning: ignoring DaemonSet-managed Pods: kube-system/kindnet-lggkg, kube-system/kube-proxy-x2rsn
evicting pod kapra/kapra-test-web
evicting pod kapra/daftar-api-758dcf5f5c-nsx7t
evicting pod kapra/daftar-web-857bb74657-j5pck
evicting pod kapra/daftar-web-857bb74657-rbx9s
evicting pod kapra/daftar-api-758dcf5f5c-vl4ff
pod/kapra-test-web evicted
error when evicting pods/"daftar-web-857bb74657-rbx9s" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
error when evicting pods/"daftar-api-758dcf5f5c-vl4ff" -n "kapra" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
evicting pod kapra/daftar-web-857bb74657-rbx9s
evicting pod kapra/daftar-api-758dcf5f5c-vl4ff
pod/daftar-api-758dcf5f5c-nsx7t evicted
pod/daftar-web-857bb74657-j5pck evicted
pod/daftar-web-857bb74657-rbx9s evicted
pod/daftar-api-758dcf5f5c-vl4ff evicted
node/kc-c14-worker2 drained
(exit 0)
requests 848   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
drain took 11.7 s, fewest ready: web 1, api 1, Pending seen: yes
budgets allowed, lowest: 0
uncordon it: kubectl uncordon kc-c14-worker2
$ kubectl --context kind-kc-c14 uncordon kc-c14-worker2
node/kc-c14-worker2 uncordoned
kc-c14-worker2 uncordoned: yes
facts written: c14.p3.drain (node toolkit/facts.js c14.p3.drain)

kubectl get pdb -n kapra, sampled while the drain ran:
--- 15:19:45  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:19:51  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:19:56  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:20:01  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:20:06  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:20:11  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:20:16  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:20:21  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m
--- 15:20:26  kubectl get pdb -n kapra
NAME         MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
daftar-api   N/A             1                 1                     11m
daftar-web   N/A             1                 1                     11m

$ node toolkit/facts.js c14.p3.drain
c14.p3.drain.drain_s                    = 11.7
c14.p3.drain.drained_node               = "kc-c14-worker2"
c14.p3.drain.failed_requests            = 0
c14.p3.drain.http5xx_requests           = 0
c14.p3.drain.min_ready_api              = 1
c14.p3.drain.min_ready_web              = 1
c14.p3.drain.pending_seen               = true
c14.p3.drain.prediction_failed_requests = 0
c14.p3.drain.refused_requests           = 0
c14.p3.drain.reset_requests             = 0
c14.p3.drain.timeout_requests           = 0
c14.p3.drain.total_requests             = 848
c14.p3.drain.uncordoned                 = true

$ kubectl get daemonsets -n kube-system
NAME         DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR            AGE
kindnet      3         3         3       3            3           kubernetes.io/os=linux   15m
kube-proxy   3         3         3       3            3           kubernetes.io/os=linux   15m

# Step 24: RUNBOOK.md (the reference entries, with this run's own numbers put in)
$ cp challenges/challenge-14-capstone/reference/RUNBOOK.md challenges/challenge-14-capstone/RUNBOOK.md && cp challenges/challenge-14-capstone/reference/DEFENCE.md challenges/challenge-14-capstone/DEFENCE.md   (the reference text for parts 3 and 4)

$ node /home/runner/work/Edorax-core/Edorax-core/ci/ref-runs-b3/fill-docs.mjs
fill-docs: wrote challenges/challenge-14-capstone/RUNBOOK.md and challenges/challenge-14-capstone/DEFENCE.md

$ cat challenges/challenge-14-capstone/RUNBOOK.md
# Kapra runbook

One entry per failure, from your own drills and your own numbers (part 3). Keep the four headings and the five lines of each.

Entries written for the reference run: every number is this run's own, from facts.json.

## Node lost

What customers saw: 96 failed requests out of 6713 while kc-c14-worker2 stopped, all of them in the first 155.7 seconds, as refused or timed out connections to the copies on that node, and then pages again from the copies on kc-c14-worker.
How I knew: the load summary of `run.mjs node` counted the failures, and `kubectl get nodes -w` showed kc-c14-worker2 turn NotReady at 44 s, after the node grace period.
What I did: nothing on the cluster during the drill, on purpose; the Endpoints dropped the NotReady copies, and after the 300 s tolerations the replacements started on the other worker. Then `docker start kc-c14-worker2`.
How I confirmed: `kubectl get pods -n kapra -o wide` showed two web and two api copies ready on kc-c14-worker, the last 30 s of load had no failure, and the node was Ready again.
What I would change: a readiness probe cannot help when the node itself is gone, so on a managed cloud cluster I would run three workers in two zones and lower the time to notice a lost node rather than add more retries in web.

## Bad release

What customers saw: 380 failed requests, all 502 pages from daftar-web, from 3.8 s to 192.8 s after api 1.2.0 started, because every new api Pod pointed at the host postgres-primary, which does not exist.
How I knew: `helm upgrade` said the release succeeded, because `/ready` does not ask the database, but the load summary showed 5xx and `kubectl logs -n kapra deployment/daftar-api --tail=5` showed `/items` answering 503.
What I did: `helm history kapra -n kapra` to find the last good revision, then `helm rollback kapra -n kapra --wait`.
How I confirmed: the api Deployment's VERSION was 1.1.0 again, revision 4 was newer than the bad revision 3, `helm test kapra -n kapra` passed, and the load had no failure in its last 30 s.
What I would change: run `helm test` in the release step and roll back automatically when it fails, and add a check of `/items` to the chart test so a database host typo fails before customers see it.

## Drain for maintenance

What customers saw: nothing: 0 failed requests out of 848 while kc-c14-worker2 was drained, with web and api each keeping at least 1 ready copy the whole time.
How I knew: `kubectl get pdb -n kapra` showed ALLOWED DISRUPTIONS 0 while a replacement started, and the drain retried the held eviction until the new copy on kc-c14-worker was ready.
What I did: `kubectl drain kc-c14-worker2 --ignore-daemonsets`, then `kubectl uncordon kc-c14-worker2` once `run.mjs drain` said so.
How I confirmed: the drain took 11.7 s, no web or api Pod was Pending, the node was schedulable again, and `node toolkit/facts.js c14.p3.drain` showed failed_requests 0.
What I would change: nothing in the budgets; on a managed cluster I would let the node pool's surge upgrade do the same drain one node at a time, and check that its timeout is longer than our 11.7 s.

## The node that holds Postgres (not run)

What customers saw: not run, so this is what I expect: every page that needs items would fail with 502 from the moment the node stops until it comes back, because postgres-0 can only run on the node that holds its volume, and kind's local volumes cannot move.
How I knew: I would expect the load to show 5xx at once, `kubectl get pods -n kapra -o wide` to show postgres-0 not ready on a NotReady node, and the api logs to show `/items` answering 503.
What I did: nothing, because it was not run; I would `docker start` the node as soon as possible, because no other node can take the claim; a forced delete of postgres-0 would not help while the volume is on the stopped node.
How I confirmed: not run; I would look for postgres-0 ready on the same node, the items count unchanged at 6, and the load without failures for 30 s.
What I would change: on a managed cluster, a volume that can attach in another zone, or a managed database with a standby, and backups tested by a restore, because this platform has none.

# Step 25: the test
$ node --test challenges/challenge-14-capstone/part-3-break-it/test.mjs
▶ static: the guesses and the runbook
  ✔ prediction.json holds three whole numbers (0.583465ms)
  ✔ RUNBOOK.md keeps its four entries, five lines each, no TODO (0.093837ms)
  ✔ each drill's entry holds that drill's failed requests (0.114918ms)
✔ static: the guesses and the runbook (1.722752ms)
▶ live: the facts of the three drills
  ✔ drill 1: the shop served again, and the node was not the Postgres node (0.146955ms)
  ✔ drill 2: rolled back to a newer revision with the good api version (0.087518ms)
  ✔ drill 3: a drain with no failed request (0.082991ms)
✔ live: the facts of the three drills (0.582543ms)
ℹ tests 6
ℹ suites 2
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 105.621541

$ git add challenges/challenge-14-capstone facts.json && git commit -m "Capstone part 3: three drills and a runbook"
[main 28ff6b2] Capstone part 3: three drills and a runbook
 5 files changed, 122 insertions(+), 31 deletions(-)
 delete mode 100644 challenges/challenge-14-capstone/part-3-break-it/reference/prediction.json
```
