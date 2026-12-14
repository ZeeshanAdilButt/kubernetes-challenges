# Challenge 12, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276113994 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `findings.md` (seven lines) laid over the starter. The first `run.mjs` stopped on the mirror Pod check: the Pod was still Terminating after 60 s, because README step 8 had deleted it a few seconds before. The record then shows the same drill by hand, where the new Pod appeared about 25 s after the delete, and the second `run.mjs`, which passes. The fix is now in the course (2026-12-14): `run.mjs` waits up to 120 s, and README step 15 tells the learner to wait a minute and run it again.

Key numbers: **4** static Pod files (etcd, kube-apiserver, kube-controller-manager, kube-scheduler), only kube-apiserver.yaml names `--etcd-servers`, **4** mirror Pods, etcdctl 3.7.0 is in the etcd image, the key `/registry/configmaps/c12/kapra-settings` starts with `k8s` then byte 0 and holds the greeting, the scheduler container id did not change after its mirror Pod was deleted. The test passes after the second `run.mjs`.

```text
Part 1: static Pods and an etcd key
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs
✖ findings.md is filled in (0.784571ms)
▶ facts from run.mjs
  ✖ four static Pod files, and only the API server names etcd (0.188557ms)
  ✖ the mirror Pod came back and the container did not change (0.082215ms)
  ✖ your ConfigMap, read from etcd (0.09212ms)
✖ facts from run.mjs (0.591187ms)
ℹ tests 4
ℹ suites 1
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 49.114549

✖ failing tests:

test at challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:17:1
✖ findings.md is filled in (0.784571ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:19:10)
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

test at challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:31:3
✖ four static Pod files, and only the API server names etcd (0.188557ms)
  AssertionError [ERR_ASSERTION]: c12.p1.static_pod_files is missing: run node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:27:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:32:18)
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

test at challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:37:3
✖ the mirror Pod came back and the container did not change (0.082215ms)
  AssertionError [ERR_ASSERTION]: c12.p1.mirror_recreated is missing: run node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:27:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:38:18)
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

test at challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:42:3
✖ your ConfigMap, read from etcd (0.09212ms)
  AssertionError [ERR_ASSERTION]: c12.p1.etcdctl_present is missing: run node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:27:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:43:18)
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

# Steps 2 and 3: the static Pod files and their mirror Pods
$ docker exec kc-c12-control-plane ls /etc/kubernetes/manifests
etcd.yaml
kube-apiserver.yaml
kube-controller-manager.yaml
kube-scheduler.yaml

$ kubectl get pods -n kube-system
NAME                                           READY   STATUS    RESTARTS   AGE
coredns-559f6c778d-7fqvb                       1/1     Running   0          27s
coredns-559f6c778d-9mbqz                       1/1     Running   0          26s
etcd-kc-c12-control-plane                      1/1     Running   0          34s
kindnet-78slj                                  1/1     Running   0          27s
kube-apiserver-kc-c12-control-plane            1/1     Running   0          34s
kube-controller-manager-kc-c12-control-plane   1/1     Running   0          34s
kube-proxy-mdxh9                               1/1     Running   0          27s
kube-scheduler-kc-c12-control-plane            1/1     Running   0          34s

# Steps 4 and 5: who names --etcd-servers, and how the scheduler finds the API server
$ docker exec kc-c12-control-plane grep -l -r etcd-servers /etc/kubernetes/manifests
/etc/kubernetes/manifests/kube-apiserver.yaml

$ docker exec kc-c12-control-plane grep -e "--kubeconfig" /etc/kubernetes/manifests/kube-scheduler.yaml
    - --kubeconfig=/etc/kubernetes/scheduler.conf

# Step 6: the mirror annotation
$ kubectl get pod kube-scheduler-kc-c12-control-plane -n kube-system -o jsonpath="{.metadata.annotations}"
{"kubernetes.io/config.hash":"eceaf1da04db124538f40423b28fc563","kubernetes.io/config.mirror":"eceaf1da04db124538f40423b28fc563","kubernetes.io/config.seen":"2026-12-14T11:30:51.482084242Z","kubernetes.io/config.source":"file"}
# Steps 7 to 10: delete the mirror Pod; the container does not change
$ docker exec kc-c12-control-plane crictl ps --name kube-scheduler
CONTAINER           IMAGE               CREATED             STATE               NAME                ATTEMPT             POD ID              POD                                   NAMESPACE
7db60fdfaea2a       1fabf80a1273a       39 seconds ago      Running             kube-scheduler      0                   450bf51a0b84e       kube-scheduler-kc-c12-control-plane   kube-system

$ kubectl --context kind-kc-c12 delete pod kube-scheduler-kc-c12-control-plane -n kube-system
pod "kube-scheduler-kc-c12-control-plane" deleted from kube-system namespace

$ kubectl get pod kube-scheduler-kc-c12-control-plane -n kube-system
NAME                                  READY   STATUS    RESTARTS   AGE
kube-scheduler-kc-c12-control-plane   0/1     Pending   0          0s

$ docker exec kc-c12-control-plane crictl ps --name kube-scheduler
CONTAINER           IMAGE               CREATED              STATE               NAME                ATTEMPT             POD ID              POD                                   NAMESPACE
7db60fdfaea2a       1fabf80a1273a       About a minute ago   Running             kube-scheduler      0                   450bf51a0b84e       kube-scheduler-kc-c12-control-plane   kube-system

# Steps 11 to 14: my ConfigMap in etcd (the value is binary: shown through cat -v, first 300 bytes)
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/settings.yaml
configmap/kapra-settings created

$ kubectl exec -n kube-system etcd-kc-c12-control-plane -- etcdctl version
etcdctl version: 3.7.0
API version: 3.7

$ kubectl exec -n kube-system etcd-kc-c12-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key get /registry/configmaps/c12 --prefix --keys-only
/registry/configmaps/c12/kapra-settings

/registry/configmaps/c12/kube-root-ca.crt


$ kubectl exec -n kube-system etcd-kc-c12-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key get /registry/configmaps/c12/kapra-settings --print-value-only | head -c 300 | cat -v
k8s^@
^O
^Bv1^R	ConfigMap^RM-a^D
M-@^D
^Nkapra-settings^R^@^Z^Cc12"^@*$6fc050da-584c-4e58-9072-27115ebb23c42^@8^@B^H^HM-DM-'M-^?M-X^F^P^@Z^R
^Lkc.challenge^R^B12bM-j^A
0kubectl.kubernetes.io/last-applied-configuration^RM-5^A{"apiVersion":"v1","data":{"greeting":"salam from kapra"},"kind":"ConfigMap","metadata":{"annotations":{},"labels":{"kc.
# findings.md: the seven lines (the reference author's text)
$ cp challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/reference/findings.md challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/findings.md   (the reference answer for this file)

# Steps 15 to 17: run.mjs, the facts, the test
$ node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs
context guard: ok (kind-kc-c12)
static Pod files:     4  (etcd.yaml, kube-apiserver.yaml, kube-controller-manager.yaml, kube-scheduler.yaml)
names etcd-servers:   kube-apiserver.yaml
mirror Pods:          4
mirror Pod recreated: no   scheduler container unchanged: yes
keys under /registry/configmaps/c12: 2
etcd key:             /registry/configmaps/c12/kapra-settings
value starts with:    k8s, then byte 0   contains salam from kapra: yes
mod_revision:         600   resourceVersion: 600   (equal: yes; note it, do not build on it)
facts written: c12.p1 (node toolkit/facts.js c12.p1)

$ node toolkit/facts.js c12.p1
c12.p1.configmap_resource_version    = "600"
c12.p1.etcd_key                      = "/registry/configmaps/c12/kapra-settings"
c12.p1.etcd_keys_in_c12              = 2
c12.p1.etcd_mod_revision             = 600
c12.p1.etcd_servers_files            = "kube-apiserver.yaml"
c12.p1.etcd_value_fourth_byte        = 0
c12.p1.etcd_value_has_greeting       = true
c12.p1.etcd_value_prefix             = "k8s"
c12.p1.etcdctl_present               = true
c12.p1.mirror_pods                   = 4
c12.p1.mirror_recreated              = false
c12.p1.rv_equals_mod_revision        = true
c12.p1.scheduler_container_unchanged = true
c12.p1.static_pod_file_names         = "etcd.yaml,kube-apiserver.yaml,kube-controller-manager.yaml,kube-scheduler.yaml"
c12.p1.static_pod_files              = 4

$ node --test challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs
✔ findings.md is filled in (0.735894ms)
▶ facts from run.mjs
  ✔ four static Pod files, and only the API server names etcd (0.228506ms)
  ✖ the mirror Pod came back and the container did not change (0.645728ms)
  ✔ your ConfigMap, read from etcd (0.096316ms)
✖ facts from run.mjs (1.378176ms)
ℹ tests 4
ℹ suites 1
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 53.521877

✖ failing tests:

test at challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:37:3
✖ the mirror Pod came back and the container did not change (0.645728ms)
  AssertionError [ERR_ASSERTION]: the scheduler's mirror Pod did not come back within 60 s
  
  false !== true
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs:38:12)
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
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# Diagnostic, not in the README: how the mirror Pod behaves after the delete (challenge bug 2 candidate)
$ kubectl get pod kube-scheduler-kc-c12-control-plane -n kube-system -o wide
NAME                                  READY   STATUS        RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
kube-scheduler-kc-c12-control-plane   1/1     Terminating   0          61s   172.18.0.2   kc-c12-control-plane   <none>           <none>

$ docker exec kc-c12-control-plane sh -c 'journalctl -u kubelet --no-pager | grep -i -E "mirror|kube-scheduler" | tail -n 25'
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: I1214 11:30:48.891373     233 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: E1214 11:30:48.906006     233 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"kube-controller-manager-kc-c12-control-plane\" is forbidden: no PriorityClass with name system-node-critical was found" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: I1214 11:30:48.906035     233 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-scheduler-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: E1214 11:30:48.907495     233 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"kube-scheduler-kc-c12-control-plane\" is forbidden: no PriorityClass with name system-node-critical was found" pod="kube-system/kube-scheduler-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: I1214 11:30:48.907513     233 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/etcd-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: E1214 11:30:48.909269     233 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"etcd-kc-c12-control-plane\" is forbidden: no PriorityClass with name system-node-critical was found" pod="kube-system/etcd-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: I1214 11:30:48.909285     233 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-apiserver-kc-c12-control-plane"
Dec 14 11:30:48 kc-c12-control-plane kubelet[233]: E1214 11:30:48.910955     233 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"kube-apiserver-kc-c12-control-plane\" is forbidden: no PriorityClass with name system-node-critical was found" pod="kube-system/kube-apiserver-kc-c12-control-plane"
Dec 14 11:30:49 kc-c12-control-plane kubelet[233]: I1214 11:30:49.753403     233 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:49 kc-c12-control-plane kubelet[233]: E1214 11:30:49.754848     233 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"kube-controller-manager-kc-c12-control-plane\" is forbidden: no PriorityClass with name system-node-critical was found" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:51 kc-c12-control-plane kubelet[727]: E1214 11:30:51.503293     727 kubelet.go:3596] "Unable to register mirror pod because node is not registered yet" err="node \"kc-c12-control-plane\" not found" node="kc-c12-control-plane"
Dec 14 11:30:51 kc-c12-control-plane kubelet[727]: I1214 11:30:51.612868     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/etcd-kc-c12-control-plane"
Dec 14 11:30:51 kc-c12-control-plane kubelet[727]: I1214 11:30:51.612927     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:51 kc-c12-control-plane kubelet[727]: I1214 11:30:51.613063     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-apiserver-kc-c12-control-plane"
Dec 14 11:30:51 kc-c12-control-plane kubelet[727]: I1214 11:30:51.613179     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-scheduler-kc-c12-control-plane"
Dec 14 11:30:51 kc-c12-control-plane kubelet[727]: I1214 11:30:51.708012     727 reconciler_common.go:251] "operationExecutor.VerifyControllerAttachedVolume started for volume \"kubeconfig\" (UniqueName: \"kubernetes.io/host-path/eceaf1da04db124538f40423b28fc563-kubeconfig\") pod \"kube-scheduler-kc-c12-control-plane\" (UID: \"eceaf1da04db124538f40423b28fc563\") " pod="kube-system/kube-scheduler-kc-c12-control-plane"
Dec 14 11:30:52 kc-c12-control-plane kubelet[727]: I1214 11:30:52.541497     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:52 kc-c12-control-plane kubelet[727]: I1214 11:30:52.541872     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/etcd-kc-c12-control-plane"
Dec 14 11:30:52 kc-c12-control-plane kubelet[727]: E1214 11:30:52.549305     727 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"etcd-kc-c12-control-plane\" already exists" pod="kube-system/etcd-kc-c12-control-plane"
Dec 14 11:30:52 kc-c12-control-plane kubelet[727]: E1214 11:30:52.549419     727 kubelet.go:3581] "Failed creating a mirror pod" err="pods \"kube-controller-manager-kc-c12-control-plane\" already exists" pod="kube-system/kube-controller-manager-kc-c12-control-plane"
Dec 14 11:30:52 kc-c12-control-plane kubelet[727]: I1214 11:30:52.615503     727 pod_startup_latency_tracker.go:144] "Observed pod startup duration" pod="kube-system/kube-scheduler-kc-c12-control-plane" podStartSLOduration=1.615487154 podStartE2EDuration="1.615487154s" totalImagesPullingTime="0s" totalInitContainerRuntime="0s" isStatefulPod=true podCreationTimestamp="2026-12-14 11:30:51 +0000 UTC" imagePullSessionsCount=0 imagePullSessionsStartsCount=0 observedRunningTime="2026-12-14 11:30:52.606707941 +0000 UTC m=+1.160929540" watchObservedRunningTime="2026-12-14 11:30:52.615487154 +0000 UTC m=+1.169708753"
Dec 14 11:32:20 kc-c12-control-plane kubelet[727]: I1214 11:32:20.512431     727 kubelet.go:3562] "Trying to delete pod" pod="kube-system/kube-scheduler-kc-c12-control-plane" podUID="30007fb2-be3a-4224-a8df-68b1687b4fe4"
Dec 14 11:32:20 kc-c12-control-plane kubelet[727]: I1214 11:32:20.519488     727 kubelet.go:3568] "Deleted mirror pod as it didn't match the static Pod" pod="kube-system/kube-scheduler-kc-c12-control-plane"
Dec 14 11:32:20 kc-c12-control-plane kubelet[727]: I1214 11:32:20.519506     727 kubelet.go:3579] "Creating a mirror pod for static pod" pod="kube-system/kube-scheduler-kc-c12-control-plane"
Dec 14 11:32:21 kc-c12-control-plane kubelet[727]: I1214 11:32:21.519244     727 pod_startup_latency_tracker.go:144] "Observed pod startup duration" pod="kube-system/kube-scheduler-kc-c12-control-plane" podStartSLOduration=1.519230675 podStartE2EDuration="1.519230675s" totalImagesPullingTime="0s" totalInitContainerRuntime="0s" isStatefulPod=true podCreationTimestamp="2026-12-14 11:32:20 +0000 UTC" imagePullSessionsCount=0 imagePullSessionsStartsCount=0 observedRunningTime="2026-12-14 11:32:21.519003489 +0000 UTC m=+90.073225088" watchObservedRunningTime="2026-12-14 11:32:21.519230675 +0000 UTC m=+90.073452274"

# the same drill by hand: delete the mirror Pod, then look every 5 s for 60 s
$ kubectl delete pod kube-scheduler-kc-c12-control-plane -n kube-system --wait=false
pod "kube-scheduler-kc-c12-control-plane" deleted from kube-system namespace

11:33:21 uid 403c7e23-6f94-4a07-9d0b-3f85afd75bb5 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:26 uid 403c7e23-6f94-4a07-9d0b-3f85afd75bb5 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:31 uid 403c7e23-6f94-4a07-9d0b-3f85afd75bb5 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:36 uid 403c7e23-6f94-4a07-9d0b-3f85afd75bb5 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:41 uid 403c7e23-6f94-4a07-9d0b-3f85afd75bb5 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:46 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:51 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:33:56 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:34:01 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:34:06 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:34:11 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)
11:34:16 uid 0adaf8a2-f55a-4498-a7f0-b260fc260d77 (before: 403c7e23-6f94-4a07-9d0b-3f85afd75bb5)

$ node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs
context guard: ok (kind-kc-c12)
static Pod files:     4  (etcd.yaml, kube-apiserver.yaml, kube-controller-manager.yaml, kube-scheduler.yaml)
names etcd-servers:   kube-apiserver.yaml
mirror Pods:          4
mirror Pod recreated: yes   scheduler container unchanged: yes
keys under /registry/configmaps/c12: 2
etcd key:             /registry/configmaps/c12/kapra-settings
value starts with:    k8s, then byte 0   contains salam from kapra: yes
mod_revision:         600   resourceVersion: 600   (equal: yes; note it, do not build on it)
facts written: c12.p1 (node toolkit/facts.js c12.p1)

$ node --test challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs
✔ findings.md is filled in (0.64159ms)
▶ facts from run.mjs
  ✔ four static Pod files, and only the API server names etcd (0.209968ms)
  ✔ the mirror Pod came back and the container did not change (0.102355ms)
  ✔ your ConfigMap, read from etcd (0.080682ms)
✔ facts from run.mjs (0.644925ms)
ℹ tests 4
ℹ suites 1
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 49.142654

$ git add challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/findings.md challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/results.md facts.json && git commit -m "Challenge 12 part 1: static Pods and an etcd key"
[main 19d65bd] Challenge 12 part 1: static Pods and an etcd key
 3 files changed, 41 insertions(+), 8 deletions(-)
 create mode 100644 facts.json
```
