# Challenge 8, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276007714 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid the reference files over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose). The three faults of `kapra-policies.yaml` were fixed at steps 9, 13 and 17: the first two with `sed` on the starter, the third by laying the reference file over it.

Key numbers: 2 CoreDNS Pods; 5 policies in kapra and they match the file; api to Postgres `allowed`, web to api `allowed` with `/items` **200**; web to Postgres, intruder to api, intruder to Postgres and outsider to Postgres all `blocked`; a blocked try shows `no answer in 3 s` (a dropped packet, not a refusal); the api stayed ready after the deny. The test passes (19 of 19).

```text
==================================================================
Part 3: default deny
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-8-security/part-3-default-deny/test.mjs
▶ files
  ✔ default-deny-all still denies both directions for every Pod (2.947664ms)
  ✖ allow-dns selects CoreDNS in kube-system on UDP 53 and TCP 53 (2.184237ms)
  ✖ allow-api-to-postgres points at app: postgres in kapra-data (3.45942ms)
  ✖ the web Pods may send to the api (0.711327ms)
  ✔ no rule allows everything in a direction (0.474508ms)
  ✔ kapra-data-policies.yaml is unchanged (0.333575ms)
✖ files (12.109415ms)
▶ facts
  ✖ c8.p3.policies_match_file is true (0.516249ms)
  ✖ c8.p3.intruder_dns is allowed (0.186207ms)
  ✖ c8.p3.api_to_postgres is allowed (0.170815ms)
  ✖ c8.p3.web_to_api is allowed (0.196138ms)
  ✖ c8.p3.web_items_status is 200 (0.152098ms)
  ✖ c8.p3.web_to_postgres is blocked (0.1698ms)
  ✖ c8.p3.intruder_to_api is blocked (0.129017ms)
  ✖ c8.p3.intruder_to_postgres is blocked (0.079135ms)
  ✖ c8.p3.outsider_to_postgres is blocked (0.084568ms)
  ✖ c8.p3.api_ready_after_deny is true (0.097828ms)
  ✖ c8.p3.kube_dns_pods is 1 or more (0.175246ms)
  ✖ c8.p3.policies_kapra is 5 or more (0.176557ms)
  ✖ c8.p3.blocked_error is recorded (0.195129ms)
✖ facts (2.838096ms)
ℹ tests 19
ℹ suites 2
ℹ pass 3
ℹ fail 16
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 79.076735

✖ failing tests:

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:31:3
✖ allow-dns selects CoreDNS in kube-system on UDP 53 and TCP 53 (2.184237ms)
  AssertionError [ERR_ASSERTION]: no Pod in kube-system carries k8s-app: coredns; CoreDNS Pods carry k8s-app: kube-dns
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:37:12)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:42:3
✖ allow-api-to-postgres points at app: postgres in kapra-data (3.45942ms)
  AssertionError [ERR_ASSERTION]: the podSelector alone means Pods in kapra: add a namespaceSelector for kapra-data in the same entry, with no dash before podSelector
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:48:12)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:51:3
✖ the web Pods may send to the api (0.711327ms)
  AssertionError [ERR_ASSERTION]: nothing lets the web Pods send to the api: a connection needs egress at the sender as well as ingress at the api
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:55:12)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.policies_match_file is true (0.516249ms)
  AssertionError [ERR_ASSERTION]: c8.p3.policies_match_file is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.intruder_dns is allowed (0.186207ms)
  AssertionError [ERR_ASSERTION]: c8.p3.intruder_dns is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.api_to_postgres is allowed (0.170815ms)
  AssertionError [ERR_ASSERTION]: c8.p3.api_to_postgres is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.web_to_api is allowed (0.196138ms)
  AssertionError [ERR_ASSERTION]: c8.p3.web_to_api is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.web_items_status is 200 (0.152098ms)
  AssertionError [ERR_ASSERTION]: c8.p3.web_items_status is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.web_to_postgres is blocked (0.1698ms)
  AssertionError [ERR_ASSERTION]: c8.p3.web_to_postgres is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.intruder_to_api is blocked (0.129017ms)
  AssertionError [ERR_ASSERTION]: c8.p3.intruder_to_api is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.intruder_to_postgres is blocked (0.079135ms)
  AssertionError [ERR_ASSERTION]: c8.p3.intruder_to_postgres is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.outsider_to_postgres is blocked (0.084568ms)
  AssertionError [ERR_ASSERTION]: c8.p3.outsider_to_postgres is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:103:5
✖ c8.p3.api_ready_after_deny is true (0.097828ms)
  AssertionError [ERR_ASSERTION]: c8.p3.api_ready_after_deny is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:104:17)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:108:3
✖ c8.p3.kube_dns_pods is 1 or more (0.175246ms)
  AssertionError [ERR_ASSERTION]: c8.p3.kube_dns_pods is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:109:15)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:112:3
✖ c8.p3.policies_kapra is 5 or more (0.176557ms)
  AssertionError [ERR_ASSERTION]: c8.p3.policies_kapra is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:113:15)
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

test at challenges/challenge-8-security/part-3-default-deny/test.mjs:116:3
✖ c8.p3.blocked_error is recorded (0.195129ms)
  AssertionError [ERR_ASSERTION]: c8.p3.blocked_error is missing: run node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
      at get (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:99:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-8-security/part-3-default-deny/test.mjs:117:25)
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

# Steps 2 and 3: the CoreDNS labels and the kube-dns Service
$ kubectl get pods -n kube-system --show-labels
NAME                                          READY   STATUS    RESTARTS   AGE     LABELS
coredns-559f6c778d-stsnd                      1/1     Running   0          2m41s   k8s-app=kube-dns,pod-template-hash=559f6c778d
coredns-559f6c778d-t5wtd                      1/1     Running   0          2m41s   k8s-app=kube-dns,pod-template-hash=559f6c778d
etcd-kc-c8-control-plane                      1/1     Running   0          2m49s   component=etcd,tier=control-plane
kindnet-zkfgh                                 1/1     Running   0          2m42s   app=kindnet,controller-revision-hash=7cb7cd8d5,k8s-app=kindnet,pod-template-generation=1,tier=node
kube-apiserver-kc-c8-control-plane            1/1     Running   0          2m49s   component=kube-apiserver,tier=control-plane
kube-controller-manager-kc-c8-control-plane   1/1     Running   0          2m49s   component=kube-controller-manager,tier=control-plane
kube-proxy-7clq8                              1/1     Running   0          2m42s   controller-revision-hash=6f6bf99bf5,k8s-app=kube-proxy,pod-template-generation=1
kube-scheduler-kc-c8-control-plane            1/1     Running   0          2m49s   component=kube-scheduler,tier=control-plane

$ kubectl get svc kube-dns -n kube-system
NAME       TYPE        CLUSTER-IP   EXTERNAL-IP   PORT(S)                  AGE
kube-dns   ClusterIP   10.96.0.10   <none>        53/UDP,53/TCP,9153/TCP   2m49s

# Step 4: no policy yet, so the network is open
$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/intruder --to daftar-api.kapra.svc.cluster.local:8080
context kind-kc-c8: ok
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local:8080
try 1: connected
allowed

# Steps 5 to 7: the database's half, then the starter policies of kapra
$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-data-policies.yaml
networkpolicy.networking.k8s.io/default-deny-ingress created
networkpolicy.networking.k8s.io/allow-api-to-postgres created

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
networkpolicy.networking.k8s.io/default-deny-all created
networkpolicy.networking.k8s.io/allow-dns created
networkpolicy.networking.k8s.io/allow-web-to-api created
networkpolicy.networking.k8s.io/allow-api-to-postgres created

$ kubectl get networkpolicy -n kapra
NAME                    POD-SELECTOR     AGE
allow-api-to-postgres   app=daftar-api   1s
allow-dns               <none>           1s
allow-web-to-api        app=daftar-api   1s
default-deny-all        <none>           1s

# Step 8: no DNS, so a name error
$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-api --to postgres.kapra-data.svc.cluster.local:5432
context kind-kc-c8: ok
probe kapra/daftar-api -> postgres.kapra-data.svc.cluster.local:5432
try 1: name lookup failed
try 2: name lookup failed
try 3: name lookup failed
blocked: name lookup failed
(exit 2)

# Steps 9 and 10: allow-dns selects the labels of step 2 (first fault: k8s-app: kube-dns)
$ sed -i 's/k8s-app: coredns/k8s-app: kube-dns/' challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml

$ git diff -- challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
diff --git a/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml b/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
index 9b212e9..7436f58 100644
--- a/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
+++ b/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
@@ -30,7 +30,7 @@ spec:
               kubernetes.io/metadata.name: kube-system
           podSelector:
             matchLabels:
-              k8s-app: coredns
+              k8s-app: kube-dns
       ports:
         - protocol: UDP
           port: 53

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
networkpolicy.networking.k8s.io/default-deny-all unchanged
networkpolicy.networking.k8s.io/allow-dns configured
networkpolicy.networking.k8s.io/allow-web-to-api unchanged
networkpolicy.networking.k8s.io/allow-api-to-postgres unchanged

# Step 11: DNS works, the database rule is too narrow
$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-api --to postgres.kapra-data.svc.cluster.local:5432
context kind-kc-c8: ok
probe kapra/daftar-api -> postgres.kapra-data.svc.cluster.local:5432
try 1: no answer in 3 s
try 2: no answer in 3 s
try 3: no answer in 3 s
blocked: no connection
(exit 2)

# Step 12: the To shows only PodSelector: app=postgres
$ kubectl describe networkpolicy allow-api-to-postgres -n kapra
Name:         allow-api-to-postgres
Namespace:    kapra
Created on:   2026-12-14 11:33:12 +0000 UTC
Labels:       kc.challenge=8
Annotations:  <none>
Spec:
  PodSelector:     app=daftar-api
  Not affecting ingress traffic
  Allowing egress traffic:
    To Port: 5432/TCP
    To:
      PodSelector: app=postgres
  Policy Types: Egress

# Steps 13 and 14: the Postgres Pods in kapra-data (second fault: namespaceSelector AND podSelector in one entry)
$ sed -i '77s/.*/        - namespaceSelector:\n            matchLabels:\n              kubernetes.io\/metadata.name: kapra-data\n          podSelector:/' challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml

$ git diff -- challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
diff --git a/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml b/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
index 9b212e9..0738abe 100644
--- a/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
+++ b/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
@@ -30,7 +30,7 @@ spec:
               kubernetes.io/metadata.name: kube-system
           podSelector:
             matchLabels:
-              k8s-app: coredns
+              k8s-app: kube-dns
       ports:
         - protocol: UDP
           port: 53
@@ -74,7 +74,10 @@ spec:
     - Egress
   egress:
     - to:
-        - podSelector:
+        - namespaceSelector:
+            matchLabels:
+              kubernetes.io/metadata.name: kapra-data
+          podSelector:
             matchLabels:
               app: postgres
       ports:

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
networkpolicy.networking.k8s.io/default-deny-all unchanged
networkpolicy.networking.k8s.io/allow-dns unchanged
networkpolicy.networking.k8s.io/allow-web-to-api unchanged
networkpolicy.networking.k8s.io/allow-api-to-postgres configured

# Step 15: the api reaches Postgres
$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-api --to postgres.kapra-data.svc.cluster.local:5432
context kind-kc-c8: ok
probe kapra/daftar-api -> postgres.kapra-data.svc.cluster.local:5432
try 1: connected
allowed

# Step 16: the web Pods have no egress yet
$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-web --to daftar-api.kapra.svc.cluster.local:8080
context kind-kc-c8: ok
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local:8080
try 1: no answer in 3 s
try 2: no answer in 3 s
try 3: no answer in 3 s
blocked: no connection
(exit 2)

# Steps 17 and 18: allow-web-to-api-egress (third fault: the reference file, laid over the whole file)
$ cp challenges/challenge-8-security/part-3-default-deny/reference/kapra-policies.yaml challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
diff --git a/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml b/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
index 9b212e9..9c4f2e2 100644
--- a/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
+++ b/challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
@@ -30,7 +30,7 @@ spec:
               kubernetes.io/metadata.name: kube-system
           podSelector:
             matchLabels:
-              k8s-app: coredns
+              k8s-app: kube-dns
       ports:
         - protocol: UDP
           port: 53
@@ -74,10 +74,36 @@ spec:
     - Egress
   egress:
     - to:
-        - podSelector:
+        - namespaceSelector:
+            matchLabels:
+              kubernetes.io/metadata.name: kapra-data
+          podSelector:
             matchLabels:
               app: postgres
       ports:
         - protocol: TCP
           port: 5432
-# The web Pods call the api. Is that allowed at both ends?
+---
+# The web Pods call the api. Is that allowed at both ends? Now it is: ingress at the api
+# (allow-web-to-api) and egress at the web Pods (this policy).
+apiVersion: networking.k8s.io/v1
+kind: NetworkPolicy
+metadata:
+  name: allow-web-to-api-egress
+  namespace: kapra
+  labels:
+    kc.challenge: "8"
+spec:
+  podSelector:
+    matchLabels:
+      app: daftar-web
+  policyTypes:
+    - Egress
+  egress:
+    - to:
+        - podSelector:
+            matchLabels:
+              app: daftar-api
+      ports:
+        - protocol: TCP
+          port: 8080

$ kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml
networkpolicy.networking.k8s.io/default-deny-all unchanged
networkpolicy.networking.k8s.io/allow-dns unchanged
networkpolicy.networking.k8s.io/allow-web-to-api unchanged
networkpolicy.networking.k8s.io/allow-api-to-postgres unchanged
networkpolicy.networking.k8s.io/allow-web-to-api-egress created

# Steps 19 to 22: the allows and the blocks
$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-web --to daftar-api.kapra.svc.cluster.local:8080
context kind-kc-c8: ok
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local:8080
try 1: connected
allowed

$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-web --http daftar-api.kapra.svc.cluster.local:8080/items
context kind-kc-c8: ok
probe kapra/daftar-web -> http://daftar-api.kapra.svc.cluster.local:8080/items
try 1: HTTP 200
allowed: HTTP 200

$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/intruder --to daftar-api.kapra.svc.cluster.local:8080
context kind-kc-c8: ok
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local:8080
try 1: no answer in 3 s
try 2: no answer in 3 s
try 3: no answer in 3 s
blocked: no connection
(exit 2)

$ node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from default/outsider --to postgres.kapra-data.svc.cluster.local:5432
context kind-kc-c8: ok
probe default/outsider -> postgres.kapra-data.svc.cluster.local:5432
try 1: no answer in 3 s
try 2: no answer in 3 s
try 3: no answer in 3 s
blocked: no connection
(exit 2)

# Step 23: the api is still ready
$ kubectl get pods -n kapra
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-85d7f48956-772p7   1/1     Running   0          87s

# Steps 24 to 26: run.mjs --record, the facts, the test
$ node challenges/challenge-8-security/part-3-default-deny/run.mjs --record
context kind-kc-c8: ok
CoreDNS Pods with k8s-app=kube-dns: 2   goal 1 or more
applied kapra-data-policies.yaml
NetworkPolicies in kapra: 5 (allow-api-to-postgres, allow-dns, allow-web-to-api, allow-web-to-api-egress, default-deny-all)   goal 5 or more
policies in kapra match kapra-policies.yaml: true   goal true
api restarted: rolled out
probe kapra/intruder -> lookup daftar-api.kapra.svc.cluster.local: allowed   goal allowed
probe kapra/daftar-api -> postgres.kapra-data.svc.cluster.local:5432: allowed   goal allowed
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local:8080: allowed   goal allowed
probe kapra/daftar-web -> http://daftar-api.kapra.svc.cluster.local:8080/items: allowed: HTTP 200   goal HTTP 200
probe kapra/daftar-web -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection   goal blocked
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local:8080: blocked: no connection   goal blocked
probe kapra/intruder -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection   goal blocked
probe default/outsider -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection   goal blocked
blocked_error: no answer in 3 s   recorded
api ready replicas after default deny: 1   goal 1 or more
facts written: c8.p3
results.md written

$ node toolkit/facts.js c8.p3
c8.p3.api_ready_after_deny = true
c8.p3.api_to_postgres      = "allowed"
c8.p3.blocked_error        = "no answer in 3 s"
c8.p3.intruder_dns         = "allowed"
c8.p3.intruder_to_api      = "blocked"
c8.p3.intruder_to_postgres = "blocked"
c8.p3.kube_dns_pods        = 2
c8.p3.outsider_to_postgres = "blocked"
c8.p3.policies_kapra       = 5
c8.p3.policies_match_file  = true
c8.p3.web_items_status     = 200
c8.p3.web_to_api           = "allowed"
c8.p3.web_to_postgres      = "blocked"

$ node --test challenges/challenge-8-security/part-3-default-deny/test.mjs
▶ files
  ✔ default-deny-all still denies both directions for every Pod (3.145611ms)
  ✔ allow-dns selects CoreDNS in kube-system on UDP 53 and TCP 53 (2.212825ms)
  ✔ allow-api-to-postgres points at app: postgres in kapra-data (1.204386ms)
  ✔ the web Pods may send to the api (0.756262ms)
  ✔ no rule allows everything in a direction (0.346464ms)
  ✔ kapra-data-policies.yaml is unchanged (0.823985ms)
✔ files (10.088164ms)
▶ facts
  ✔ c8.p3.policies_match_file is true (0.58647ms)
  ✔ c8.p3.intruder_dns is allowed (0.432092ms)
  ✔ c8.p3.api_to_postgres is allowed (0.186298ms)
  ✔ c8.p3.web_to_api is allowed (0.197567ms)
  ✔ c8.p3.web_items_status is 200 (0.092848ms)
  ✔ c8.p3.web_to_postgres is blocked (0.210301ms)
  ✔ c8.p3.intruder_to_api is blocked (0.087758ms)
  ✔ c8.p3.intruder_to_postgres is blocked (0.111502ms)
  ✔ c8.p3.outsider_to_postgres is blocked (0.310563ms)
  ✔ c8.p3.api_ready_after_deny is true (0.129567ms)
  ✔ c8.p3.kube_dns_pods is 1 or more (0.11762ms)
  ✔ c8.p3.policies_kapra is 5 or more (0.072564ms)
  ✔ c8.p3.blocked_error is recorded (0.20961ms)
✔ facts (6.457939ms)
ℹ tests 19
ℹ suites 2
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 87.339308
```
