# Challenge 9, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference workflow copied to `.github/workflows/challenge-9.yml` (the kind load step, `--wait --timeout 180s` and the four pinned SHAs of the README). The four `git ls-remote` lines in the record are the ones the README asks for.

Key numbers: on the starter workflow `ci-local.mjs` ran steps 1 to 4 and step 5 `Smoke test` failed after **120.2 s** with `ImagePullBackOff` and `ErrImagePull` (the image was never loaded into the kind node). On the fixed workflow all **6 steps** pass in **5.3 s** in total (the install step took 1.4 s, the smoke test 2.9 s), `helm test` gave `Succeeded` and **4 of 4** actions are pinned. The test passes. The docker builds were served from the cache of part 1, so their time is much shorter than on a cold laptop.

```text
Part 2: a CI job on kind
==================================================================

# Steps 1 and 2: copy the starter workflow to .github/workflows
$ mkdir -p .github/workflows

$ cp challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/challenge-9.yml .github/workflows/challenge-9.yml

# Step 3: the test fails on the three faults
$ node --test challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs
▶ files
  ✔ the workflow is in .github/workflows (1.957606ms)
  ✔ the job runs on ubuntu-latest (0.356745ms)
  ✖ every action is pinned to a full commit SHA (1.121309ms)
  ✔ the kind action makes kc-c9 from the toolkit's one-node config (1.283361ms)
  ✔ setup-helm installs a fixed Helm 4 version (0.274292ms)
  ✖ the built image is loaded into the kind node before the install (0.381851ms)
  ✖ the install waits, with a timeout, for the image it built (0.431556ms)
  ✔ the token can only read, and no secret is used (0.282941ms)
✖ files (7.318609ms)
▶ facts
  ✖ every run step passed on kc-c9 (0.541717ms)
  ✖ the run used pinned actions and loaded the image (0.281358ms)
  ✖ the smoke test passed (0.205526ms)
✖ facts (1.494094ms)
ℹ tests 11
ℹ suites 2
ℹ pass 5
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 87.569174

✖ failing tests:

test at challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:40:3
✖ every action is pinned to a full commit SHA (1.121309ms)
  AssertionError [ERR_ASSERTION]: actions/checkout@v7 is not pinned to a 40-character commit SHA: look it up with git ls-remote https://github.com/actions/checkout refs/tags/v7
  actions/setup-node@v7 is not pinned to a 40-character commit SHA: look it up with git ls-remote https://github.com/actions/setup-node refs/tags/v7
  azure/setup-helm@v5 is not pinned to a 40-character commit SHA: look it up with git ls-remote https://github.com/azure/setup-helm refs/tags/v5
  helm/kind-action@v1 is not pinned to a 40-character commit SHA: look it up with git ls-remote https://github.com/helm/kind-action refs/tags/v1
  
  4 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:48:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 4,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:66:3
✖ the built image is loaded into the kind node before the install (0.381851ms)
  AssertionError [ERR_ASSERTION]: no step loads the image into the kind node: add a step after the build that runs kind load docker-image daftar-api:1.0.0-ci --name kc-c9
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:72:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: -1,
    expected: -1,
    operator: 'notStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:80:3
✖ the install waits, with a timeout, for the image it built (0.431556ms)
  AssertionError [ERR_ASSERTION]: the install has no --wait and no --timeout: without them Helm reports success before the Pods are ready; add --wait --timeout 180s
  
  2 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:86:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:107:3
✖ every run step passed on kc-c9 (0.541717ms)
  AssertionError [ERR_ASSERTION]: c9.p2.failed_step is missing: run node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:102:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:109:18)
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

test at challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:114:3
✖ the run used pinned actions and loaded the image (0.281358ms)
  AssertionError [ERR_ASSERTION]: c9.p2.uses_pinned_count is missing: run node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:102:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:116:18)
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

test at challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:120:3
✖ the smoke test passed (0.205526ms)
  AssertionError [ERR_ASSERTION]: c9.p2.helm_test_phase is missing: run node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:102:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs:122:18)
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

# Step 4: ci-local.mjs on the starter workflow: step 5 Smoke test fails after 120 s
$ node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs
context guard: ok (kind-kc-c9)
context kind-kc-c9: ok
skip  actions/checkout@v7  (local: your working copy)
skip  actions/setup-node@v7  (local: node v24)
skip  azure/setup-helm@v5  (local: helm v4)
skip  helm/kind-action@v1  (local: kc-c9 running)
clean start: namespace daftar-ci removed
step 1/5  Build the image
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.2s

#3 [internal] load .dockerignore
#3 transferring context: 62B done
#3 DONE 0.0s

#4 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 58B done
#5 DONE 0.0s

#6 [2/3] WORKDIR /app
#6 CACHED

#7 [3/3] COPY server.mjs pg.mjs ./
#7 CACHED

#8 exporting to image
#8 exporting layers done
#8 writing image sha256:ef50f9f888c200b25d8a79233fc2d25b21be0dd6ec603a1f1f023b51e0d621bd done
#8 naming to docker.io/library/daftar-api:1.0.0-ci done
#8 DONE 0.0s
step 1/5  Build the image  ok in 0.3 s
step 2/5  Lint the chart
==> Linting challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed
step 2/5  Lint the chart  ok in 0 s
step 3/5  Template tests
▶ helm template
  ✔ defaults: image by tag and the probe paths (32.60374ms)
  ✔ defaults: resources from values (29.39506ms)
  ✔ replicaCount from --set (27.450978ms)
  ✔ memory limit from --set (33.756372ms)
  ✔ image by digest (28.749426ms)
  ✔ Service selects the Pods (29.457121ms)
  ✔ the Service port comes from values (29.784039ms)
✔ helm template (212.345298ms)
ℹ tests 7
ℹ suites 1
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 260.547294
step 3/5  Template tests  ok in 0.3 s
step 4/5  Install on kind
Release "daftar-api" does not exist. Installing it now.
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:11:35 2026
NAMESPACE: daftar-ci
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
step 4/5  Install on kind  ok in 0.2 s
step 5/5  Smoke test
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:11:35 2026
NAMESPACE: daftar-ci
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
TEST SUITE:     daftar-api-test-ready
Last Started:   Mon Dec 14 11:11:35 2026
Last Completed: Mon Dec 14 11:13:35 2026
Phase:          Failed

Error: resource Pod/daftar-ci/daftar-api-test-ready not ready. status: InProgress, message: Pod in progress
context deadline exceeded
unable to get logs for pod daftar-api-test-ready, container check: container "check" in pod "daftar-api-test-ready" is waiting to start: image can't be pulled
step 5/5  Smoke test  FAIL in 120.2 s
facts written: c9.p2
(exit 1)

# Step 5: ImagePullBackOff
$ kubectl --context kind-kc-c9 -n daftar-ci get pods
NAME                          READY   STATUS             RESTARTS   AGE
daftar-api-7c64ff5669-8cb5w   0/1     ImagePullBackOff   0          2m
daftar-api-7c64ff5669-wqzxm   0/1     ImagePullBackOff   0          2m
daftar-api-test-ready         0/1     ErrImagePull       0          2m

# Step 6: the events
$ kubectl --context kind-kc-c9 -n daftar-ci describe pod -l app.kubernetes.io/name=daftar-api | tail -n 25
      memory:   128Mi
    Liveness:   http-get http://:8080/health delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Readiness:  http-get http://:8080/ready delay=0s timeout=1s period=2s successThreshold=1 failureThreshold=3
    Environment:
      VERSION:  1.0.0
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-md2hg (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True 
  Initialized                 True 
  Ready                       False 
  ContainersReady             False 
  PodScheduled                True 
Volumes:
  kube-api-access-md2hg:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s

# Steps 8 to 11: look up the four action SHAs
$ git ls-remote https://github.com/actions/checkout refs/tags/v7.0.1
3d3c42e5aac5ba805825da76410c181273ba90b1	refs/tags/v7.0.1

$ git ls-remote https://github.com/actions/setup-node refs/tags/v7.1.0
949feb2413d6458794dcd2491c4babbbce0c15c1	refs/tags/v7.1.0

$ git ls-remote https://github.com/azure/setup-helm refs/tags/v5.1.0
2f5e7bc67f1f9972ab16657bb795f36d8f04de0e	refs/tags/v5.1.0

$ git ls-remote https://github.com/helm/kind-action refs/tags/v1.15.2
ea822c7bf1874f08e5a491df991c228edffc3376	refs/tags/v1.15.2

# Steps 7 and 12: the fixed workflow (kind load step, --wait --timeout 180s, four pinned SHAs)
$ cp challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/reference/challenge-9.yml .github/workflows/challenge-9.yml   (the reference fix of this file)

$ diff challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/challenge-9.yml .github/workflows/challenge-9.yml
21,22c21,22
<       - uses: actions/checkout@v7
<       - uses: actions/setup-node@v7
---
>       - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
>       - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
25c25
<       - uses: azure/setup-helm@v5
---
>       - uses: azure/setup-helm@2f5e7bc67f1f9972ab16657bb795f36d8f04de0e # v5.1.0
28c28
<       - uses: helm/kind-action@v1
---
>       - uses: helm/kind-action@ea822c7bf1874f08e5a491df991c228edffc3376 # v1.15.2
34a35,36
>       - name: Load it into the kind node
>         run: kind load docker-image daftar-api:1.0.0-ci --name kc-c9
39,40c41,42
<       - name: Install on kind
<         run: helm upgrade --install daftar-api challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --namespace daftar-ci --create-namespace --set image.tag=1.0.0-ci
---
>       - name: Install on kind and wait
>         run: helm upgrade --install daftar-api challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --namespace daftar-ci --create-namespace --set image.tag=1.0.0-ci --wait --timeout 180s
(exit 1)

# Step 13: ci-local.mjs on the fixed workflow
$ node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs
context guard: ok (kind-kc-c9)
context kind-kc-c9: ok
skip  actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1  (local: your working copy)
skip  actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1  (local: node v24)
skip  azure/setup-helm@2f5e7bc67f1f9972ab16657bb795f36d8f04de0e  (local: helm v4)
skip  helm/kind-action@ea822c7bf1874f08e5a491df991c228edffc3376  (local: kc-c9 running)
clean start: namespace daftar-ci removed
step 1/6  Build the image
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.2s

#3 [internal] load .dockerignore
#3 transferring context: 62B done
#3 DONE 0.0s

#4 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 58B done
#5 DONE 0.0s

#6 [2/3] WORKDIR /app
#6 CACHED

#7 [3/3] COPY server.mjs pg.mjs ./
#7 CACHED

#8 exporting to image
#8 exporting layers done
#8 writing image sha256:ef50f9f888c200b25d8a79233fc2d25b21be0dd6ec603a1f1f023b51e0d621bd done
#8 naming to docker.io/library/daftar-api:1.0.0-ci done
#8 DONE 0.0s
step 1/6  Build the image  ok in 0.3 s
step 2/6  Load it into the kind node
Image with ID: sha256:ef50f9f888c200b25d8a79233fc2d25b21be0dd6ec603a1f1f023b51e0d621bd already present on the node kc-c9-control-plane but is missing the tag docker.io/library/daftar-api:1.0.0-ci. re-tagging...
step 2/6  Load it into the kind node  ok in 0.1 s
step 3/6  Lint the chart
==> Linting challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed
step 3/6  Lint the chart  ok in 0 s
step 4/6  Template tests
▶ helm template
  ✔ defaults: image by tag and the probe paths (33.235785ms)
  ✔ defaults: resources from values (28.918855ms)
  ✔ replicaCount from --set (29.672744ms)
  ✔ memory limit from --set (29.312733ms)
  ✔ image by digest (28.630354ms)
  ✔ Service selects the Pods (31.311005ms)
  ✔ the Service port comes from values (31.365381ms)
✔ helm template (213.506549ms)
ℹ tests 7
ℹ suites 1
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 259.874199
step 4/6  Template tests  ok in 0.3 s
step 5/6  Install on kind and wait
Release "daftar-api" does not exist. Installing it now.
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:13:48 2026
NAMESPACE: daftar-ci
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
step 5/6  Install on kind and wait  ok in 1.4 s
step 6/6  Smoke test
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:13:48 2026
NAMESPACE: daftar-ci
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
TEST SUITE:     daftar-api-test-ready
Last Started:   Mon Dec 14 11:13:49 2026
Last Completed: Mon Dec 14 11:13:52 2026
Phase:          Succeeded

POD LOGS: daftar-api-test-ready (check)
ready 200

step 6/6  Smoke test  ok in 2.9 s
facts written: c9.p2

# Step 14: the facts
$ node toolkit/facts.js c9.p2
c9.p2.failed_step       = ""
c9.p2.helm_test_phase   = "Succeeded"
c9.p2.kind_load_present = true
c9.p2.run_steps_count   = 6
c9.p2.step_s            = {"Build the image":0.3,"Load it into the kind node":0.1,"Lint the chart":0,"Template tests":0.3,"Install on kind and wait":1.4,"Smoke test":2.9}
c9.p2.steps_passed      = 6
c9.p2.total_s           = 5.3
c9.p2.uses_count        = 4
c9.p2.uses_pinned_count = 4

# Step 15: the test passes
$ node --test challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs
▶ files
  ✔ the workflow is in .github/workflows (1.372167ms)
  ✔ the job runs on ubuntu-latest (0.365196ms)
  ✔ every action is pinned to a full commit SHA (0.396881ms)
  ✔ the kind action makes kc-c9 from the toolkit's one-node config (1.025221ms)
  ✔ setup-helm installs a fixed Helm 4 version (0.29351ms)
  ✔ the built image is loaded into the kind node before the install (0.394556ms)
  ✔ the install waits, with a timeout, for the image it built (0.41698ms)
  ✔ the token can only read, and no secret is used (0.318896ms)
✔ files (5.630278ms)
▶ facts
  ✔ every run step passed on kc-c9 (0.359543ms)
  ✔ the run used pinned actions and loaded the image (0.213544ms)
  ✔ the smoke test passed (0.162104ms)
✔ facts (0.962476ms)
ℹ tests 11
ℹ suites 2
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 95.518061

$ git add .github challenges/challenge-9-shipping/part-2-a-ci-job-on-kind facts.json && git commit -m "Challenge 9 part 2: a CI job that checks the install"
[main f5d3588] Challenge 9 part 2: a CI job that checks the install
 3 files changed, 83 insertions(+), 3 deletions(-)
 create mode 100644 .github/workflows/challenge-9.yml
```
