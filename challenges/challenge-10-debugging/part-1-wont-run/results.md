# Challenge 10, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the one-line fixes of `reference/cases/` and the model `notes.md` of the reference author laid over the starter files after the diagnostic commands had run. Case 04 needed its Deployment and claim deleted before the apply, as the README says (the first apply of the fixed file showed the immutable-claim error).

Key numbers: the five first statuses were `ImagePullBackOff`, `CreateContainerConfigError`, `Pending`, `Pending` (claim `Pending`) and `CrashLoopBackOff`; after the fixes every case is `Running 1/1`, the claim is `Bound`, `fixed: 5 of 5`. The test passes, including the evidence words of the model notes against the real output.

```text
Part 1: five that never run
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-10-debugging/part-1-wont-run/test.mjs
▶ case files
  ✖ cases/case-01.yaml (5.765242ms)
  ✖ cases/case-02.yaml (2.076109ms)
  ✖ cases/case-03.yaml (0.884061ms)
  ✖ cases/case-04.yaml (0.790027ms)
  ✖ cases/case-05.yaml (1.064759ms)
  ✔ every container still sets requests and limits (2.200962ms)
  ✔ nothing but the one line of each fault changed (3.32892ms)
✖ case files (18.052621ms)
✖ notes.md has three lines of evidence for each case (1.548784ms)
▶ facts from run.mjs
  ✖ the first status of every case was recorded before the fix (0.486148ms)
  ✖ every case runs now (0.338162ms)
  ✖ the claim of case 04 is bound (0.299289ms)
  ✖ all five are fixed (0.167883ms)
✖ facts from run.mjs (1.734742ms)
ℹ tests 12
ℹ suites 2
ℹ pass 2
ℹ fail 10
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 145.469128

✖ failing tests:

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:39:3
✖ cases/case-01.yaml (5.765242ms)
  AssertionError [ERR_ASSERTION]: case 01: the image tag is not one that was built and loaded into kc-c10
  + actual - expected
  
  + 'daftar-api:1.0.1'
  - 'daftar-api:1.0.0'
                    ^
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:43:12)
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
    actual: 'daftar-api:1.0.1',
    expected: 'daftar-api:1.0.0',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:46:3
✖ cases/case-02.yaml (2.076109ms)
  AssertionError [ERR_ASSERTION]: case 02: the Pod asks the Secret for a key it does not have
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:55:12)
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

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:58:3
✖ cases/case-03.yaml (0.884061ms)
  AssertionError [ERR_ASSERTION]: case 03: the memory the Pod asks for is more than any laptop node offers
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:66:12)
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

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:70:3
✖ cases/case-04.yaml (0.790027ms)
  AssertionError [ERR_ASSERTION]: case 04: the claim names a StorageClass this cluster does not have
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:75:12)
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

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:78:3
✖ cases/case-05.yaml (1.064759ms)
  AssertionError [ERR_ASSERTION]: case 05: the first word of the command is not a program in the image
  
  'nod' !== 'node'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:82:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'nod',
    expected: 'node',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:152:1
✖ notes.md has three lines of evidence for each case (1.548784ms)
  AssertionError [ERR_ASSERTION]: notes.md, case-01: the Symptom line still says TODO
  notes.md, case-01: the Evidence line still says TODO
  notes.md, case-01: the Fix line still says TODO
  notes.md, case-02: the Symptom line still says TODO
  notes.md, case-02: the Evidence line still says TODO
  notes.md, case-02: the Fix line still says TODO
  notes.md, case-03: the Symptom line still says TODO
  notes.md, case-03: the Evidence line still says TODO
  notes.md, case-03: the Fix line still says TODO
  notes.md, case-04: the Symptom line still says TODO
  notes.md, case-04: the Evidence line still says TODO
  notes.md, case-04: the Fix line still says TODO
  notes.md, case-05: the Symptom line still says TODO
  notes.md, case-05: the Evidence line still says TODO
  notes.md, case-05: the Fix line still says TODO
  + actual - expected
  
  + [
  +   'notes.md, case-01: the Symptom line still says TODO',
  +   'notes.md, case-01: the Evidence line still says TODO',
  +   'notes.md, case-01: the Fix line still says TODO',
  +   'notes.md, case-02: the Symptom line still says TODO',
  +   'notes.md, case-02: the Evidence line still says TODO',
  +   'notes.md, case-02: the Fix line still says TODO',
  +   'notes.md, case-03: the Symptom line still says TODO',
  +   'notes.md, case-03: the Evidence line still says TODO',
  +   'notes.md, case-03: the Fix line still says TODO',
  +   'notes.md, case-04: the Symptom line still says TODO',
  +   'notes.md, case-04: the Evidence line still says TODO',
  +   'notes.md, case-04: the Fix line still says TODO',
  +   'notes.md, case-05: the Symptom line still says TODO',
  +   'notes.md, case-05: the Evidence line still says TODO',
  +   'notes.md, case-05: the Fix line still says TODO'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:155:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Suite.postRun (node:internal/test_runner/test:1542:19)
      at Suite.run (node:internal/test_runner/test:1921:10)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'notes.md, case-01: the Symptom line still says TODO', 'notes.md, case-01: the Evidence line still says TODO', 'notes.md, case-01: the Fix line still says TODO', 'notes.md, case-02: the Symptom line still says TODO', 'notes.md, case-02: the Evidence line still says TODO', 'notes.md, case-02: the Fix line still says TODO', 'notes.md, case-03: the Symptom line still says TODO', 'notes.md, case-03: the Evidence line still says TODO', 'notes.md, case-03: the Fix line still says TODO', 'notes.md, case-04: the Symptom line still says TODO', 'notes.md, case-04: the Evidence line still says TODO', 'notes.md, case-04: the Fix line still says TODO', 'notes.md, case-05: the Symptom line still says TODO', 'notes.md, case-05: the Evidence line still says TODO', 'notes.md, case-05: the Fix line still says TODO' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:165:3
✖ the first status of every case was recorded before the fix (0.486148ms)
  AssertionError [ERR_ASSERTION]: c10.p1.c01_first_status is missing: run node challenges/challenge-10-debugging/part-1-wont-run/run.mjs on the starter file (git restore it and apply it first)
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:161:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:167:17)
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

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:172:3
✖ every case runs now (0.338162ms)
  AssertionError [ERR_ASSERTION]: c10.p1.c01_status is missing: run node challenges/challenge-10-debugging/part-1-wont-run/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:161:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:174:17)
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

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:179:3
✖ the claim of case 04 is bound (0.299289ms)
  AssertionError [ERR_ASSERTION]: c10.p1.c04_pvc_phase is missing: run node challenges/challenge-10-debugging/part-1-wont-run/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:161:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:180:15)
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

test at challenges/challenge-10-debugging/part-1-wont-run/test.mjs:184:3
✖ all five are fixed (0.167883ms)
  AssertionError [ERR_ASSERTION]: c10.p1.fixed_count is missing: run node challenges/challenge-10-debugging/part-1-wont-run/run.mjs --record
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:161:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-10-debugging/part-1-wont-run/test.mjs:185:15)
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
$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/
namespace/c10-01 created
deployment.apps/daftar-api created
namespace/c10-02 created
secret/daftar-db created
deployment.apps/daftar-api created
namespace/c10-03 created
deployment.apps/report-builder created
namespace/c10-04 created
persistentvolumeclaim/report-data created
deployment.apps/report-writer created
namespace/c10-05 created
deployment.apps/daftar-api created

# Step 3: run.mjs on the broken cases (saves the first statuses once)
$ node challenges/challenge-10-debugging/part-1-wont-run/run.mjs
context guard: ok (kind-kc-c10)
case-01           ImagePullBackOff 0/1              (first: ImagePullBackOff 0/1)
case-02           CreateContainerConfigError 0/1    (first: CreateContainerConfigError 0/1)
case-03           Pending 0/1                       (first: Pending 0/1)
case-04           Pending 0/1                        claim Pending  (first: Pending 0/1)
case-05           CrashLoopBackOff 0/1              (first: CrashLoopBackOff 0/1)
first statuses saved to facts.json (5 of 5)
fixed: 0 of 5
facts written: c10.p1 (node toolkit/facts.js c10.p1)

# Steps 5 to 7: STATUS, describe and events of each case
# ---- c10-01
$ kubectl get pods -n c10-01 -o wide
NAME                          READY   STATUS             RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
daftar-api-7dc6f6f6bc-589n7   0/1     ImagePullBackOff   0          66s   10.244.0.5   kc-c10-control-plane   <none>           <none>

$ kubectl describe pod -n c10-01 | tail -n 14
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason     Age                From               Message
  ----     ------     ----               ----               -------
  Normal   Scheduled  66s                default-scheduler  Successfully assigned c10-01/daftar-api-7dc6f6f6bc-589n7 to kc-c10-control-plane
  Normal   Pulling    27s (x3 over 65s)  kubelet            spec.containers{daftar-api}: Pulling image "daftar-api:1.0.1"
  Warning  Failed     26s (x3 over 65s)  kubelet            spec.containers{daftar-api}: Failed to pull image "daftar-api:1.0.1": failed to pull and unpack image "docker.io/library/daftar-api:1.0.1": failed to resolve reference "docker.io/library/daftar-api:1.0.1": pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed
  Warning  Failed     26s (x3 over 65s)  kubelet            spec.containers{daftar-api}: Error: ErrImagePull
  Normal   BackOff    1s (x4 over 64s)   kubelet            spec.containers{daftar-api}: Back-off pulling image "daftar-api:1.0.1"
  Warning  Failed     1s (x4 over 64s)   kubelet            spec.containers{daftar-api}: Error: ImagePullBackOff

$ kubectl events -n c10-01
LAST SEEN           TYPE      REASON              OBJECT                             MESSAGE
66s                 Normal    Scheduled           Pod/daftar-api-7dc6f6f6bc-589n7    Successfully assigned c10-01/daftar-api-7dc6f6f6bc-589n7 to kc-c10-control-plane
66s                 Normal    SuccessfulCreate    ReplicaSet/daftar-api-7dc6f6f6bc   Created pod: daftar-api-7dc6f6f6bc-589n7
66s                 Normal    ScalingReplicaSet   Deployment/daftar-api              Scaled up replica set daftar-api-7dc6f6f6bc from 0 to 1
27s (x3 over 65s)   Normal    Pulling             Pod/daftar-api-7dc6f6f6bc-589n7    Pulling image "daftar-api:1.0.1"
26s (x3 over 65s)   Warning   Failed              Pod/daftar-api-7dc6f6f6bc-589n7    Failed to pull image "daftar-api:1.0.1": failed to pull and unpack image "docker.io/library/daftar-api:1.0.1": failed to resolve reference "docker.io/library/daftar-api:1.0.1": pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed
26s (x3 over 65s)   Warning   Failed              Pod/daftar-api-7dc6f6f6bc-589n7    Error: ErrImagePull
1s (x4 over 64s)    Normal    BackOff             Pod/daftar-api-7dc6f6f6bc-589n7    Back-off pulling image "daftar-api:1.0.1"
1s (x4 over 64s)    Warning   Failed              Pod/daftar-api-7dc6f6f6bc-589n7    Error: ImagePullBackOff

# ---- c10-02
$ kubectl get pods -n c10-02 -o wide
NAME                          READY   STATUS                       RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
daftar-api-64d57f5d49-lpj9l   0/1     CreateContainerConfigError   0          65s   10.244.0.6   kc-c10-control-plane   <none>           <none>

$ kubectl describe pod -n c10-02 | tail -n 14
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason     Age               From               Message
  ----     ------     ----              ----               -------
  Normal   Scheduled  65s               default-scheduler  Successfully assigned c10-02/daftar-api-64d57f5d49-lpj9l to kc-c10-control-plane
  Normal   Pulled     9s (x6 over 65s)  kubelet            spec.containers{daftar-api}: Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
  Warning  Failed     9s (x6 over 65s)  kubelet            spec.containers{daftar-api}: Error: couldn't find key pasword in Secret c10-02/daftar-db

$ kubectl events -n c10-02
LAST SEEN          TYPE      REASON              OBJECT                             MESSAGE
65s                Normal    Scheduled           Pod/daftar-api-64d57f5d49-lpj9l    Successfully assigned c10-02/daftar-api-64d57f5d49-lpj9l to kc-c10-control-plane
65s                Normal    SuccessfulCreate    ReplicaSet/daftar-api-64d57f5d49   Created pod: daftar-api-64d57f5d49-lpj9l
65s                Normal    ScalingReplicaSet   Deployment/daftar-api              Scaled up replica set daftar-api-64d57f5d49 from 0 to 1
9s (x6 over 65s)   Normal    Pulled              Pod/daftar-api-64d57f5d49-lpj9l    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
9s (x6 over 65s)   Warning   Failed              Pod/daftar-api-64d57f5d49-lpj9l    Error: couldn't find key pasword in Secret c10-02/daftar-db

# ---- c10-03
$ kubectl get pods -n c10-03 -o wide
NAME                            READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
report-builder-6dd7dd5c-6j2rh   0/1     Pending   0          65s   <none>   <none>   <none>           <none>

$ kubectl describe pod -n c10-03 | tail -n 14
  kube-api-access-96ssp:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  65s   default-scheduler  0/1 nodes are available: 1 Insufficient memory. preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.

$ kubectl events -n c10-03
LAST SEEN   TYPE      REASON              OBJECT                               MESSAGE
65s         Warning   FailedScheduling    Pod/report-builder-6dd7dd5c-6j2rh    0/1 nodes are available: 1 Insufficient memory. preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
65s         Normal    SuccessfulCreate    ReplicaSet/report-builder-6dd7dd5c   Created pod: report-builder-6dd7dd5c-6j2rh
65s         Normal    ScalingReplicaSet   Deployment/report-builder            Scaled up replica set report-builder-6dd7dd5c from 0 to 1

# ---- c10-04
$ kubectl get pods -n c10-04 -o wide
NAME                             READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
report-writer-55874d65f8-g9t24   0/1     Pending   0          65s   <none>   <none>   <none>           <none>

$ kubectl describe pod -n c10-04 | tail -n 14
  kube-api-access-649jk:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  65s   default-scheduler  0/1 nodes are available: pod has unbound immediate PersistentVolumeClaims. not found

$ kubectl events -n c10-04
LAST SEEN          TYPE      REASON               OBJECT                                MESSAGE
65s                Warning   FailedScheduling     Pod/report-writer-55874d65f8-g9t24    0/1 nodes are available: pod has unbound immediate PersistentVolumeClaims. not found
65s                Normal    SuccessfulCreate     ReplicaSet/report-writer-55874d65f8   Created pod: report-writer-55874d65f8-g9t24
65s                Normal    ScalingReplicaSet    Deployment/report-writer              Scaled up replica set report-writer-55874d65f8 from 0 to 1
4s (x6 over 65s)   Warning   ProvisioningFailed   PersistentVolumeClaim/report-data     storageclass.storage.k8s.io "fast-ssd" not found

# ---- c10-05
$ kubectl get pods -n c10-05 -o wide
NAME                          READY   STATUS             RESTARTS      AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
daftar-api-79bb9888c9-xc5mx   0/1     CrashLoopBackOff   3 (31s ago)   65s   10.244.0.7   kc-c10-control-plane   <none>           <none>

$ kubectl describe pod -n c10-05 | tail -n 14
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason     Age                From               Message
  ----     ------     ----               ----               -------
  Normal   Scheduled  66s                default-scheduler  Successfully assigned c10-05/daftar-api-79bb9888c9-xc5mx to kc-c10-control-plane
  Normal   Pulled     33s (x4 over 66s)  kubelet            spec.containers{daftar-api}: Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
  Normal   Created    33s (x4 over 66s)  kubelet            spec.containers{daftar-api}: Container created
  Warning  Failed     32s (x4 over 65s)  kubelet            spec.containers{daftar-api}: Error: failed to create containerd task: failed to create shim task: OCI runtime create failed: runc create failed: unable to start container process: error during container init: exec: "nod": executable file not found in $PATH
  Warning  BackOff    26s (x7 over 63s)  kubelet            spec.containers{daftar-api}: Back-off restarting failed container daftar-api in pod daftar-api-79bb9888c9-xc5mx_c10-05(ef05e7b9-5b33-4cb4-9f2e-89660b6a1dcc)

$ kubectl events -n c10-05
LAST SEEN           TYPE      REASON              OBJECT                             MESSAGE
66s                 Normal    Scheduled           Pod/daftar-api-79bb9888c9-xc5mx    Successfully assigned c10-05/daftar-api-79bb9888c9-xc5mx to kc-c10-control-plane
66s                 Normal    SuccessfulCreate    ReplicaSet/daftar-api-79bb9888c9   Created pod: daftar-api-79bb9888c9-xc5mx
66s                 Normal    ScalingReplicaSet   Deployment/daftar-api              Scaled up replica set daftar-api-79bb9888c9 from 0 to 1
33s (x4 over 66s)   Normal    Pulled              Pod/daftar-api-79bb9888c9-xc5mx    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
33s (x4 over 66s)   Normal    Created             Pod/daftar-api-79bb9888c9-xc5mx    Container created
32s (x4 over 65s)   Warning   Failed              Pod/daftar-api-79bb9888c9-xc5mx    Error: failed to create containerd task: failed to create shim task: OCI runtime create failed: runc create failed: unable to start container process: error during container init: exec: "nod": executable file not found in $PATH
26s (x7 over 63s)   Warning   BackOff             Pod/daftar-api-79bb9888c9-xc5mx    Back-off restarting failed container daftar-api in pod daftar-api-79bb9888c9-xc5mx_c10-05(ef05e7b9-5b33-4cb4-9f2e-89660b6a1dcc)

# Step 8: the log of the container that ran before (case 05 only: the others never ran)
$ kubectl logs -n c10-05 deploy/daftar-api --previous --tail 20

# Step 9: when the Events point at another object, read its own events (case 04: the claim)
$ kubectl describe pvc report-data -n c10-04
Name:          report-data
Namespace:     c10-04
StorageClass:  fast-ssd
Status:        Pending
Volume:        
Labels:        kc.challenge=10
Annotations:   <none>
Finalizers:    [kubernetes.io/pvc-protection]
Capacity:      
Access Modes:  
VolumeMode:    Filesystem
Used By:       report-writer-55874d65f8-g9t24
Events:
  Type     Reason              Age               From                         Message
  ----     ------              ----              ----                         -------
  Warning  ProvisioningFailed  5s (x6 over 66s)  persistentvolume-controller  storageclass.storage.k8s.io "fast-ssd" not found

$ kubectl get secret -n c10-02
NAME        TYPE     DATA   AGE
daftar-db   Opaque   1      67s

# Step 10: the notes (Symptom, Evidence, Fix) and the one-line fixes
$ cp challenges/challenge-10-debugging/part-1-wont-run/reference/notes.md challenges/challenge-10-debugging/part-1-wont-run/notes.md   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-1-wont-run/reference/cases/case-01.yaml challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-1-wont-run/reference/cases/case-02.yaml challenges/challenge-10-debugging/part-1-wont-run/cases/case-02.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-1-wont-run/reference/cases/case-03.yaml challenges/challenge-10-debugging/part-1-wont-run/cases/case-03.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-1-wont-run/reference/cases/case-04.yaml challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml   (the reference fix of this file)

$ cp challenges/challenge-10-debugging/part-1-wont-run/reference/cases/case-05.yaml challenges/challenge-10-debugging/part-1-wont-run/cases/case-05.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-10-debugging/part-1-wont-run/cases
diff --git a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml
index ffb2ebd..da92d15 100644
--- a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml
+++ b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml
@@ -27,7 +27,7 @@ spec:
     spec:
       containers:
         - name: daftar-api
-          image: daftar-api:1.0.1
+          image: daftar-api:1.0.0
           imagePullPolicy: IfNotPresent
           ports:
             - containerPort: 8080
diff --git a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-02.yaml b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-02.yaml
index 9dc5dc9..5f11e8a 100644
--- a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-02.yaml
+++ b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-02.yaml
@@ -48,7 +48,7 @@ spec:
               valueFrom:
                 secretKeyRef:
                   name: daftar-db
-                  key: pasword
+                  key: password
           readinessProbe:
             httpGet:
               path: /ready
diff --git a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-03.yaml b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-03.yaml
index aefe3ab..6cb9ce9 100644
--- a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-03.yaml
+++ b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-03.yaml
@@ -41,4 +41,4 @@ spec:
               cpu: 50m
             limits:
               cpu: 250m
-              memory: 64Gi
+              memory: 256Mi
diff --git a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml
index a3d203e..b8af6d9 100644
--- a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml
+++ b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml
@@ -16,7 +16,7 @@ metadata:
 spec:
   accessModes:
     - ReadWriteOnce
-  storageClassName: fast-ssd
+  storageClassName: standard
   resources:
     requests:
       storage: 100Mi
diff --git a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-05.yaml b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-05.yaml
index 54a262b..8bb7b45 100644
--- a/challenges/challenge-10-debugging/part-1-wont-run/cases/case-05.yaml
+++ b/challenges/challenge-10-debugging/part-1-wont-run/cases/case-05.yaml
@@ -29,7 +29,7 @@ spec:
         - name: daftar-api
           image: daftar-api:1.0.0
           imagePullPolicy: IfNotPresent
-          command: ["nod", "server.mjs"]
+          command: ["node", "server.mjs"]
           ports:
             - containerPort: 8080
           readinessProbe:

# Steps 11 to 14: apply each fixed file; case 04 needs its Deployment and claim deleted first
$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml
namespace/c10-01 unchanged
deployment.apps/daftar-api configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-02.yaml
namespace/c10-02 unchanged
secret/daftar-db configured
deployment.apps/daftar-api configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-03.yaml
namespace/c10-03 unchanged
deployment.apps/report-builder configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-05.yaml
namespace/c10-05 unchanged
deployment.apps/daftar-api configured

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml
namespace/c10-04 unchanged
deployment.apps/report-writer unchanged
The PersistentVolumeClaim "report-data" is invalid: spec: Forbidden: spec is immutable after creation except resources.requests and volumeAttributesClassName for bound claims
@@ -10,7 +10,7 @@
   }
  },
  "VolumeName": "",
- "StorageClassName": "fast-ssd",
+ "StorageClassName": "standard",
  "VolumeMode": "Filesystem",
  "DataSource": null,
  "DataSourceRef": null,

(exit 1)

$ kubectl --context kind-kc-c10 -n c10-04 delete deployment report-writer
deployment.apps "report-writer" deleted from c10-04 namespace

$ kubectl --context kind-kc-c10 -n c10-04 delete pvc report-data
persistentvolumeclaim "report-data" deleted from c10-04 namespace

$ kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml
namespace/c10-04 unchanged
persistentvolumeclaim/report-data created
deployment.apps/report-writer created

$ kubectl --context kind-kc-c10 rollout status deployment.apps/daftar-api -n c10-01 --timeout=180s
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/daftar-api -n c10-02 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/report-builder -n c10-03 --timeout=180s
Waiting for deployment "report-builder" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "report-builder" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "report-builder" rollout to finish: 1 old replicas are pending termination...
deployment "report-builder" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/report-writer -n c10-04 --timeout=180s
Waiting for deployment "report-writer" rollout to finish: 0 of 1 updated replicas are available...
deployment "report-writer" successfully rolled out

$ kubectl --context kind-kc-c10 rollout status deployment.apps/daftar-api -n c10-05 --timeout=180s
deployment "daftar-api" successfully rolled out

$ kubectl get pods -A -o wide | grep -E "c10-|NAME"
NAMESPACE            NAME                                           READY   STATUS    RESTARTS   AGE    IP            NODE                   NOMINATED NODE   READINESS GATES
c10-01               daftar-api-ddd7c56bd-7rgss                     1/1     Running   0          18s    10.244.0.8    kc-c10-control-plane   <none>           <none>
c10-02               daftar-api-6458c8845b-54pc4                    1/1     Running   0          17s    10.244.0.9    kc-c10-control-plane   <none>           <none>
c10-03               report-builder-564fb57f6d-r8s5g                1/1     Running   0          17s    10.244.0.10   kc-c10-control-plane   <none>           <none>
c10-04               report-writer-55874d65f8-c8nnw                 1/1     Running   0          15s    10.244.0.13   kc-c10-control-plane   <none>           <none>
c10-05               daftar-api-85754bb8cd-2l96v                    1/1     Running   0          16s    10.244.0.11   kc-c10-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-2w27k                       1/1     Running   0          111s   10.244.0.4    kc-c10-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-9p8bx                       1/1     Running   0          111s   10.244.0.2    kc-c10-control-plane   <none>           <none>
kube-system          etcd-kc-c10-control-plane                      1/1     Running   0          117s   172.18.0.2    kc-c10-control-plane   <none>           <none>
kube-system          kindnet-fm5bt                                  1/1     Running   0          112s   172.18.0.2    kc-c10-control-plane   <none>           <none>
kube-system          kube-apiserver-kc-c10-control-plane            1/1     Running   0          117s   172.18.0.2    kc-c10-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c10-control-plane   1/1     Running   0          118s   172.18.0.2    kc-c10-control-plane   <none>           <none>
kube-system          kube-proxy-wfrw2                               1/1     Running   0          112s   172.18.0.2    kc-c10-control-plane   <none>           <none>
kube-system          kube-scheduler-kc-c10-control-plane            1/1     Running   0          117s   172.18.0.2    kc-c10-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-66zm5        1/1     Running   0          111s   10.244.0.3    kc-c10-control-plane   <none>           <none>

# Step 15: run.mjs --record
$ node challenges/challenge-10-debugging/part-1-wont-run/run.mjs --record
context guard: ok (kind-kc-c10)
case-01           Running 1/1                       (first: ImagePullBackOff 0/1)
case-02           Running 1/1                       (first: CreateContainerConfigError 0/1)
case-03           Running 1/1                       (first: Pending 0/1)
case-04           Running 1/1                        claim Bound  (first: Pending 0/1)
case-05           Running 1/1                       (first: CrashLoopBackOff 0/1)
first statuses kept from your first run
fixed: 5 of 5
results.md written
facts written: c10.p1 (node toolkit/facts.js c10.p1)

# Step 16: the facts
$ node toolkit/facts.js c10.p1
c10.p1.c01_first_status = "ImagePullBackOff 0/1"
c10.p1.c01_status       = "Running 1/1"
c10.p1.c02_first_status = "CreateContainerConfigError 0/1"
c10.p1.c02_status       = "Running 1/1"
c10.p1.c03_first_status = "Pending 0/1"
c10.p1.c03_status       = "Running 1/1"
c10.p1.c04_first_status = "Pending 0/1"
c10.p1.c04_pvc_phase    = "Bound"
c10.p1.c04_status       = "Running 1/1"
c10.p1.c05_first_status = "CrashLoopBackOff 0/1"
c10.p1.c05_status       = "Running 1/1"
c10.p1.fixed_count      = 5

# Step 17: the test
$ node --test challenges/challenge-10-debugging/part-1-wont-run/test.mjs
▶ case files
  ✔ cases/case-01.yaml (3.43018ms)
  ✔ cases/case-02.yaml (1.915239ms)
  ✔ cases/case-03.yaml (0.780979ms)
  ✔ cases/case-04.yaml (0.62613ms)
  ✔ cases/case-05.yaml (1.144419ms)
  ✔ every container still sets requests and limits (2.10819ms)
  ✔ nothing but the one line of each fault changed (3.159014ms)
✔ case files (14.868696ms)
✔ notes.md has three lines of evidence for each case (0.886885ms)
▶ facts from run.mjs
  ✔ the first status of every case was recorded before the fix (0.614426ms)
  ✔ every case runs now (3.46216ms)
  ✔ the claim of case 04 is bound (0.205394ms)
  ✔ all five are fixed (0.186679ms)
✔ facts from run.mjs (5.956679ms)
ℹ tests 12
ℹ suites 2
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 139.58272

$ git add challenges/challenge-10-debugging/part-1-wont-run facts.json && git commit -m "Challenge 10 part 1: five that never ran, fixed with evidence"
[main 5b0cf9f] Challenge 10 part 1: five that never ran, fixed with evidence
 8 files changed, 48 insertions(+), 22 deletions(-)
 create mode 100644 facts.json
```
