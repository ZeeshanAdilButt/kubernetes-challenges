# Challenge 16, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The README's two terminals were played by one script: the operator ran in the background with its log printed where the README says terminal A, and the kubectl lines ran in the foreground. Then `run.mjs` ran the whole sequence again by itself, as the README says.

Update 2026-12-14: No fix was proposed for this part.

Key numbers (one run, not a median): the first Job appeared **0.37 s** after the apply and the Backup reached Succeeded; a deleted Job was made again in **2.31 s**; after `retries: 3` the operator made `nightly-g2` and deleted `nightly-g1` (backoffLimit **3**); with the operator stopped nothing was made again for 10 s; the restarted operator caught up in **0.44 s** (nightly-g2 and weekly-g1); deleting the Backup with no operator removed its Jobs (garbage collector); deleting the CRD left **0** Jobs. The test passes (9 of 9).

```text
Part 3: a tiny operator
============================================================


# Test on the starter
$ node --test challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs
✖ files: prediction.json holds your guess (1.116875ms)
✔ git: prediction.json is committed (2.536711ms)
✖ facts: the operator makes the first Job, owned by the Backup (0.379139ms)
✖ facts: the status follows the Job to Succeeded (0.186763ms)
✖ facts: a deleted Job is made again (3.444078ms)
✖ facts: a spec change replaces the Job (0.241421ms)
✖ facts: nothing changes while the operator is stopped, and it catches up (0.175187ms)
✖ facts: the garbage collector follows the owner reference (0.939887ms)
✖ facts: deleting the CRD takes every Backup with it (0.204946ms)
ℹ tests 9
ℹ suites 0
ℹ pass 1
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 68.523476

✖ failing tests:

test at challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:40:1
✖ files: prediction.json holds your guess (1.116875ms)
  AssertionError [ERR_ASSERTION]: down_guess is null: write what happens to a Job deleted while the operator is stopped, and after it starts again, then commit prediction.json
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:50:10)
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

test at challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:60:1
✖ facts: the operator makes the first Job, owned by the Backup (0.379139ms)
  AssertionError [ERR_ASSERTION]: c16.p3.first_job_s is missing: run node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:61:13)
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

test at challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:66:1
✖ facts: the status follows the Job to Succeeded (0.186763ms)
  AssertionError [ERR_ASSERTION]: c16.p3.phase_final is missing: run node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:67:16)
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

test at challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:71:1
✖ facts: a deleted Job is made again (3.444078ms)
  AssertionError [ERR_ASSERTION]: c16.p3.recreate_s is missing: run node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:72:13)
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

test at challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:76:1
✖ facts: a spec change replaces the Job (0.241421ms)
  AssertionError [ERR_ASSERTION]: c16.p3.new_generation_job is missing: run node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:77:16)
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

test at challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:82:1
✖ facts: nothing changes while the operator is stopped, and it catches up (0.175187ms)
  AssertionError [ERR_ASSERTION]: c16.p3.no_recreate_while_down is missing: run node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs:83:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
[... 50 more lines of this output left out of this file; the full log is in the artifact ...]
# The guess (the reference value), committed before anything runs
$ cp -R challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/reference/. challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/ && rm -rf challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/prediction.json
{ "down_guess": "stays deleted while the operator is stopped, back within one turn of the restart" }

$ git add challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/prediction.json && git commit -m "Challenge 16 part 3: my guess"
[main e3152d0] Challenge 16 part 3: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# A: start the operator. B: ask for a backup and watch it
$ node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/operator.mjs   (terminal A, in the background)
$ kubectl --context kind-kc-c16 apply -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/nightly.yaml
backup.kapra.example/nightly created

$ kubectl get backups -n c16
NAME      DATABASE   PHASE     JOB          AGE
nightly   shop       Pending   nightly-g1   3s

$ kubectl get jobs -n c16 -l kapra.example/backup=nightly
NAME         STATUS    COMPLETIONS   DURATION   AGE
nightly-g1   Running   0/1           1s         1s

$ kubectl get backups -n c16
NAME      DATABASE   PHASE       JOB          AGE
nightly   shop       Succeeded   nightly-g1   12s

# B: delete its Job; the operator makes it again within one turn
$ kubectl --context kind-kc-c16 delete job nightly-g1 -n c16
job.batch "nightly-g1" deleted from c16 namespace

$ kubectl get jobs -n c16 -l kapra.example/backup=nightly
NAME         STATUS    COMPLETIONS   DURATION   AGE
nightly-g1   Running   0/1           1s         1s

# B: change the spec; generation 2 gets a new Job and the old one goes
$ kubectl --context kind-kc-c16 patch backup nightly -n c16 --type=merge -p '{"spec":{"retries":3}}'
backup.kapra.example/nightly patched

$ kubectl get jobs -n c16 -l kapra.example/backup=nightly
NAME         STATUS    COMPLETIONS   DURATION   AGE
nightly-g2   Running   0/1           5s         5s

$ kubectl get backups -n c16
NAME      DATABASE   PHASE     JOB          AGE
nightly   shop       Running   nightly-g2   20s

# A: stop the operator. B: delete the new Job; nothing makes it again
--- terminal A (operator log) ---
context guard: ok (kind-kc-c16)
11:54:45 operator: watching Backups in c16 every 2000 ms (Ctrl+C to stop)
11:54:50 c16/nightly: created Job nightly-g1
11:54:50 c16/nightly: status Pending, generation 1
11:54:52 c16/nightly: status Running, generation 1
11:54:58 c16/nightly: status Succeeded, generation 1
11:55:00 c16/nightly: created Job nightly-g1
11:55:01 c16/nightly: status Pending, generation 1
11:55:03 c16/nightly: created Job nightly-g2
11:55:03 c16/nightly: deleted Job nightly-g1
11:55:03 c16/nightly: status Pending, generation 2
11:55:05 c16/nightly: status Running, generation 2
--- end of terminal A ---

$ kubectl --context kind-kc-c16 delete job nightly-g2 -n c16
job.batch "nightly-g2" deleted from c16 namespace

$ kubectl get jobs -n c16 -l kapra.example/backup=nightly
No resources found in c16 namespace.

# A: start the operator again; the first turn makes the Job again
$ node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/operator.mjs   (terminal A, in the background)
$ kubectl get jobs -n c16 -l kapra.example/backup=nightly
NAME         STATUS    COMPLETIONS   DURATION   AGE
nightly-g2   Running   0/1           2s         2s

--- terminal A (operator log) ---
context guard: ok (kind-kc-c16)
11:55:18 operator: watching Backups in c16 every 2000 ms (Ctrl+C to stop)
11:55:19 c16/nightly: created Job nightly-g2
11:55:19 c16/nightly: status Pending, generation 2
11:55:21 c16/nightly: status Running, generation 2
--- end of terminal A ---

# B: delete the Backup with no operator; the garbage collector follows the owner reference
$ kubectl --context kind-kc-c16 delete backup nightly -n c16
backup.kapra.example "nightly" deleted from c16 namespace

$ kubectl get jobs -n c16 -l kapra.example/backup=nightly
No resources found in c16 namespace.

# Record it (operator stopped), the facts, the test
$ node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs
context guard: ok (kind-kc-c16)
step 1: start the operator, apply nightly
  operator | context guard: ok (kind-kc-c16)
  operator | 11:55:22 operator: watching Backups in c16 every 2000 ms (Ctrl+C to stop)
  operator | 11:55:22 c16/nightly: created Job nightly-g1
  operator | 11:55:22 c16/nightly: status Pending, generation 1
step 2: wait for phase Succeeded
  operator | 11:55:24 c16/nightly: status Running, generation 1
  operator | 11:55:31 c16/nightly: status Succeeded, generation 1
step 3: delete Job nightly-g1
  operator | 11:55:33 c16/nightly: created Job nightly-g1
  operator | 11:55:33 c16/nightly: status Pending, generation 1
step 4: patch spec.retries to 3
  operator | 11:55:35 c16/nightly: created Job nightly-g2
  operator | 11:55:35 c16/nightly: deleted Job nightly-g1
step 5: stop the operator, delete nightly-g2, apply weekly, wait 10 s
  operator | 11:55:35 c16/nightly: status Pending, generation 2
  operator | 11:55:37 operator: stopped
step 6: start the operator again
  operator | context guard: ok (kind-kc-c16)
  operator | 11:55:47 operator: watching Backups in c16 every 2000 ms (Ctrl+C to stop)
  operator | 11:55:48 c16/nightly: created Job nightly-g2
  operator | 11:55:48 c16/weekly: created Job weekly-g1
  operator | 11:55:48 c16/weekly: status Pending, generation 1
step 7: stop the operator, delete Backup weekly
  operator | 11:55:50 operator: stopped
step 8: delete the CRD, then apply part 1's crd.yaml again

first Job after apply:       0.37 s
phase:                       Succeeded, observedGeneration 1
deleted Job made again in:   2.31 s
after retries 3:             nightly-g2 created, nightly-g1 deleted, backoffLimit 3
operator stopped, 10 s:      no Job made again, weekly waits
operator started, caught up: 0.44 s (nightly-g2 and weekly-g1)
Backup deleted, no operator: its Jobs gone (garbage collector)
CRD deleted:                 0 Jobs left; CRD applied again: 0 Backups
owner of the first Job:      Backup/nightly

facts written: node toolkit/facts.js c16.p3   results: challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/results.md

$ node toolkit/facts.js c16.p3
c16.p3.backoff_limit_g2          = 3
c16.p3.backups_after_crd_reapply = 0
c16.p3.catch_up_s                = 0.44
c16.p3.caught_up_after_restart   = true
c16.p3.first_job_s               = 0.37
c16.p3.gc_without_operator       = true
c16.p3.jobs_after_crd_delete     = 0
c16.p3.new_generation_job        = "nightly-g2"
c16.p3.no_recreate_while_down    = true
c16.p3.observed_generation       = 1
c16.p3.old_job_deleted           = true
c16.p3.owner_kind_name           = "Backup/nightly"
c16.p3.phase_final               = "Succeeded"
c16.p3.recreate_s                = 2.31

$ node --test challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs
✔ files: prediction.json holds your guess (0.832136ms)
✔ git: prediction.json is committed (2.271632ms)
✔ facts: the operator makes the first Job, owned by the Backup (0.359066ms)
✔ facts: the status follows the Job to Succeeded (0.176215ms)
✔ facts: a deleted Job is made again (0.198296ms)
✔ facts: a spec change replaces the Job (0.166923ms)
✔ facts: nothing changes while the operator is stopped, and it catches up (0.269239ms)
✔ facts: the garbage collector follows the owner reference (0.113437ms)
✔ facts: deleting the CRD takes every Backup with it (0.183433ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 62.023434

$ git add challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/results.md facts.json && git commit -m "Challenge 16 part 3: a tiny operator"
[main 0a6af83] Challenge 16 part 3: a tiny operator
 2 files changed, 52 insertions(+), 2 deletions(-)
```
