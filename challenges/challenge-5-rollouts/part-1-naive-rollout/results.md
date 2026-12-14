# Challenge 5, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. cloud-provider-kind ran with the README's command only: the load balancer was reachable without removing the control-plane node label. The guess (40, the reference value) was committed before the run.

Key numbers (3 trials): failed requests **71, 47 and 77** (median **71**, guess 40), all connection resets, no 5xx; about 306 requests in the median trial; the rollout took 1.7 s. The test passes (5 of 5).

```text
==================================================================
Part 1: the naive rollout under load
==================================================================

# Step 6: the test fails on purpose
$ node --test challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs
▶ files
  ✖ prediction.json holds your guess (1.072522ms)
  ✔ deployment.yaml stays naive: part 1 is the control (3.146939ms)
✖ files (5.498596ms)
▶ facts
  ✖ the run sent requests (0.543232ms)
  ✖ three trials were recorded (0.378673ms)
  ✖ the rollout happened under load (0.44285ms)
✖ facts (2.165926ms)
ℹ tests 5
ℹ suites 2
ℹ pass 1
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 112.340303

✖ failing tests:

test at challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:14:3
✖ prediction.json holds your guess (1.072522ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json (a whole number of failed requests, 0 or more) and commit it before the run
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:17:12)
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

test at challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:31:3
✖ the run sent requests (0.543232ms)
  AssertionError [ERR_ASSERTION]: c5.p1.total_requests is missing: run node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:32:15)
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

test at challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:35:3
✖ three trials were recorded (0.378673ms)
  AssertionError [ERR_ASSERTION]: c5.p1.failed_requests_trials is missing: run node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:36:15)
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

test at challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:40:3
✖ the rollout happened under load (0.44285ms)
  AssertionError [ERR_ASSERTION]: c5.p1.versions_seen_count is missing: run node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/checks.mjs:65:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs:41:15)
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

# Steps 7 to 9: the guess (the reference value), committed before the run
$ cp -R challenges/challenge-5-rollouts/part-1-naive-rollout/reference/. challenges/challenge-5-rollouts/part-1-naive-rollout/ && rm -rf challenges/challenge-5-rollouts/part-1-naive-rollout/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-5-rollouts/part-1-naive-rollout/prediction.json
{ "failed_requests_guess": 40 }

$ git add challenges/challenge-5-rollouts/part-1-naive-rollout/prediction.json && git commit -m "Challenge 5 part 1: my guess"
[main 411c70b] Challenge 5 part 1: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Step 10: run.mjs (about 3 minutes)
$ node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs
context guard: ok (kind-kc-c5)
applied service.yaml and deployment.yaml from part-1-naive-rollout
load: http://172.18.0.3:80   target 80 requests a second
trial 1: requests 306   failed 71   (refused 0, reset 71, timeout 0, 5xx 0)
versions: 1.0.0 101, 1.0.1 18
rollout took 1.6 s
trial 2: requests 294   failed 47   (refused 0, reset 47, timeout 0, 5xx 0)
versions: 1.0.1 109, 1.0.2 18
rollout took 1.7 s
trial 3: requests 318   failed 77   (refused 0, reset 77, timeout 0, 5xx 0)
versions: 1.0.2 109, 1.0.3 12
rollout took 1.8 s
restarts during the run: 0
median of 3 trials: failed 71, rollout 1.7 s
facts written: c5.p1

# Step 12: the facts
$ node toolkit/facts.js c5.p1
c5.p1.failed_requests            = 71
c5.p1.failed_requests_trials     = [71,47,77]
c5.p1.http5xx_requests           = 0
c5.p1.prediction_failed_requests = 40
c5.p1.refused_requests           = 0
c5.p1.reset_requests             = 71
c5.p1.restarts_count             = 0
c5.p1.rollout_s                  = 1.7
c5.p1.timeout_requests           = 0
c5.p1.total_requests             = 306
c5.p1.versions_seen_count        = 2

# Step 13: the test passes
$ node --test challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs
▶ files
  ✔ prediction.json holds your guess (0.424492ms)
  ✔ deployment.yaml stays naive: part 1 is the control (1.585677ms)
✔ files (2.643356ms)
▶ facts
  ✔ the run sent requests (0.132761ms)
  ✔ three trials were recorded (0.079039ms)
  ✔ the rollout happened under load (0.05954ms)
✔ facts (0.46997ms)
ℹ tests 5
ℹ suites 2
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 53.825189

$ git add -A challenges/challenge-5-rollouts/part-1-naive-rollout && git commit -m "Challenge 5 part 1: the naive rollout"
[main fae4547] Challenge 5 part 1: the naive rollout
 3 files changed, 21 insertions(+), 33 deletions(-)
 delete mode 100644 challenges/challenge-5-rollouts/part-1-naive-rollout/reference/deployment.yaml
 delete mode 100644 challenges/challenge-5-rollouts/part-1-naive-rollout/reference/prediction.json
```
