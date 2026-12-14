# Challenge 16, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The starter `reconcile.mjs` was tested first (1 pass, 7 fail), then the reference function was laid over it.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: the plan for the real Backup `nightly` (generation 1, no Jobs yet) is `create nightly-g1` (backoffLimit 2, owner Backup/nightly), delete nothing, status Pending; fed back its own Job, the plan creates and deletes nothing and the status is Running. The test passes (8 of 8) with no cluster.

```text
Part 2: a reconcile function
============================================================


# Test on the starter
$ node --test challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs
✖ a new Backup gets one Job and the status Pending (0.749274ms)
✖ an existing Job is not created twice, and its conditions set the phase (0.163787ms)
✖ a Job of an older generation is deleted and the new one created (0.116491ms)
✔ Jobs owned by another uid are left alone, even with a matching name (0.224194ms)
✖ retries 0 means try once, not the default (0.10045ms)
✖ a Backup being deleted gets no new work (0.128856ms)
✖ it settles: the Job it planned, fed back, gives an empty plan (0.136761ms)
✖ only the stray owned Job goes (0.108581ms)
ℹ tests 8
ℹ suites 0
ℹ pass 1
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 59.327888

✖ failing tests:

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:45:1
✖ a new Backup gets one Job and the status Pending (0.749274ms)
  Error: The Job needs an owner reference to Backup nightly with uid u-1 and controller true. Got undefined
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:55:118)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17)

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:65:1
✖ an existing Job is not created twice, and its conditions set the phase (0.163787ms)
  Error: nightly-g1 already exists and is owned by this Backup. Creating it again copies the database again. Got 1 Job(s) to create
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:70:39)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:79:1
✖ a Job of an older generation is deleted and the new one created (0.116491ms)
  Error: nightly-g1 belongs to generation 1, an old spec, so delete it. Got []
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:84:77)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:106:1
✖ retries 0 means try once, not the default (0.10045ms)
  Error: retries is 0, so backoffLimit must be 0. retries || 2 turns 0 into 2; check for undefined instead. Got 2
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:110:53)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:113:1
✖ a Backup being deleted gets no new work (0.128856ms)
  Error: A Backup with a deletionTimestamp gets nothing to create or delete; the garbage collector removes its Jobs. Got {"create":1,"delete":[]}
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:118:76)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:124:1
✖ it settles: the Job it planned, fed back, gives an empty plan (0.136761ms)
  Error: Fed back the Job it planned, your function must plan nothing more, or the operator creates a Job on every turn (AlreadyExists). Is there an owner reference with the Backup's uid on the Job you create? Got 1 to create and delete []
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:132:71)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:136:1
✖ only the stray owned Job goes (0.108581ms)
  Error: nightly-g0 is owned by this Backup but is not the wanted nightly-g1, so delete it, and only it. Got []
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs:142:77)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
(exit 1)

# Paste the function (the reference reconcile.mjs) and test again
$ cp -R challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/reference/. challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/ && rm -rf challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/reference   (the reference fix, laid over its parent)

$ git diff --stat -- challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/reconcile.mjs
 .../part-2-a-reconcile-function/reconcile.mjs      | 66 +++++++++++++++++-----
 1 file changed, 52 insertions(+), 14 deletions(-)

$ node --test challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs
✔ a new Backup gets one Job and the status Pending (0.791357ms)
✔ an existing Job is not created twice, and its conditions set the phase (0.217242ms)
✔ a Job of an older generation is deleted and the new one created (0.13632ms)
✔ Jobs owned by another uid are left alone, even with a matching name (0.18155ms)
✔ retries 0 means try once, not the default (0.15079ms)
✔ a Backup being deleted gets no new work (0.142839ms)
✔ it settles: the Job it planned, fed back, gives an empty plan (0.201359ms)
✔ only the stray owned Job goes (0.12336ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 54.005059

$ node challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/run.mjs
context guard: ok (kind-kc-c16)
Backup c16/nightly uid a1a67137-8343-4909-adc7-a738d3ffbe90 generation 1
Jobs in c16: none
plan: create nightly-g1 (backoffLimit 2, owner Backup/nightly), delete nothing, status Pending
fed back: create nothing, delete nothing, status Running
nothing was changed in the cluster

facts written: node toolkit/facts.js c16.p2   results: challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/results.md

$ node toolkit/facts.js c16.p2
c16.p2.dry_plan_create   = ["nightly-g1"]
c16.p2.dry_plan_delete   = []
c16.p2.dry_plan_phase    = "Pending"
c16.p2.owner_uid_matches = true
c16.p2.second_plan_empty = true

$ git add challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/reconcile.mjs challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/results.md facts.json && git commit -m "Challenge 16 part 2: a reconcile function"
[main eebe82c] Challenge 16 part 2: a reconcile function
 3 files changed, 70 insertions(+), 16 deletions(-)
```
