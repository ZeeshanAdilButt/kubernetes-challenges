# Lab 25.4: timed CKA style tasks, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The six tasks were done with the commands of reference/solution.sh, but in the order 1, 5, 2, 3, 4, 6, which is the order the README asks for (task 3 after tasks 2 and 5). The `(exit 1)` lines after the `can-i` commands are the answer `no`, as the README expects. The 40 minutes are the learner's: the script does not keep to the clock. Nothing needed a person.

Key numbers: all six tasks pass (6 of 6); the test passes (7 of 7); finish.mjs recorded 1 minute (limit 40) for a script, not a time to compare with. reference/solution.sh did task 3 before task 5, an order that cannot finish (found by reading, not run). It is fixed in the course (2026-12-14): task 5 now comes first, then the drain, then the taint. The fixed script has not been run.

```text
==================================================================
Before the clock: a three-node cluster and start.mjs
==================================================================

$ node toolkit/cluster.mjs delete kc-c25
cluster.mjs: no cluster kc-c25, nothing to delete

$ node toolkit/cluster.mjs create kc-c25 --nodes 3
cluster.mjs: creating kc-c25 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c25-control-plane is Ready
cluster.mjs: node kc-c25-worker is Ready
cluster.mjs: node kc-c25-worker2 is Ready
cluster.mjs: current context is now kind-kc-c25
cluster.mjs: done in 57 s

$ kubectl config use-context kind-kc-c25
Switched to context "kind-kc-c25".

$ kubectl --context kind-kc-c25 get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c25-control-plane   Ready    control-plane   32s   v1.37.0
kc-c25-worker          Ready    <none>          16s   v1.37.0
kc-c25-worker2         Ready    <none>          17s   v1.37.0

# the starter test fails on purpose, before the clock starts
$ KC_STATIC_ONLY=1 node --test challenges/lab-25-4-cka-tasks/test.mjs
✖ answers/storage.yaml: the PersistentVolume and the claim of task 4 (1.884039ms)
﹣ task 1: narrow access (0.221003ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 2: maintenance (0.154358ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 3: a reserved node (0.120365ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 4: storage (0.108954ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 5: undo a bad release (0.159278ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ task 6: a door from outside (0.103052ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
ℹ tests 7
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 6
ℹ todo 0
ℹ duration_ms 130.262286

✖ failing tests:

test at challenges/lab-25-4-cka-tasks/test.mjs:60:1
✖ answers/storage.yaml: the PersistentVolume and the claim of task 4 (1.884039ms)
  AssertionError [ERR_ASSERTION]: task 4: answers/storage.yaml does not exist: write the PersistentVolume and the claim there
      at storageDocs (file:///home/runner/work/_temp/ref/challenges/lab-25-4-cka-tasks/test.mjs:41:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-4-cka-tasks/test.mjs:61:16)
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
(exit 1)

$ node challenges/lab-25-4-cka-tasks/start.mjs
context guard: ok (kind-kc-c25)
pulling nginx:1.27 into kc-c25-control-plane (not counted in your time)
pulling busybox:1.36 into kc-c25-control-plane (not counted in your time)
pulling nginx:1.27 into kc-c25-worker (not counted in your time)
pulling busybox:1.36 into kc-c25-worker (not counted in your time)
pulling nginx:1.27 into kc-c25-worker2 (not counted in your time)
pulling busybox:1.36 into kc-c25-worker2 (not counted in your time)
shop: 6 Pods on kc-c25-worker; log-agent on every node; team-a with reports
api in team-a moved to nginx:1.99 (revision 2), not waited for
clock started: 2026-12-14T12:15:55.530Z. You have 40 minutes for six tasks, in any order.

$ kubectl --context kind-kc-c25 get pods -A -o wide
NAMESPACE            NAME                                           READY   STATUS              RESTARTS   AGE   IP           NODE                   NOMINATED NODE   READINESS GATES
default              log-agent-67g6v                                1/1     Running             0          4s    10.244.1.2   kc-c25-worker2         <none>           <none>
default              log-agent-bj6rq                                1/1     Running             0          4s    10.244.2.4   kc-c25-worker          <none>           <none>
default              shop-76995fff85-c4g88                          1/1     Running             0          4s    10.244.2.5   kc-c25-worker          <none>           <none>
default              shop-76995fff85-cj9ks                          1/1     Running             0          4s    10.244.2.3   kc-c25-worker          <none>           <none>
default              shop-76995fff85-mdmw8                          1/1     Running             0          4s    10.244.2.8   kc-c25-worker          <none>           <none>
default              shop-76995fff85-pqmvv                          1/1     Running             0          4s    10.244.2.7   kc-c25-worker          <none>           <none>
default              shop-76995fff85-qxhmm                          1/1     Running             0          4s    10.244.2.9   kc-c25-worker          <none>           <none>
default              shop-76995fff85-tndcc                          1/1     Running             0          4s    10.244.2.2   kc-c25-worker          <none>           <none>
kube-system          coredns-559f6c778d-42zll                       1/1     Running             0          36s   10.244.0.3   kc-c25-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-mcwms                       1/1     Running             0          36s   10.244.0.4   kc-c25-control-plane   <none>           <none>
kube-system          etcd-kc-c25-control-plane                      1/1     Running             0          43s   172.18.0.2   kc-c25-control-plane   <none>           <none>
kube-system          kindnet-9hf8k                                  1/1     Running             0          30s   172.18.0.4   kc-c25-worker          <none>           <none>
kube-system          kindnet-kknxx                                  1/1     Running             0          37s   172.18.0.2   kc-c25-control-plane   <none>           <none>
kube-system          kindnet-vpvkr                                  1/1     Running             0          31s   172.18.0.3   kc-c25-worker2         <none>           <none>
kube-system          kube-apiserver-kc-c25-control-plane            1/1     Running             0          43s   172.18.0.2   kc-c25-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c25-control-plane   1/1     Running             0          43s   172.18.0.2   kc-c25-control-plane   <none>           <none>
kube-system          kube-proxy-64525                               1/1     Running             0          31s   172.18.0.3   kc-c25-worker2         <none>           <none>
kube-system          kube-proxy-9ls7l                               1/1     Running             0          37s   172.18.0.2   kc-c25-control-plane   <none>           <none>
kube-system          kube-proxy-sllt5                               1/1     Running             0          30s   172.18.0.4   kc-c25-worker          <none>           <none>
kube-system          kube-scheduler-kc-c25-control-plane            1/1     Running             0          45s   172.18.0.2   kc-c25-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-k4bjt        1/1     Running             0          36s   10.244.0.2   kc-c25-control-plane   <none>           <none>
team-a               api-665857566f-lwnfv                           1/1     Running             0          1s    10.244.1.3   kc-c25-worker2         <none>           <none>
team-a               api-fc98bd8b-vgxhv                             0/1     ContainerCreating   0          0s    <none>       kc-c25-worker2         <none>           <none>
team-a               reports-6c479c676b-bb9gd                       1/1     Running             0          4s    10.244.2.6   kc-c25-worker          <none>           <none>

$ kubectl --context kind-kc-c25 get pods -n team-a
NAME                       READY   STATUS              RESTARTS   AGE
api-665857566f-lwnfv       1/1     Running             0          1s
api-fc98bd8b-vgxhv         0/1     ContainerCreating   0          0s
reports-6c479c676b-bb9gd   1/1     Running             0          4s


==================================================================
The six tasks (order: 1, 5, 2, 3, 4, 6)
==================================================================

# Task 1: narrow access
$ kubectl --context kind-kc-c25 create serviceaccount deployer -n team-a
serviceaccount/deployer created

$ kubectl --context kind-kc-c25 create role deployer -n team-a --verb=get,list,create,update,patch --resource=deployments
role.rbac.authorization.k8s.io/deployer created

$ kubectl --context kind-kc-c25 create rolebinding deployer -n team-a --role=deployer --serviceaccount=team-a:deployer
rolebinding.rbac.authorization.k8s.io/deployer created

$ kubectl --context kind-kc-c25 auth can-i create deployments -n team-a --as=system:serviceaccount:team-a:deployer
yes

$ kubectl --context kind-kc-c25 auth can-i delete deployments -n team-a --as=system:serviceaccount:team-a:deployer
no
(exit 1)

$ kubectl --context kind-kc-c25 auth can-i create deployments -n default --as=system:serviceaccount:team-a:deployer
no
(exit 1)

$ kubectl --context kind-kc-c25 auth can-i get secrets -n team-a --as=system:serviceaccount:team-a:deployer
no
(exit 1)

# Task 5: undo a bad release, then three replicas (before the node is reserved)
$ kubectl --context kind-kc-c25 get pods -n team-a
NAME                       READY   STATUS              RESTARTS   AGE
api-665857566f-lwnfv       1/1     Running             0          2s
api-fc98bd8b-vgxhv         0/1     ContainerCreating   0          1s
reports-6c479c676b-bb9gd   1/1     Running             0          5s

$ kubectl --context kind-kc-c25 rollout history deployment/api -n team-a
deployment.apps/api 
REVISION  CHANGE-CAUSE
1         <none>
2         <none>


$ kubectl --context kind-kc-c25 rollout undo deployment/api -n team-a
Warning: resource deployments/api was previously managed with 'kubectl apply'. Rolling back will not update the kubectl.kubernetes.io/last-applied-configuration annotation, which may cause unexpected behavior on future 'kubectl apply' operations. Consider using 'kubectl apply' with your previous configuration file instead.
deployment.apps/api rolled back

$ kubectl --context kind-kc-c25 rollout status deployment/api -n team-a --timeout=240s
deployment "api" successfully rolled out

$ kubectl --context kind-kc-c25 scale deployment api -n team-a --replicas=3
deployment.apps/api scaled

$ kubectl --context kind-kc-c25 rollout status deployment/api -n team-a --timeout=240s
Waiting for deployment "api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "api" rollout to finish: 2 of 3 updated replicas are available...
deployment "api" successfully rolled out

$ kubectl --context kind-kc-c25 rollout history deployment/api -n team-a
deployment.apps/api 
REVISION  CHANGE-CAUSE
2         <none>
3         <none>


# Task 2: maintenance
$ kubectl --context kind-kc-c25 drain kc-c25-worker --ignore-daemonsets --timeout=180s
node/kc-c25-worker cordoned
Warning: ignoring DaemonSet-managed Pods: default/log-agent-bj6rq, kube-system/kindnet-9hf8k, kube-system/kube-proxy-sllt5
evicting pod team-a/reports-6c479c676b-bb9gd
evicting pod default/shop-76995fff85-c4g88
evicting pod default/shop-76995fff85-qxhmm
evicting pod default/shop-76995fff85-mdmw8
evicting pod default/shop-76995fff85-pqmvv
evicting pod team-a/api-665857566f-gqg2c
evicting pod default/shop-76995fff85-tndcc
evicting pod default/shop-76995fff85-cj9ks
pod/reports-6c479c676b-bb9gd evicted
I1214 12:16:01.899543    9430 request.go:754] "Waited before sending request" delay="1.006837779s" reason="client-side throttling, not priority and fairness" verb="GET" URL="https://127.0.0.1:34469/api/v1/namespaces/default/pods/shop-76995fff85-pqmvv"
pod/shop-76995fff85-pqmvv evicted
pod/shop-76995fff85-tndcc evicted
pod/shop-76995fff85-cj9ks evicted
pod/api-665857566f-gqg2c evicted
pod/shop-76995fff85-c4g88 evicted
pod/shop-76995fff85-qxhmm evicted
pod/shop-76995fff85-mdmw8 evicted
node/kc-c25-worker drained

$ kubectl --context kind-kc-c25 rollout status deployment/shop -n default --timeout=240s
deployment "shop" successfully rolled out

$ kubectl --context kind-kc-c25 rollout status deployment/api -n team-a --timeout=240s
deployment "api" successfully rolled out

$ kubectl --context kind-kc-c25 get nodes
NAME                   STATUS                     ROLES           AGE   VERSION
kc-c25-control-plane   Ready                      control-plane   54s   v1.37.0
kc-c25-worker          Ready,SchedulingDisabled   <none>          38s   v1.37.0
kc-c25-worker2         Ready                      <none>          39s   v1.37.0

$ kubectl --context kind-kc-c25 get pods -A -o wide
NAMESPACE            NAME                                           READY   STATUS    RESTARTS   AGE   IP            NODE                   NOMINATED NODE   READINESS GATES
default              log-agent-67g6v                                1/1     Running   0          12s   10.244.1.2    kc-c25-worker2         <none>           <none>
default              log-agent-bj6rq                                1/1     Running   0          12s   10.244.2.4    kc-c25-worker          <none>           <none>
default              shop-76995fff85-9dt9z                          1/1     Running   0          4s    10.244.1.10   kc-c25-worker2         <none>           <none>
default              shop-76995fff85-hfkd9                          1/1     Running   0          5s    10.244.1.9    kc-c25-worker2         <none>           <none>
default              shop-76995fff85-mtg7d                          1/1     Running   0          4s    10.244.1.13   kc-c25-worker2         <none>           <none>
default              shop-76995fff85-r4bzg                          1/1     Running   0          4s    10.244.1.8    kc-c25-worker2         <none>           <none>
default              shop-76995fff85-sbsmq                          1/1     Running   0          4s    10.244.1.12   kc-c25-worker2         <none>           <none>
default              shop-76995fff85-vn5bx                          1/1     Running   0          4s    10.244.1.11   kc-c25-worker2         <none>           <none>
kube-system          coredns-559f6c778d-42zll                       1/1     Running   0          44s   10.244.0.3    kc-c25-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-mcwms                       1/1     Running   0          44s   10.244.0.4    kc-c25-control-plane   <none>           <none>
kube-system          etcd-kc-c25-control-plane                      1/1     Running   0          51s   172.18.0.2    kc-c25-control-plane   <none>           <none>
kube-system          kindnet-9hf8k                                  1/1     Running   0          38s   172.18.0.4    kc-c25-worker          <none>           <none>
kube-system          kindnet-kknxx                                  1/1     Running   0          45s   172.18.0.2    kc-c25-control-plane   <none>           <none>
kube-system          kindnet-vpvkr                                  1/1     Running   0          39s   172.18.0.3    kc-c25-worker2         <none>           <none>
kube-system          kube-apiserver-kc-c25-control-plane            1/1     Running   0          51s   172.18.0.2    kc-c25-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c25-control-plane   1/1     Running   0          51s   172.18.0.2    kc-c25-control-plane   <none>           <none>
kube-system          kube-proxy-64525                               1/1     Running   0          39s   172.18.0.3    kc-c25-worker2         <none>           <none>
kube-system          kube-proxy-9ls7l                               1/1     Running   0          45s   172.18.0.2    kc-c25-control-plane   <none>           <none>
kube-system          kube-proxy-sllt5                               1/1     Running   0          38s   172.18.0.4    kc-c25-worker          <none>           <none>
kube-system          kube-scheduler-kc-c25-control-plane            1/1     Running   0          53s   172.18.0.2    kc-c25-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-k4bjt        1/1     Running   0          44s   10.244.0.2    kc-c25-control-plane   <none>           <none>
team-a               api-665857566f-87vsg                           1/1     Running   0          7s    10.244.1.5    kc-c25-worker2         <none>           <none>
team-a               api-665857566f-lwnfv                           1/1     Running   0          9s    10.244.1.3    kc-c25-worker2         <none>           <none>
team-a               api-665857566f-ng8rw                           1/1     Running   0          5s    10.244.1.7    kc-c25-worker2         <none>           <none>
team-a               reports-6c479c676b-xsh65                       1/1     Running   0          5s    10.244.1.6    kc-c25-worker2         <none>           <none>

# Task 3: a reserved node
$ kubectl --context kind-kc-c25 taint node kc-c25-worker2 dedicated=reports:NoSchedule
node/kc-c25-worker2 tainted

$ kubectl --context kind-kc-c25 label node kc-c25-worker2 disk=fast
node/kc-c25-worker2 labeled

$ kubectl --context kind-kc-c25 patch deployment reports -n team-a -p '{"spec":{"template":{"spec":{"nodeSelector":{"disk":"fast"},"tolerations":[{"key":"dedicated","operator":"Equal","value":"reports","effect":"NoSchedule"}]}}}}'
deployment.apps/reports patched

$ kubectl --context kind-kc-c25 rollout status deployment/reports -n team-a --timeout=240s
Waiting for deployment "reports" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "reports" rollout to finish: 1 old replicas are pending termination...
deployment "reports" successfully rolled out

$ kubectl --context kind-kc-c25 get pods -n team-a -o wide
NAME                       READY   STATUS        RESTARTS   AGE   IP            NODE             NOMINATED NODE   READINESS GATES
api-665857566f-87vsg       1/1     Running       0          8s    10.244.1.5    kc-c25-worker2   <none>           <none>
api-665857566f-lwnfv       1/1     Running       0          10s   10.244.1.3    kc-c25-worker2   <none>           <none>
api-665857566f-ng8rw       1/1     Running       0          6s    10.244.1.7    kc-c25-worker2   <none>           <none>
reports-6c479c676b-xsh65   1/1     Terminating   0          6s    10.244.1.6    kc-c25-worker2   <none>           <none>
reports-db65dbc95-szrs7    1/1     Running       0          1s    10.244.1.14   kc-c25-worker2   <none>           <none>

# Task 4: storage, the file is written by hand (the reference file is laid down)
$ cp challenges/lab-25-4-cka-tasks/reference/answers/storage.yaml challenges/lab-25-4-cka-tasks/answers/storage.yaml

$ kubectl --context kind-kc-c25 apply -f challenges/lab-25-4-cka-tasks/answers/storage.yaml
persistentvolume/reports-pv created
persistentvolumeclaim/reports-data created

$ kubectl --context kind-kc-c25 get pv,pvc -A
NAME                          CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM                 STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
persistentvolume/reports-pv   1Gi        RWO            Retain           Bound    team-a/reports-data   manual         <unset>                          0s

NAMESPACE   NAME                                 STATUS   VOLUME       CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
team-a      persistentvolumeclaim/reports-data   Bound    reports-pv   1Gi        RWO            manual         <unset>                 0s

# Task 6: a door from outside
$ kubectl --context kind-kc-c25 create service nodeport api -n team-a --tcp=80:80 --node-port=30080
service/api created

$ kubectl --context kind-kc-c25 get service api -n team-a
NAME   TYPE       CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
api    NodePort   10.96.111.158   <none>        80:30080/TCP   0s

$ kubectl --context kind-kc-c25 get endpoints api -n team-a
Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
NAME   ENDPOINTS                                   AGE
api    10.244.1.3:80,10.244.1.5:80,10.244.1.7:80   1s


==================================================================
Check, stop the clock, commit
==================================================================

$ cp challenges/lab-25-4-cka-tasks/reference/notes.md challenges/lab-25-4-cka-tasks/notes.md

$ node --test challenges/lab-25-4-cka-tasks/test.mjs
✔ answers/storage.yaml: the PersistentVolume and the claim of task 4 (7.527216ms)
✔ task 1: narrow access (425.982636ms)
✔ task 2: maintenance (293.20908ms)
✔ task 3: a reserved node (222.163692ms)
✔ task 4: storage (124.590692ms)
✔ task 5: undo a bad release (198.651685ms)
✔ task 6: a door from outside (185.668303ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1578.014517

$ node challenges/lab-25-4-cka-tasks/finish.mjs
context guard: ok (kind-kc-c25)
6 of 6 tasks passed in 1 minutes (limit 40)
facts written: node toolkit/facts.js l25.4

$ node toolkit/facts.js l25.4
l25.4.limit_minutes = 40
l25.4.minutes       = 1
l25.4.tasks_passed  = 6

$ node challenges/lab-25-4-cka-tasks/run.mjs
context guard: ok (kind-kc-c25)
6 of 6 tasks pass after 1 minutes (limit 40); finish.mjs records the time

$ git add challenges/lab-25-4-cka-tasks/answers challenges/lab-25-4-cka-tasks/notes.md facts.json && git commit -m "Lab 25.4: CKA style tasks"
[main 7761e26] Lab 25.4: CKA style tasks
 3 files changed, 34 insertions(+), 11 deletions(-)
 create mode 100644 challenges/lab-25-4-cka-tasks/answers/storage.yaml
 create mode 100644 facts.json

$ cat facts.json
{
  "l25.4.limit_minutes": 40,
  "l25.4.minutes": 1,
  "l25.4.tasks_passed": 6
}

$ node --test challenges/lab-25-4-cka-tasks/test.mjs
✔ answers/storage.yaml: the PersistentVolume and the claim of task 4 (3.901245ms)
✔ task 1: narrow access (435.106473ms)
✔ task 2: maintenance (279.925533ms)
✔ task 3: a reserved node (199.862248ms)
✔ task 4: storage (127.976146ms)
✔ task 5: undo a bad release (195.304715ms)
✔ task 6: a door from outside (180.583995ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1533.648018


$ node toolkit/cluster.mjs delete kc-c25
cluster.mjs: deleting kc-c25
cluster.mjs: done
cleanup done (script exit 0)
```
