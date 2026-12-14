# Challenge 10, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the one-line fixes of `reference/cases/` and the model `notes.md`. `kubectl debug -i` has no terminal on a runner, so the ephemeral container's `nslookup` printed nothing to the log (the test reads the lookup from `run.mjs`, which passes); the node debug Pod listed `/host/var/log/pods` and was deleted before the record.

Key numbers: before the fixes case 06 was `OOMKilled`, case 07 `CrashLoopBackOff` (1 new restart in the 60 s window), case 08 `Running 0/1`, case 09 `Running 1/1` with **0** endpoints, case 10 with a failing lookup. After the fixes all five are `Running 1/1`, no new restarts for 06 and 07, **2** endpoints for 09, DNS answers for 10, `debug_pods_left` 0, `fixed: 5 of 5`. The test passes.

```text
Part 2: five that run but are wrong
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs
▶ case files
  ✖ cases/case-06.yaml (4.3882ms)
  ✖ cases/case-07.yaml (2.631039ms)
  ✖ cases/case-08.yaml (1.117398ms)
  ✖ cases/case-09.yaml (1.180564ms)
  ✖ cases/case-10.yaml (1.992506ms)
  ✔ every container still sets requests and limits (2.620284ms)
  ✔ nothing but the one line of each fault changed (3.777038ms)
✖ case files (19.51024ms)
✖ notes.md has three lines of evidence for each case (1.372665ms)
▶ facts from run.mjs
  ✖ the first status of every case was recorded before the fix (0.619788ms)
  ✖ the memory and liveness cases no longer restart (0.33178ms)
  ✖ the Service in c10-09 has both Pods as endpoints (0.247643ms)
  ✖ the stock worker in c10-10 finds names (0.207347ms)
  ✖ no node debug Pod is left (0.147516ms)
  ✖ all five are fixed (0.146153ms)
✖ facts from run.mjs (2.186757ms)
ℹ tests 14
ℹ suites 2
ℹ pass 2
ℹ fail 12
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 158.501953

✖ failing tests:

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:26:3
✖ cases/case-06.yaml (4.3882ms)
  AssertionError [ERR_ASSERTION]: case 06: the limit is below what the process holds once its cache is loaded
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:32:12)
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

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:35:3
✖ cases/case-07.yaml (2.631039ms)
  AssertionError [ERR_ASSERTION]: case 07: the liveness probe asks a port the app does not listen on
  
  8081 !== 8080
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:40:12)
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
    actual: 8081,
    expected: 8080,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:43:3
✖ cases/case-08.yaml (1.117398ms)
  AssertionError [ERR_ASSERTION]: case 08: the readiness probe asks a path the app does not serve
  + actual - expected
  
  + '/healthz'
  - '/ready'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:46:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '/healthz',
    expected: '/ready',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:49:3
✖ cases/case-09.yaml (1.180564ms)
  AssertionError [ERR_ASSERTION]: case 09: the Service selects a label value no Pod has
  + actual - expected
  
  + 'daftar-api'
  - 'daftar-ap'
              ^
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:58:14)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'daftar-api',
    expected: 'daftar-ap',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:62:3
✖ cases/case-10.yaml (1.992506ms)
  AssertionError [ERR_ASSERTION]: case 10: the DNS allow rule points at a namespace that does not exist
  + actual - expected
  
  + 'kube-dns'
  - 'kube-system'
          ^
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:71:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'kube-dns',
    expected: 'kube-system',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:145:1
✖ notes.md has three lines of evidence for each case (1.372665ms)
  AssertionError [ERR_ASSERTION]: notes.md, case-06: the Symptom line still says TODO
  notes.md, case-06: the Evidence line still says TODO
  notes.md, case-06: the Fix line still says TODO
  notes.md, case-07: the Symptom line still says TODO
  notes.md, case-07: the Evidence line still says TODO
  notes.md, case-07: the Fix line still says TODO
  notes.md, case-08: the Symptom line still says TODO
  notes.md, case-08: the Evidence line still says TODO
  notes.md, case-08: the Fix line still says TODO
  notes.md, case-09: the Symptom line still says TODO
  notes.md, case-09: the Evidence line still says TODO
  notes.md, case-09: the Fix line still says TODO
  notes.md, case-10: the Symptom line still says TODO
  notes.md, case-10: the Evidence line still says TODO
  notes.md, case-10: the Fix line still says TODO
  + actual - expected
  
  + [
  +   'notes.md, case-06: the Symptom line still says TODO',
  +   'notes.md, case-06: the Evidence line still says TODO',
  +   'notes.md, case-06: the Fix line still says TODO',
  +   'notes.md, case-07: the Symptom line still says TODO',
  +   'notes.md, case-07: the Evidence line still says TODO',
  +   'notes.md, case-07: the Fix line still says TODO',
  +   'notes.md, case-08: the Symptom line still says TODO',
  +   'notes.md, case-08: the Evidence line still says TODO',
  +   'notes.md, case-08: the Fix line still says TODO',
  +   'notes.md, case-09: the Symptom line still says TODO',
  +   'notes.md, case-09: the Evidence line still says TODO',
  +   'notes.md, case-09: the Fix line still says TODO',
  +   'notes.md, case-10: the Symptom line still says TODO',
  +   'notes.md, case-10: the Evidence line still says TODO',
  +   'notes.md, case-10: the Fix line still says TODO'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:148:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Suite.postRun (node:internal/test_runner/test:1542:19)
      at Suite.run (node:internal/test_runner/test:1921:10)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'notes.md, case-06: the Symptom line still says TODO', 'notes.md, case-06: the Evidence line still says TODO', 'notes.md, case-06: the Fix line still says TODO', 'notes.md, case-07: the Symptom line still says TODO', 'notes.md, case-07: the Evidence line still says TODO', 'notes.md, case-07: the Fix line still says TODO', 'notes.md, case-08: the Symptom line still says TODO', 'notes.md, case-08: the Evidence line still says TODO', 'notes.md, case-08: the Fix line still says TODO', 'notes.md, case-09: the Symptom line still says TODO', 'notes.md, case-09: the Evidence line still says TODO', 'notes.md, case-09: the Fix line still says TODO', 'notes.md, case-10: the Symptom line still says TODO', 'notes.md, case-10: the Evidence line still says TODO', 'notes.md, case-10: the Fix line still says TODO' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:158:3
✖ the first status of every case was recorded before the fix (0.619788ms)
  AssertionError [ERR_ASSERTION]: c10.p2.c06_first_status is missing: run node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs on the starter file (git restore it and apply it first)
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:154:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:159:53)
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

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:162:3
✖ the memory and liveness cases no longer restart (0.33178ms)
  AssertionError [ERR_ASSERTION]: c10.p2.c06_new_restarts is missing: run node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:154:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:164:17)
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

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:169:3
✖ the Service in c10-09 has both Pods as endpoints (0.247643ms)
  AssertionError [ERR_ASSERTION]: c10.p2.c09_endpoints_count is missing: run node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:154:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:170:15)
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

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:174:3
✖ the stock worker in c10-10 finds names (0.207347ms)
  AssertionError [ERR_ASSERTION]: c10.p2.c10_dns_ok is missing: run node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:154:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:175:15)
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

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:179:3
✖ no node debug Pod is left (0.147516ms)
  AssertionError [ERR_ASSERTION]: c10.p2.debug_pods_left is missing: run node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:154:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:180:15)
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

test at challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:184:3
✖ all five are fixed (0.146153ms)
  AssertionError [ERR_ASSERTION]: c10.p2.fixed_count is missing: run node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:154:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs:185:15)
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

# Step 2: apply the five starter cases
$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/
namespace/c10-06 created
deployment.apps/cache-warmer created
namespace/c10-07 created
deployment.apps/daftar-api created
namespace/c10-08 created
deployment.apps/daftar-api created
service/daftar-api created
namespace/c10-09 created
deployment.apps/daftar-api created
service/daftar-api created
namespace/c10-10 created
deployment.apps/stock-sync created
networkpolicy.networking.k8s.io/default-deny-egress created
networkpolicy.networking.k8s.io/allow-dns created

# Step 3: run.mjs waits until each Pod is 90 s old, then counts restarts for 60 s
$ node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs
context guard: ok (kind-kc-c10)
c10-06: waiting 30 s more, so the newest Pod is 90 s old
c10-06: waiting 30 s more, so the newest Pod is 90 s old
c10-06: waiting 30 s more, so the newest Pod is 90 s old
counting restarts of 06 and 07 for 60 s
case-06              OOMKilled 0/1             new restarts 0     (first: OOMKilled 0/1)
case-07              CrashLoopBackOff 0/1      new restarts 1     (first: CrashLoopBackOff 0/1)
case-08              Running 0/1                                  (first: Running 0/1)
case-09              Running 1/1               endpoints 0        (first: Running 1/1)
case-10              Running 1/1               dns failed         (first: Running 1/1)
node-debugger Pods left in default: 0
first statuses saved to facts.json (5 of 5)
fixed: 0 of 5
facts written: c10.p2 (node toolkit/facts.js c10.p2)

# Steps 4 to 10: pods, describe (Last State), events, EndpointSlices, selectors, labels, logs
# ---- c10-06
$ kubectl get pods -n c10-06 --show-labels
NAME                            READY   STATUS             RESTARTS      AGE     LABELS
cache-warmer-74546cf7c9-t9dsl   0/1     CrashLoopBackOff   4 (66s ago)   2m37s   app=cache-warmer,kc.challenge=10,pod-template-hash=74546cf7c9

$ kubectl describe pod -n c10-06 | grep -E 'Last State|Reason|Exit Code|Restart Count|Liveness|Readiness|Warning|Events' | head -n 20
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
    Restart Count:  4
Events:
  Type     Reason     Age                  From               Message
  Warning  BackOff    1s (x6 over 2m34s)   kubelet            spec.containers{cache-warmer}: Back-off restarting failed container cache-warmer in pod cache-warmer-74546cf7c9-t9dsl_c10-06(31c3ded0-069c-4da9-867e-a4172ec7f839)

$ kubectl events -n c10-06
LAST SEEN             TYPE      REASON              OBJECT                               MESSAGE
2m37s                 Normal    Scheduled           Pod/cache-warmer-74546cf7c9-t9dsl    Successfully assigned c10-06/cache-warmer-74546cf7c9-t9dsl to kc-c10-control-plane
2m37s                 Normal    SuccessfulCreate    ReplicaSet/cache-warmer-74546cf7c9   Created pod: cache-warmer-74546cf7c9-t9dsl
2m37s                 Normal    ScalingReplicaSet   Deployment/cache-warmer              Scaled up replica set cache-warmer-74546cf7c9 from 0 to 1
67s (x5 over 2m37s)   Normal    Pulled              Pod/cache-warmer-74546cf7c9-t9dsl    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
67s (x5 over 2m36s)   Normal    Created             Pod/cache-warmer-74546cf7c9-t9dsl    Container created
66s (x5 over 2m36s)   Normal    Started             Pod/cache-warmer-74546cf7c9-t9dsl    Container started
1s (x6 over 2m34s)    Warning   BackOff             Pod/cache-warmer-74546cf7c9-t9dsl    Back-off restarting failed container cache-warmer in pod cache-warmer-74546cf7c9-t9dsl_c10-06(31c3ded0-069c-4da9-867e-a4172ec7f839)

$ kubectl logs -n c10-06 deploy/$(kubectl get deploy -n c10-06 -o jsonpath='{.items[0].metadata.name}') --tail 6

# ---- c10-07
$ kubectl get pods -n c10-07 --show-labels
NAME                         READY   STATUS             RESTARTS     AGE     LABELS
daftar-api-89644cbc8-w77tp   0/1     CrashLoopBackOff   4 (8s ago)   2m38s   app=daftar-api,kc.challenge=10,pod-template-hash=89644cbc8

$ kubectl describe pod -n c10-07 | grep -E 'Last State|Reason|Exit Code|Restart Count|Liveness|Readiness|Warning|Events' | head -n 20
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       Completed
      Exit Code:    0
    Restart Count:  4
    Liveness:     http-get http://:8081/health delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Readiness:    http-get http://:8080/ready delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
Events:
  Type     Reason     Age                  From               Message
  Warning  Unhealthy  38s (x6 over 2m36s)  kubelet            spec.containers{daftar-api}: Readiness probe failed: Get "http://10.244.0.15:8080/ready": dial tcp 10.244.0.15:8080: connect: connection refused
  Warning  Unhealthy  8s (x15 over 2m28s)  kubelet            spec.containers{daftar-api}: Liveness probe failed: Get "http://10.244.0.15:8081/health": dial tcp 10.244.0.15:8081: connect: connection refused
  Warning  BackOff    7s (x3 over 8s)      kubelet            spec.containers{daftar-api}: Back-off restarting failed container daftar-api in pod daftar-api-89644cbc8-w77tp_c10-07(d0e663e3-aaa4-4bcf-9d08-4775c3a4ec57)

$ kubectl events -n c10-07
LAST SEEN             TYPE      REASON              OBJECT                            MESSAGE
2m38s                 Normal    Scheduled           Pod/daftar-api-89644cbc8-w77tp    Successfully assigned c10-07/daftar-api-89644cbc8-w77tp to kc-c10-control-plane
2m38s                 Normal    SuccessfulCreate    ReplicaSet/daftar-api-89644cbc8   Created pod: daftar-api-89644cbc8-w77tp
2m38s                 Normal    ScalingReplicaSet   Deployment/daftar-api             Scaled up replica set daftar-api-89644cbc8 from 0 to 1
38s (x5 over 2m37s)   Normal    Pulled              Pod/daftar-api-89644cbc8-w77tp    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
38s (x5 over 2m37s)   Normal    Created             Pod/daftar-api-89644cbc8-w77tp    Container created
38s (x5 over 2m37s)   Normal    Started             Pod/daftar-api-89644cbc8-w77tp    Container started
38s (x6 over 2m36s)   Warning   Unhealthy           Pod/daftar-api-89644cbc8-w77tp    Readiness probe failed: Get "http://10.244.0.15:8080/ready": dial tcp 10.244.0.15:8080: connect: connection refused
8s (x15 over 2m28s)   Warning   Unhealthy           Pod/daftar-api-89644cbc8-w77tp    Liveness probe failed: Get "http://10.244.0.15:8081/health": dial tcp 10.244.0.15:8081: connect: connection refused
8s (x5 over 2m8s)     Normal    Killing             Pod/daftar-api-89644cbc8-w77tp    Container daftar-api failed liveness probe, will be restarted
7s (x3 over 8s)       Warning   BackOff             Pod/daftar-api-89644cbc8-w77tp    Back-off restarting failed container daftar-api in pod daftar-api-89644cbc8-w77tp_c10-07(d0e663e3-aaa4-4bcf-9d08-4775c3a4ec57)

$ kubectl logs -n c10-07 deploy/$(kubectl get deploy -n c10-07 -o jsonpath='{.items[0].metadata.name}') --tail 6
{"msg":"config read at start","configFile":"/etc/daftar/config.json","loaded":false,"level":"info","time":"2026-12-14T11:13:41.167Z"}
{"msg":"listening","port":8080,"version":"1.0.0","warmupMs":0,"drainMs":500,"pid":1,"level":"info","time":"2026-12-14T11:13:41.181Z"}
{"msg":"SIGTERM received, draining","inflight":0,"drainMs":500,"level":"info","time":"2026-12-14T11:14:10.631Z"}
{"msg":"drained, exiting","inflight":0,"level":"info","time":"2026-12-14T11:14:10.633Z"}

# ---- c10-08
$ kubectl get pods -n c10-08 --show-labels
NAME                          READY   STATUS    RESTARTS   AGE     LABELS
daftar-api-569864cd7f-6hkwc   0/1     Running   0          2m38s   app=daftar-api,kc.challenge=10,pod-template-hash=569864cd7f

$ kubectl describe pod -n c10-08 | grep -E 'Last State|Reason|Exit Code|Restart Count|Liveness|Readiness|Warning|Events' | head -n 20
    Restart Count:  0
    Readiness:    http-get http://:8080/healthz delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
Events:
  Type     Reason     Age                    From               Message
  Warning  Unhealthy  2m36s (x2 over 2m36s)  kubelet            spec.containers{daftar-api}: Readiness probe failed: Get "http://10.244.0.16:8080/healthz": dial tcp 10.244.0.16:8080: connect: connection refused
  Warning  Unhealthy  1s (x17 over 2m26s)    kubelet            spec.containers{daftar-api}: Readiness probe failed: HTTP probe failed with statuscode: 404

$ kubectl events -n c10-08
LAST SEEN               TYPE      REASON              OBJECT                             MESSAGE
2m38s                   Normal    Scheduled           Pod/daftar-api-569864cd7f-6hkwc    Successfully assigned c10-08/daftar-api-569864cd7f-6hkwc to kc-c10-control-plane
2m38s                   Normal    SuccessfulCreate    ReplicaSet/daftar-api-569864cd7f   Created pod: daftar-api-569864cd7f-6hkwc
2m38s                   Normal    ScalingReplicaSet   Deployment/daftar-api              Scaled up replica set daftar-api-569864cd7f from 0 to 1
2m37s                   Normal    Pulled              Pod/daftar-api-569864cd7f-6hkwc    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
2m37s                   Normal    Created             Pod/daftar-api-569864cd7f-6hkwc    Container created
2m37s                   Normal    Started             Pod/daftar-api-569864cd7f-6hkwc    Container started
2m36s (x2 over 2m36s)   Warning   Unhealthy           Pod/daftar-api-569864cd7f-6hkwc    Readiness probe failed: Get "http://10.244.0.16:8080/healthz": dial tcp 10.244.0.16:8080: connect: connection refused
1s (x17 over 2m26s)     Warning   Unhealthy           Pod/daftar-api-569864cd7f-6hkwc    Readiness probe failed: HTTP probe failed with statuscode: 404

$ kubectl logs -n c10-08 deploy/$(kubectl get deploy -n c10-08 -o jsonpath='{.items[0].metadata.name}') --tail 6
{"method":"GET","path":"/healthz","status":404,"ms":1,"level":"warn","time":"2026-12-14T11:13:32.947Z"}
{"method":"GET","path":"/healthz","status":404,"ms":1,"level":"warn","time":"2026-12-14T11:13:42.947Z"}
{"method":"GET","path":"/healthz","status":404,"ms":0,"level":"warn","time":"2026-12-14T11:13:52.947Z"}
{"method":"GET","path":"/healthz","status":404,"ms":0,"level":"warn","time":"2026-12-14T11:14:02.947Z"}
{"method":"GET","path":"/healthz","status":404,"ms":0,"level":"warn","time":"2026-12-14T11:14:12.946Z"}
{"method":"GET","path":"/healthz","status":404,"ms":0,"level":"warn","time":"2026-12-14T11:14:17.949Z"}

# ---- c10-09
$ kubectl get pods -n c10-09 --show-labels
NAME                         READY   STATUS    RESTARTS   AGE     LABELS
daftar-api-ddd7c56bd-f6l6v   1/1     Running   0          2m38s   app=daftar-api,kc.challenge=10,pod-template-hash=ddd7c56bd
daftar-api-ddd7c56bd-s7ljg   1/1     Running   0          2m38s   app=daftar-api,kc.challenge=10,pod-template-hash=ddd7c56bd

$ kubectl describe pod -n c10-09 | grep -E 'Last State|Reason|Exit Code|Restart Count|Liveness|Readiness|Warning|Events' | head -n 20
    Restart Count:  0
    Readiness:    http-get http://:8080/ready delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Restart Count:  0
    Readiness:    http-get http://:8080/ready delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3

$ kubectl events -n c10-09
LAST SEEN   TYPE      REASON              OBJECT                            MESSAGE
2m38s       Normal    SuccessfulCreate    ReplicaSet/daftar-api-ddd7c56bd   Created pod: daftar-api-ddd7c56bd-s7ljg
2m38s       Normal    ScalingReplicaSet   Deployment/daftar-api             Scaled up replica set daftar-api-ddd7c56bd from 0 to 2
2m38s       Normal    Scheduled           Pod/daftar-api-ddd7c56bd-f6l6v    Successfully assigned c10-09/daftar-api-ddd7c56bd-f6l6v to kc-c10-control-plane
2m38s       Normal    SuccessfulCreate    ReplicaSet/daftar-api-ddd7c56bd   Created pod: daftar-api-ddd7c56bd-f6l6v
2m38s       Normal    Scheduled           Pod/daftar-api-ddd7c56bd-s7ljg    Successfully assigned c10-09/daftar-api-ddd7c56bd-s7ljg to kc-c10-control-plane
2m37s       Normal    Pulled              Pod/daftar-api-ddd7c56bd-f6l6v    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
2m37s       Normal    Pulled              Pod/daftar-api-ddd7c56bd-s7ljg    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
2m37s       Normal    Created             Pod/daftar-api-ddd7c56bd-s7ljg    Container created
2m36s       Normal    Started             Pod/daftar-api-ddd7c56bd-f6l6v    Container started
2m36s       Warning   Unhealthy           Pod/daftar-api-ddd7c56bd-s7ljg    Readiness probe failed: Get "http://10.244.0.17:8080/ready": dial tcp 10.244.0.17:8080: connect: connection refused
2m36s       Normal    Started             Pod/daftar-api-ddd7c56bd-s7ljg    Container started
2m36s       Warning   Unhealthy           Pod/daftar-api-ddd7c56bd-f6l6v    Readiness probe failed: Get "http://10.244.0.18:8080/ready": dial tcp 10.244.0.18:8080: connect: connection refused
2m36s       Normal    Created             Pod/daftar-api-ddd7c56bd-f6l6v    Container created

$ kubectl logs -n c10-09 deploy/$(kubectl get deploy -n c10-09 -o jsonpath='{.items[0].metadata.name}') --tail 6
Found 2 pods, using pod/daftar-api-ddd7c56bd-f6l6v
{"msg":"config read at start","configFile":"/etc/daftar/config.json","loaded":false,"level":"info","time":"2026-12-14T11:11:42.976Z"}
{"msg":"listening","port":8080,"version":"1.0.0","warmupMs":0,"drainMs":500,"pid":1,"level":"info","time":"2026-12-14T11:11:42.981Z"}

# ---- c10-10
$ kubectl get pods -n c10-10 --show-labels
NAME                          READY   STATUS    RESTARTS   AGE     LABELS
stock-sync-547fd6997c-l6snt   1/1     Running   0          2m39s   app=stock-sync,kc.challenge=10,pod-template-hash=547fd6997c

$ kubectl describe pod -n c10-10 | grep -E 'Last State|Reason|Exit Code|Restart Count|Liveness|Readiness|Warning|Events' | head -n 20
    Restart Count:  0
Events:
  Type    Reason     Age    From               Message

$ kubectl events -n c10-10
LAST SEEN   TYPE     REASON              OBJECT                             MESSAGE
2m39s       Normal   Scheduled           Pod/stock-sync-547fd6997c-l6snt    Successfully assigned c10-10/stock-sync-547fd6997c-l6snt to kc-c10-control-plane
2m39s       Normal   SuccessfulCreate    ReplicaSet/stock-sync-547fd6997c   Created pod: stock-sync-547fd6997c-l6snt
2m39s       Normal   ScalingReplicaSet   Deployment/stock-sync              Scaled up replica set stock-sync-547fd6997c from 0 to 1
2m37s       Normal   Pulled              Pod/stock-sync-547fd6997c-l6snt    Container image "busybox:1.37.0" already present on machine and can be accessed by the pod
2m37s       Normal   Created             Pod/stock-sync-547fd6997c-l6snt    Container created
2m37s       Normal   Started             Pod/stock-sync-547fd6997c-l6snt    Container started

$ kubectl logs -n c10-10 deploy/$(kubectl get deploy -n c10-10 -o jsonpath='{.items[0].metadata.name}') --tail 6
;; connection timed out; no servers could be reached

;; connection timed out; no servers could be reached

;; connection timed out; no servers could be reached


$ kubectl get endpointslices -n c10-08 -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS   ENDPOINTS     AGE
daftar-api-z2q8d   IPv4          8080    10.244.0.16   2m39s

$ kubectl get service -n c10-08 -o wide
NAME         TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)    AGE     SELECTOR
daftar-api   ClusterIP   10.96.129.14   <none>        8080/TCP   2m39s   app=daftar-api

$ kubectl get endpointslices -n c10-09 -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS     ENDPOINTS   AGE
daftar-api-tjrtp   IPv4          <unset>   <unset>     2m39s

$ kubectl get service -n c10-09 -o wide
NAME         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)    AGE     SELECTOR
daftar-api   ClusterIP   10.96.157.174   <none>        8080/TCP   2m39s   app=daftar-ap

# Steps 11 and 12: the same lookup from a debug container in the same Pod (case 10); no terminal here, so no -t
POD=pod/stock-sync-547fd6997c-l6snt

$ timeout 150 kubectl --context kind-kc-c10 debug -i -n c10-10 pod/stock-sync-547fd6997c-l6snt --image busybox:1.37.0 -- nslookup kubernetes.default.svc.cluster.local < /dev/null
Defaulting debug container name to debugger-wxnk9.
All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.

# Step 13: the network policies of case 10
$ kubectl get networkpolicy -n c10-10 -o yaml
apiVersion: v1
items:
- apiVersion: networking.k8s.io/v1
  kind: NetworkPolicy
  metadata:
    annotations:
      kubectl.kubernetes.io/last-applied-configuration: |
        {"apiVersion":"networking.k8s.io/v1","kind":"NetworkPolicy","metadata":{"annotations":{},"labels":{"kc.challenge":"10"},"name":"allow-dns","namespace":"c10-10"},"spec":{"egress":[{"ports":[{"port":53,"protocol":"UDP"},{"port":53,"protocol":"TCP"}],"to":[{"namespaceSelector":{"matchLabels":{"kubernetes.io/metadata.name":"kube-dns"}}}]}],"podSelector":{},"policyTypes":["Egress"]}}
    creationTimestamp: "2026-12-14T11:11:40Z"
    generation: 1
    labels:
      kc.challenge: "10"
    name: allow-dns
    namespace: c10-10
    resourceVersion: "1088"
    uid: a7fc3e70-c62a-44df-967b-e8c588c7a0e0
  spec:
    egress:
    - ports:
      - port: 53
        protocol: UDP
      - port: 53
        protocol: TCP
      to:
      - namespaceSelector:
          matchLabels:
            kubernetes.io/metadata.name: kube-dns
    podSelector: {}
    policyTypes:
    - Egress
- apiVersion: networking.k8s.io/v1
  kind: NetworkPolicy
  metadata:
    annotations:
      kubectl.kubernetes.io/last-applied-configuration: |
        {"apiVersion":"networking.k8s.io/v1","kind":"NetworkPolicy","metadata":{"annotations":{},"labels":{"kc.challenge":"10"},"name":"default-deny-egress","namespace":"c10-10"},"spec":{"podSelector":{},"policyTypes":["Egress"]}}
    creationTimestamp: "2026-12-14T11:11:40Z"
    generation: 1
    labels:
      kc.challenge: "10"
    name: default-deny-egress
    namespace: c10-10
    resourceVersion: "1084"
    uid: 524842fe-a3a7-4dc3-ae8e-95a51ed3d221
  spec:
    podSelector: {}
    policyTypes:
    - Egress
kind: List
metadata:
  resourceVersion: ""

# Steps 16 to 19 (optional): a debug Pod on the node, then delete it
$ timeout 150 kubectl --context kind-kc-c10 debug node/kc-c10-control-plane -i --image busybox:1.37.0 -- ls /host/var/log/pods < /dev/null
Creating debugging pod node-debugger-kc-c10-control-plane-dk8dw with container debugger on node kc-c10-control-plane.
All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/node-debugger-kc-c10-control-plane-dk8dw, falling back to streaming logs: Internal error occurred: Internal error occurred: error attaching to container: container is in CONTAINER_EXITED state
c10-01_daftar-api-ddd7c56bd-7rgss_b3b64a87-572e-4b48-b17e-7e40b3c35be8
c10-02_daftar-api-6458c8845b-54pc4_95f73c99-dfb6-4140-9c36-caaed739c89b
c10-03_report-builder-564fb57f6d-r8s5g_7fee3444-f639-49b5-99d6-d0f3b94d206b
c10-04_report-writer-55874d65f8-c8nnw_ab0e9177-e782-439f-b0c0-473cab68a602
c10-05_daftar-api-85754bb8cd-2l96v_ba67387b-5f90-4548-8b28-f6f20be0f69e
c10-06_cache-warmer-74546cf7c9-t9dsl_31c3ded0-069c-4da9-867e-a4172ec7f839
c10-07_daftar-api-89644cbc8-w77tp_d0e663e3-aaa4-4bcf-9d08-4775c3a4ec57
c10-08_daftar-api-569864cd7f-6hkwc_1ce4fe50-dc05-4746-a979-d7b45ae91fef
c10-09_daftar-api-ddd7c56bd-f6l6v_2684b96a-e925-4171-9bcf-231bfb265a60
c10-09_daftar-api-ddd7c56bd-s7ljg_bb90b6c0-d009-4ca8-af0e-13d00c1156db
c10-10_stock-sync-547fd6997c-l6snt_d84b7c61-1a54-4100-8ad3-e52872d7301a
default_node-debugger-kc-c10-control-plane-dk8dw_a182a6a9-47e4-4742-b5fd-72b2c3d7bf24
kube-system_coredns-559f6c778d-2w27k_35a5faed-ac00-4369-a6f0-37c81352bfc3
kube-system_coredns-559f6c778d-9p8bx_95c17edc-1c71-49a1-9312-01f1e508d85b
kube-system_etcd-kc-c10-control-plane_d39d1801c30534b262d5107586d660d5
kube-system_kindnet-fm5bt_614ea8f0-0447-4ce7-92fc-5b8f7d789d58
kube-system_kube-apiserver-kc-c10-control-plane_a2f99aea3dc01fc375218e7e785c03cc
kube-system_kube-controller-manager-kc-c10-control-plane_e8168d7a0e85d00b99ad080ea5e7f0d9
kube-system_kube-proxy-wfrw2_27f962c2-7981-4ab8-ac05-d3ae27e55391
kube-system_kube-scheduler-kc-c10-control-plane_f34fb96c42af761c4cb01fcb7958814d
local-path-storage_local-path-provisioner-75f7fc7dc5-66zm5_814cf7bc-e640-4046-a995-a0bc7d21531b

$ kubectl get pods
NAME                                       READY   STATUS    RESTARTS   AGE
node-debugger-kc-c10-control-plane-dk8dw   1/1     Running   0          0s

$ kubectl --context kind-kc-c10 delete pod/node-debugger-kc-c10-control-plane-dk8dw
pod "node-debugger-kc-c10-control-plane-dk8dw" deleted from default namespace

# Step 14: the notes and the one-line fixes (case 06: a limit of 160Mi to 512Mi)
$ cp challenges/challenge-10-debugging/part-2-runs-but-wrong/reference/notes.md challenges/challenge-10-debugging/part-2-runs-but-wrong/notes.md   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-2-runs-but-wrong/reference/cases/case-06.yaml challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-2-runs-but-wrong/reference/cases/case-07.yaml challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-07.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-2-runs-but-wrong/reference/cases/case-08.yaml challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-08.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-2-runs-but-wrong/reference/cases/case-09.yaml challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-09.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-2-runs-but-wrong/reference/cases/case-10.yaml challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-10.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-10-debugging/part-2-runs-but-wrong/cases
diff --git a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml
index 5da24e6..705366a 100644
--- a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml
+++ b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml
@@ -36,4 +36,4 @@ spec:
               memory: 64Mi
             limits:
               cpu: 250m
-              memory: 64Mi
+              memory: 192Mi
diff --git a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-07.yaml b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-07.yaml
index 7a4d109..b56227f 100644
--- a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-07.yaml
+++ b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-07.yaml
@@ -34,7 +34,7 @@ spec:
           livenessProbe:
             httpGet:
               path: /health
-              port: 8081
+              port: 8080
           readinessProbe:
             httpGet:
               path: /ready
diff --git a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-08.yaml b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-08.yaml
index e269be7..7a876db 100644
--- a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-08.yaml
+++ b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-08.yaml
@@ -33,7 +33,7 @@ spec:
             - containerPort: 8080
           readinessProbe:
             httpGet:
-              path: /healthz
+              path: /ready
               port: 8080
           resources:
             requests:
diff --git a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-09.yaml b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-09.yaml
index f39cd59..24b47f0 100644
--- a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-09.yaml
+++ b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-09.yaml
@@ -53,7 +53,7 @@ metadata:
 spec:
   type: ClusterIP
   selector:
-    app: daftar-ap
+    app: daftar-api
   ports:
     - port: 8080
       targetPort: 8080
diff --git a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-10.yaml b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-10.yaml
index cb4c7d3..cd9145f 100644
--- a/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-10.yaml
+++ b/challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-10.yaml
@@ -65,7 +65,7 @@ spec:
     - to:
         - namespaceSelector:
             matchLabels:
-              kubernetes.io/metadata.name: kube-dns
+              kubernetes.io/metadata.name: kube-system
       ports:
         - port: 53
           protocol: UDP

# Step 15: apply each fixed file
$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml
namespace/c10-06 unchanged
deployment.apps/cache-warmer configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-07.yaml
namespace/c10-07 unchanged
deployment.apps/daftar-api configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-08.yaml
namespace/c10-08 unchanged
deployment.apps/daftar-api configured
service/daftar-api unchanged

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-09.yaml
namespace/c10-09 unchanged
deployment.apps/daftar-api unchanged
service/daftar-api configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-10.yaml
namespace/c10-10 unchanged
deployment.apps/stock-sync unchanged
networkpolicy.networking.k8s.io/default-deny-egress unchanged
networkpolicy.networking.k8s.io/allow-dns configured

$ kubectl --context kind-kc-c10 rollout status deployment.apps/cache-warmer -n c10-06 --timeout=180s
deployment "cache-warmer" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/daftar-api -n c10-07 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/daftar-api -n c10-08 --timeout=180s
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/daftar-api -n c10-09 --timeout=180s
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/stock-sync -n c10-10 --timeout=180s
deployment "stock-sync" successfully rolled out

# Step 20: run.mjs --record (waits until the new Pods are 90 s old)
$ node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs --record
context guard: ok (kind-kc-c10)
c10-06: waiting 30 s more, so the newest Pod is 90 s old
c10-06: waiting 30 s more, so the newest Pod is 90 s old
c10-06: waiting 19 s more, so the newest Pod is 90 s old
counting restarts of 06 and 07 for 60 s
case-06              Running 1/1               new restarts 0     (first: OOMKilled 0/1)
case-07              Running 1/1               new restarts 0     (first: CrashLoopBackOff 0/1)
case-08              Running 1/1                                  (first: Running 0/1)
case-09              Running 1/1               endpoints 2        (first: Running 1/1)
case-10              Running 1/1               dns ok             (first: Running 1/1)
node-debugger Pods left in default: 0
first statuses kept from your first run
fixed: 5 of 5
results.md written
facts written: c10.p2 (node toolkit/facts.js c10.p2)

# Step 21: the facts
$ node toolkit/facts.js c10.p2
c10.p2.c06_first_status    = "OOMKilled 0/1"
c10.p2.c06_new_restarts    = 0
c10.p2.c06_status          = "Running 1/1"
c10.p2.c07_first_status    = "CrashLoopBackOff 0/1"
c10.p2.c07_new_restarts    = 0
c10.p2.c07_status          = "Running 1/1"
c10.p2.c08_first_status    = "Running 0/1"
c10.p2.c08_status          = "Running 1/1"
c10.p2.c09_endpoints_count = 2
c10.p2.c09_first_status    = "Running 1/1"
c10.p2.c09_status          = "Running 1/1"
c10.p2.c10_dns_ok          = true
c10.p2.c10_first_status    = "Running 1/1"
c10.p2.c10_status          = "Running 1/1"
c10.p2.debug_pods_left     = 0
c10.p2.fixed_count         = 5

# Step 22: the test
$ node --test challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs
▶ case files
  ✔ cases/case-06.yaml (3.88376ms)
  ✔ cases/case-07.yaml (1.732113ms)
  ✔ cases/case-08.yaml (0.848344ms)
  ✔ cases/case-09.yaml (0.676092ms)
  ✔ cases/case-10.yaml (1.753173ms)
  ✔ every container still sets requests and limits (2.095001ms)
  ✔ nothing but the one line of each fault changed (2.480641ms)
✔ case files (15.176733ms)
✔ notes.md has three lines of evidence for each case (0.709575ms)
▶ facts from run.mjs
  ✔ the first status of every case was recorded before the fix (0.396179ms)
  ✔ the memory and liveness cases no longer restart (0.33217ms)
  ✔ the Service in c10-09 has both Pods as endpoints (0.198741ms)
  ✔ the stock worker in c10-10 finds names (0.151553ms)
  ✔ no node debug Pod is left (0.190166ms)
  ✔ all five are fixed (0.170619ms)
✔ facts from run.mjs (1.986579ms)
ℹ tests 14
ℹ suites 2
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 138.316821

$ git add challenges/challenge-10-debugging/part-2-runs-but-wrong facts.json && git commit -m "Challenge 10 part 2: five that ran wrong, fixed with evidence"
[main 06b57a6] Challenge 10 part 2: five that ran wrong, fixed with evidence
 8 files changed, 52 insertions(+), 23 deletions(-)
```
