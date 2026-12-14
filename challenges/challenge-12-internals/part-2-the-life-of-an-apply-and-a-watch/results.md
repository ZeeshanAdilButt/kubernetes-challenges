# Challenge 12, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49276113994 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `prediction.json` (GET 404). The first `run.mjs` listed the controller events as `SuccessfulCreate, ScalingReplicaSet`, because it sorted events by a timestamp with one-second resolution and two events share a second. A labelled diagnostic copy of `run.mjs` that breaks the tie with the resourceVersion gave `ScalingReplicaSet, SuccessfulCreate`, and with it the test passes. The fix is now in the course (2026-12-14): `run.mjs` sorts by `creationTimestamp` and then by `resourceVersion`.

Key numbers: the apply sent `GET 404, POST 201` and the second apply only a `GET 200` (unchanged); `--as=system:serviceaccount:c12:default` was **403** Forbidden; admission added the default ServiceAccount, a token volume, two tolerations of 300 s and a 128Mi memory limit; the watch saw `ADDED, MODIFIED, MODIFIED, DELETED` with growing resource versions. The guess `GET 404` was right.

```text
Part 2: the life of an apply and a watch
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs
✖ prediction.json holds your guess (0.738307ms)
▶ facts from run.mjs
  ✖ the apply was a GET that found nothing, then a POST that created (0.236628ms)
  ✖ you are the kind admin (0.088033ms)
  ✖ the controllers, the scheduler and the kubelet each left their events (0.083977ms)
  ✖ admission filled what web.yaml left out (0.075504ms)
  ✖ the Pod reached every condition (0.078489ms)
  ✖ the default ServiceAccount was refused (0.234705ms)
  ✖ the watch saw four events with growing versions (0.130187ms)
✖ facts from run.mjs (1.301518ms)
ℹ tests 8
ℹ suites 1
ℹ pass 0
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 61.055623

✖ failing tests:

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:17:1
✖ prediction.json holds your guess (0.738307ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json and commit it before you apply
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:20:10)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:37:3
✖ the apply was a GET that found nothing, then a POST that created (0.236628ms)
  AssertionError [ERR_ASSERTION]: c12.p2.apply_requests is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:38:15)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:42:3
✖ you are the kind admin (0.088033ms)
  AssertionError [ERR_ASSERTION]: c12.p2.whoami_username is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:43:18)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:47:3
✖ the controllers, the scheduler and the kubelet each left their events (0.083977ms)
  AssertionError [ERR_ASSERTION]: c12.p2.controller_event_reasons is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:48:22)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:54:3
✖ admission filled what web.yaml left out (0.075504ms)
  AssertionError [ERR_ASSERTION]: c12.p2.admission_service_account is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:55:18)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:61:3
✖ the Pod reached every condition (0.078489ms)
  AssertionError [ERR_ASSERTION]: c12.p2.conditions_true is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:62:22)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:66:3
✖ the default ServiceAccount was refused (0.234705ms)
  AssertionError [ERR_ASSERTION]: c12.p2.as_default_sa_status is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:67:18)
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

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:70:3
✖ the watch saw four events with growing versions (0.130187ms)
  AssertionError [ERR_ASSERTION]: c12.p2.watch_types is missing: run node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:33:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:71:18)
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

# Steps 2 to 4: the guess (the reference value), committed before the apply
$ cp challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/reference/prediction.json challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/prediction.json   (the reference answer for this file)

$ cat challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/prediction.json
{ "first_request_guess": "GET 404" }

$ git add challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/prediction.json && git commit -m "Challenge 12 part 2: my guess"
[main 259db19] Challenge 12 part 2: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Step 5: who am I
$ kubectl auth whoami
ATTRIBUTE                                           VALUE
Username                                            kubernetes-admin
Groups                                              [kubeadm:cluster-admins system:authenticated]
Extra: authentication.kubernetes.io/credential-id   [X509SHA256=a4198a7c3c16d6fac751cc859451fc96bfed67b5e339a186d823e8f4858bcbe2]

# Steps 6 and 7: apply with -v=6 (only the request lines and the result): create, then unchanged
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/web.yaml -v=6 2>&1 | grep -E 'verb=|(GET|POST|PATCH|PUT) http|created|unchanged|configured'
I1214 11:34:51.245928   12887 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/openapi/v3?timeout=32s" status="200 OK" milliseconds=4
I1214 11:34:51.247394   12887 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/openapi/v3/apis/apps/v1?hash=D9D93953F83C7ECEC5A3BCA62C248FE868C25B4229AFA851964E016FCC38EB417D1D44132C9AFD505FA2689A4DD771836451FA70D415FC03658CB8EC99320524&timeout=32s" status="200 OK" milliseconds=0
I1214 11:34:51.266715   12887 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/apis/apps/v1/namespaces/c12/deployments/web" status="404 Not Found" milliseconds=1
I1214 11:34:51.268155   12887 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/api/v1/namespaces/c12" status="200 OK" milliseconds=1
I1214 11:34:51.271826   12887 round_trippers.go:632] "Response" verb="POST" url="https://127.0.0.1:44515/apis/apps/v1/namespaces/c12/deployments?fieldManager=kubectl-client-side-apply&fieldValidation=Strict" status="201 Created" milliseconds=3
deployment.apps/web created

$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/web.yaml -v=6 2>&1 | grep -E 'verb=|(GET|POST|PATCH|PUT) http|created|unchanged|configured'
I1214 11:34:51.340066   12893 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/openapi/v3?timeout=32s" status="200 OK" milliseconds=3
I1214 11:34:51.342188   12893 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/openapi/v3/apis/apps/v1?hash=D9D93953F83C7ECEC5A3BCA62C248FE868C25B4229AFA851964E016FCC38EB417D1D44132C9AFD505FA2689A4DD771836451FA70D415FC03658CB8EC99320524&timeout=32s" status="200 OK" milliseconds=1
I1214 11:34:51.356299   12893 round_trippers.go:632] "Response" verb="GET" url="https://127.0.0.1:44515/apis/apps/v1/namespaces/c12/deployments/web" status="200 OK" milliseconds=1
deployment.apps/web unchanged

# Step 8: the default ServiceAccount may not apply: Forbidden
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/web.yaml --as=system:serviceaccount:c12:default
Error from server (Forbidden): error when retrieving current configuration of:
Resource: "apps/v1, Resource=deployments", GroupVersionKind: "apps/v1, Kind=Deployment"
Name: "web", Namespace: "c12"
from server for: "challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/web.yaml": deployments.apps "web" is forbidden: User "system:serviceaccount:c12:default" cannot get resource "deployments" in API group "apps" in the namespace "c12"
(exit 1)

# Steps 9 to 11: the events, the Pod, and what admission added to it
$ kubectl get events -n c12 --sort-by=.metadata.creationTimestamp
LAST SEEN   TYPE     REASON              OBJECT                     MESSAGE
2s          Normal   Scheduled           pod/web-b5bbf8747-82lvl    Successfully assigned c12/web-b5bbf8747-82lvl to kc-c12-control-plane
2s          Normal   Pulled              pod/web-b5bbf8747-82lvl    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
2s          Normal   Created             pod/web-b5bbf8747-82lvl    Container created
2s          Normal   Started             pod/web-b5bbf8747-82lvl    Container started
2s          Normal   SuccessfulCreate    replicaset/web-b5bbf8747   Created pod: web-b5bbf8747-82lvl
2s          Normal   ScalingReplicaSet   deployment/web             Scaled up replica set web-b5bbf8747 from 0 to 1

$ kubectl describe pod -n c12 -l app=web | tail -n 20
  ContainersReady             True 
  PodScheduled                True 
Volumes:
  kube-api-access-t7r9r:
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
  Type    Reason     Age   From               Message
  ----    ------     ----  ----               -------
  Normal  Scheduled  2s    default-scheduler  Successfully assigned c12/web-b5bbf8747-82lvl to kc-c12-control-plane
  Normal  Pulled     2s    kubelet            spec.containers{web}: Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
  Normal  Created    2s    kubelet            spec.containers{web}: Container created
  Normal  Started    2s    kubelet            spec.containers{web}: Container started

$ kubectl get pod -n c12 -l app=web -o yaml
apiVersion: v1
items:
- apiVersion: v1
  kind: Pod
  metadata:
    annotations:
      kubernetes.io/limit-ranger: 'LimitRanger plugin set: cpu, memory request for
        container web; cpu, memory limit for container web'
    creationTimestamp: "2026-12-14T11:34:51Z"
    generateName: web-b5bbf8747-
    generation: 1
    labels:
      app: web
      kc.challenge: "12"
      pod-template-hash: b5bbf8747
    name: web-b5bbf8747-82lvl
    namespace: c12
    ownerReferences:
    - apiVersion: apps/v1
      blockOwnerDeletion: true
      controller: true
      kind: ReplicaSet
      name: web-b5bbf8747
      uid: ac0cb155-52b8-4ba3-b101-1592bef52a1a
    resourceVersion: "839"
    uid: 448ba4b8-cef0-4494-a512-4e8b6bae9ef6
  spec:
    containers:
    - image: daftar-api:1.0.0
      imagePullPolicy: IfNotPresent
      name: web
      ports:
      - containerPort: 8080
        protocol: TCP
      resources:
        limits:
          cpu: 500m
          memory: 128Mi
        requests:
          cpu: 100m
          memory: 64Mi
      terminationMessagePath: /dev/termination-log
      terminationMessagePolicy: File
      volumeMounts:
      - mountPath: /var/run/secrets/kubernetes.io/serviceaccount
        name: kube-api-access-t7r9r
        readOnly: true
    dnsPolicy: ClusterFirst
    enableServiceLinks: true
    nodeName: kc-c12-control-plane
    preemptionPolicy: PreemptLowerPriority
    priority: 0
    restartPolicy: Always
    schedulerName: default-scheduler
    securityContext: {}
    serviceAccount: default
    serviceAccountName: default
    terminationGracePeriodSeconds: 30
    tolerations:
    - effect: NoExecute
      key: node.kubernetes.io/not-ready
      operator: Exists
      tolerationSeconds: 300
    - effect: NoExecute
      key: node.kubernetes.io/unreachable
      operator: Exists
      tolerationSeconds: 300
    volumes:
    - name: kube-api-access-t7r9r
      projected:
        defaultMode: 420
        sources:
        - serviceAccountToken:
            expirationSeconds: 3607
            path: token
        - configMap:
            items:
            - key: ca.crt
              path: ca.crt
            name: kube-root-ca.crt
        - downwardAPI:
            items:
            - fieldRef:
                apiVersion: v1
                fieldPath: metadata.namespace
              path: namespace
  status:
    allocatedResources:
      cpu: 100m
      memory: 64Mi
    conditions:
    - lastProbeTime: null
      lastTransitionTime: "2026-12-14T11:34:51Z"
      observedGeneration: 1
      status: "True"
      type: PodReadyToStartContainers
    - lastProbeTime: null
      lastTransitionTime: "2026-12-14T11:34:51Z"
      observedGeneration: 1
      status: "True"
      type: Initialized
    - lastProbeTime: null
      lastTransitionTime: "2026-12-14T11:34:51Z"
      observedGeneration: 1
      status: "True"
      type: Ready
    - lastProbeTime: null
      lastTransitionTime: "2026-12-14T11:34:51Z"
      observedGeneration: 1
      status: "True"
      type: ContainersReady
    - lastProbeTime: null
      lastTransitionTime: "2026-12-14T11:34:51Z"
      observedGeneration: 1
      status: "True"
      type: PodScheduled
    containerStatuses:
    - allocatedResources:
        cpu: 100m
        memory: 64Mi
      containerID: containerd://2f463e24fab5f8be1735c07538e7f427b53f6e4adf5e884f4e8262bd22564ba9
      image: docker.io/library/daftar-api:1.0.0
      imageID: docker.io/library/import-2026-12-14@sha256:2aaaded7dea87d7658d1156f2a0fd7656d162ad6ce95337597af4a9c45359484
      lastState: {}
      name: web
      ready: true
      resources:
        limits:
          cpu: 500m
          memory: 128Mi
        requests:
          cpu: 100m
          memory: 64Mi
      restartCount: 0
      started: true
      state:
        running:
          startedAt: "2026-12-14T11:34:51Z"
      user:
        linux:
          gid: 0
          supplementalGroups:
          - 0
          uid: 10001
      volumeMounts:
      - mountPath: /var/run/secrets/kubernetes.io/serviceaccount
        name: kube-api-access-t7r9r
        readOnly: true
        recursiveReadOnly: Disabled
    hostIP: 172.18.0.2
    hostIPs:
    - ip: 172.18.0.2
    observedGeneration: 1
    phase: Running
    podIP: 10.244.0.5
    podIPs:
    - ip: 10.244.0.5
    qosClass: Burstable
    resources:
      limits:
        cpu: 500m
        memory: 128Mi
      requests:
        cpu: 100m
        memory: 64Mi
    startTime: "2026-12-14T11:34:51Z"
kind: List
metadata:
  resourceVersion: ""

# Steps 12 to 16: a watch in terminal A (background, 40 s), changes in terminal B
$ kubectl get configmaps -n c12 --watch --output-watch-events -o custom-columns=EVENT:.type,NAME:.object.metadata.name,RV:.object.metadata.resourceVersion   (terminal A)
$ kubectl --context kind-kc-c12 create configmap watch-me -n c12 --from-literal=step=one
configmap/watch-me created

$ kubectl --context kind-kc-c12 label configmap watch-me -n c12 step=two
configmap/watch-me labeled

$ kubectl --context kind-kc-c12 annotate configmap watch-me -n c12 note=three
configmap/watch-me annotated

$ kubectl --context kind-kc-c12 delete configmap watch-me -n c12
configmap "watch-me" deleted from c12 namespace

terminal A printed:
EVENT   NAME               RV
ADDED   kapra-settings     600
ADDED   kube-root-ca.crt   512
ADDED   watch-me           852
MODIFIED   watch-me           857
MODIFIED   watch-me           861
DELETED    watch-me           864

# Step 17: the raw watch, one JSON document per event (5 s, then Ctrl+C)
$ timeout 5 kubectl get --raw "/api/v1/namespaces/c12/configmaps?watch=1" | head -c 1500
{"type":"ADDED","object":{"kind":"ConfigMap","apiVersion":"v1","metadata":{"name":"kapra-settings","namespace":"c12","uid":"6fc050da-584c-4e58-9072-27115ebb23c4","resourceVersion":"600","creationTimestamp":"2026-12-14T11:32:20Z","labels":{"kc.challenge":"12"},"annotations":{"kubectl.kubernetes.io/last-applied-configuration":"{\"apiVersion\":\"v1\",\"data\":{\"greeting\":\"salam from kapra\"},\"kind\":\"ConfigMap\",\"metadata\":{\"annotations\":{},\"labels\":{\"kc.challenge\":\"12\"},\"name\":\"kapra-settings\",\"namespace\":\"c12\"}}\n"},"managedFields":[{"manager":"kubectl-client-side-apply","operation":"Update","apiVersion":"v1","time":"2026-12-14T11:32:20Z","fieldsType":"FieldsV1","fieldsV1":{"f:data":{".":{},"f:greeting":{}},"f:metadata":{"f:annotations":{".":{},"f:kubectl.kubernetes.io/last-applied-configuration":{}},"f:labels":{".":{},"f:kc.challenge":{}}}}}]},"data":{"greeting":"salam from kapra"}}}
{"type":"ADDED","object":{"kind":"ConfigMap","apiVersion":"v1","metadata":{"name":"kube-root-ca.crt","namespace":"c12","uid":"ec8f97cc-db81-4b49-92f3-e441d8713004","resourceVersion":"512","creationTimestamp":"2026-12-14T11:31:25Z","annotations":{"kubernetes.io/description":"Contains a CA bundle that can be used to verify the kube-apiserver when using internal endpoints such as the internal service IP or kubernetes.default.svc. No other usage is guaranteed across distributions of Kubernetes clusters."},"managedFields":[{"manager":"kube-controller-manager","operation":"Update
# Steps 18 to 20: run.mjs, the facts, the test
$ node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs
context guard: ok (kind-kc-c12)
you are:         kubernetes-admin  (kubeadm:cluster-admins, system:authenticated)
apply:           GET 404, POST 201
controllers:     SuccessfulCreate, ScalingReplicaSet
Pod events:      Scheduled, Pulled, Created, Started
admission added: serviceAccountName default, token volume yes, 2 tolerations of 300 s, memory limit 128Mi
conditions True: PodReadyToStartContainers, Initialized, Ready, ContainersReady, PodScheduled
as c12:default:  403 Forbidden
watch:           ADDED 907, MODIFIED 908, MODIFIED 909, DELETED 910   versions increasing: yes
your guess was:  GET 404
facts written: c12.p2 (node toolkit/facts.js c12.p2)

$ node toolkit/facts.js c12.p2
c12.p2.admission_memory_limit    = "128Mi"
c12.p2.admission_service_account = "default"
c12.p2.admission_token_volume    = true
c12.p2.admission_tolerations_300 = 2
c12.p2.apply_requests            = "GET 404, POST 201"
c12.p2.as_default_sa_status      = 403
c12.p2.conditions_true           = "PodReadyToStartContainers,Initialized,Ready,ContainersReady,PodScheduled"
c12.p2.controller_event_reasons  = "SuccessfulCreate,ScalingReplicaSet"
c12.p2.pod_event_reasons         = "Scheduled,Pulled,Created,Started"
c12.p2.prediction_first_request  = "GET 404"
c12.p2.watch_types               = "ADDED,MODIFIED,MODIFIED,DELETED"
c12.p2.watch_versions            = "907,908,909,910"
c12.p2.watch_versions_increasing = true
c12.p2.whoami_groups             = "kubeadm:cluster-admins,system:authenticated"
c12.p2.whoami_username           = "kubernetes-admin"

$ node --test challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs
✔ prediction.json holds your guess (0.604512ms)
▶ facts from run.mjs
  ✔ the apply was a GET that found nothing, then a POST that created (0.216366ms)
  ✔ you are the kind admin (0.13221ms)
  ✖ the controllers, the scheduler and the kubelet each left their events (0.374074ms)
  ✔ admission filled what web.yaml left out (0.104647ms)
  ✔ the Pod reached every condition (0.081363ms)
  ✔ the default ServiceAccount was refused (0.078959ms)
  ✔ the watch saw four events with growing versions (0.090075ms)
✖ facts from run.mjs (1.489467ms)
ℹ tests 8
ℹ suites 1
ℹ pass 7
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 52.902077

✖ failing tests:

test at challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:47:3
✖ the controllers, the scheduler and the kubelet each left their events (0.374074ms)
  AssertionError [ERR_ASSERTION]: controller events SuccessfulCreate, ScalingReplicaSet: expected ScalingReplicaSet then SuccessfulCreate
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs:49:12)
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

# Diagnostic: part 2 run.mjs with the event sort broken by resourceVersion on a tie
$ diff challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.verify.mjs
63c63
<   .sort((a, b) => String(a.metadata.creationTimestamp).localeCompare(String(b.metadata.creationTimestamp)));
---
>   .sort((a, b) => String(a.metadata.creationTimestamp).localeCompare(String(b.metadata.creationTimestamp)) || Number(a.metadata.resourceVersion) - Number(b.metadata.resourceVersion));
(exit 1)

$ node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.verify.mjs
context guard: ok (kind-kc-c12)
you are:         kubernetes-admin  (kubeadm:cluster-admins, system:authenticated)
apply:           GET 404, POST 201
controllers:     ScalingReplicaSet, SuccessfulCreate
Pod events:      Scheduled, Pulled, Created, Started
admission added: serviceAccountName default, token volume yes, 2 tolerations of 300 s, memory limit 128Mi
conditions True: PodReadyToStartContainers, Initialized, Ready, ContainersReady, PodScheduled
as c12:default:  403 Forbidden
watch:           ADDED 941, MODIFIED 942, MODIFIED 943, DELETED 946   versions increasing: yes
your guess was:  GET 404
facts written: c12.p2 (node toolkit/facts.js c12.p2)

$ node --test challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs
✔ prediction.json holds your guess (0.491542ms)
▶ facts from run.mjs
  ✔ the apply was a GET that found nothing, then a POST that created (0.190187ms)
  ✔ you are the kind admin (0.144719ms)
  ✔ the controllers, the scheduler and the kubelet each left their events (0.104268ms)
  ✔ admission filled what web.yaml left out (0.088023ms)
  ✔ the Pod reached every condition (0.075543ms)
  ✔ the default ServiceAccount was refused (0.049554ms)
  ✔ the watch saw four events with growing versions (0.082745ms)
✔ facts from run.mjs (1.109213ms)
ℹ tests 8
ℹ suites 1
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 47.874603

$ git add challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/results.md facts.json && git commit -m "Challenge 12 part 2: the life of an apply and a watch"
[main 44b64df] Challenge 12 part 2: the life of an apply and a watch
 2 files changed, 32 insertions(+), 2 deletions(-)
```
