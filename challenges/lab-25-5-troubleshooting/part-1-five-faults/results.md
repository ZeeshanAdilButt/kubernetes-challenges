# Lab 25.5 part 1: five faults, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The reference fixes of reference/solution.sh, each after reading the symptom and the event as the README says; the claim of fault 5 was re-made with a jq filter instead of editing the YAML by hand; evidence.md is the reference file (lines 1 to 5 for this part). The 30 minutes are the learner's, not the script's. Nothing needed a person.

Key numbers: 5 of 5 faults fixed (the test passes, 6 of 6); finish.mjs recorded 1 minute (limit 30) for a script, not a time to compare with. One `describe pod ... | grep Events` printed nothing because the Pods were 0 s old when the script asked; a person would look again.

```text
==================================================================
Before the clock: a three-node cluster
==================================================================

$ node toolkit/cluster.mjs delete kc-c25
cluster.mjs: no cluster kc-c25, nothing to delete

$ node toolkit/cluster.mjs create kc-c25 --nodes 3
cluster.mjs: creating kc-c25 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c25-control-plane is Ready
cluster.mjs: node kc-c25-worker is Ready
cluster.mjs: node kc-c25-worker2 is Ready
cluster.mjs: current context is now kind-kc-c25
cluster.mjs: done in 62 s

$ kubectl config use-context kind-kc-c25
Switched to context "kind-kc-c25".

$ kubectl --context kind-kc-c25 get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c25-control-plane   Ready    control-plane   27s   v1.37.0
kc-c25-worker          Ready    <none>          16s   v1.37.0
kc-c25-worker2         Ready    <none>          16s   v1.37.0


==================================================================
Part 1: five faults
==================================================================

# the starter evidence.md does not pass
$ KC_STATIC_ONLY=1 node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs
✖ evidence.md: a line for each of the five faults, naming its cause (2.660133ms)
﹣ fault 1: every new Pod is Pending (0.138278ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ fault 2: cart has endpoints, but calls to it are refused (0.088734ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ fault 3: orders shows 0/2 and has no Pods at all (0.089254ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ fault 4: payments shows 0/1 and has no Pods (0.060361ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
﹣ fault 5: the reports Pod is Pending (0.069554ms) # live check: needs the three-node cluster kc-c25 (KC_STATIC_ONLY=1)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 5
ℹ todo 0
ℹ duration_ms 100.124642

✖ failing tests:

test at challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs:42:1
✖ evidence.md: a line for each of the five faults, naming its cause (2.660133ms)
  AssertionError [ERR_ASSERTION]: evidence.md: fault 1: empty; fault 2: empty; fault 3: empty; fault 4: empty; fault 5: empty
  + actual - expected
  
  + [
  +   'fault 1: empty',
  +   'fault 2: empty',
  +   'fault 3: empty',
  +   'fault 4: empty',
  +   'fault 5: empty'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs:49:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'fault 1: empty', 'fault 2: empty', 'fault 3: empty', 'fault 4: empty', 'fault 5: empty' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

$ node challenges/lab-25-5-troubleshooting/part-1-five-faults/break.mjs
context guard: ok (kind-kc-c25)
pulling nginx:1.27 into kc-c25-control-plane (not counted in your time)
pulling busybox:1.36 into kc-c25-control-plane (not counted in your time)
pulling nginx:1.27 into kc-c25-worker (not counted in your time)
pulling busybox:1.36 into kc-c25-worker (not counted in your time)
pulling nginx:1.27 into kc-c25-worker2 (not counted in your time)
pulling busybox:1.36 into kc-c25-worker2 (not counted in your time)
demo: menu is healthy, to compare with
clock started: 2026-12-14T12:16:04.177Z. You have 30 minutes for five faults in the namespace shop.

# Fault 1: every new Pod is Pending
$ kubectl --context kind-kc-c25 get nodes
NAME                   STATUS                     ROLES           AGE   VERSION
kc-c25-control-plane   Ready                      control-plane   46s   v1.37.0
kc-c25-worker          Ready,SchedulingDisabled   <none>          35s   v1.37.0
kc-c25-worker2         Ready                      <none>          35s   v1.37.0

$ kubectl --context kind-kc-c25 get pods -n shop
NAME                       READY   STATUS    RESTARTS   AGE
cart-76c954c4d-b6tgg       0/1     Pending   0          0s
cart-76c954c4d-ksxvr       0/1     Pending   0          0s
reports-855c655d9f-66q5v   0/1     Pending   0          0s

$ kubectl --context kind-kc-c25 describe pod -n shop -l app=cart | grep -A12 Events
(exit 1)

$ kubectl --context kind-kc-c25 uncordon kc-c25-worker
node/kc-c25-worker uncordoned

$ kubectl --context kind-kc-c25 taint node kc-c25-worker2 maintenance-
node/kc-c25-worker2 untainted

# Fault 2: cart has endpoints, but calls to it are refused
$ kubectl --context kind-kc-c25 get endpoints cart -n shop
Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
NAME   ENDPOINTS   AGE
cart   <none>      0s

$ kubectl --context kind-kc-c25 get service cart -n shop -o yaml
apiVersion: v1
kind: Service
metadata:
  annotations:
    kubectl.kubernetes.io/last-applied-configuration: |
      {"apiVersion":"v1","kind":"Service","metadata":{"annotations":{},"labels":{"kc.lab":"25-5"},"name":"cart","namespace":"shop"},"spec":{"ports":[{"port":80,"targetPort":8080}],"selector":{"app":"cart"}}}
  creationTimestamp: "2026-12-14T12:16:04Z"
  labels:
    kc.lab: 25-5
  name: cart
  namespace: shop
  resourceVersion: "679"
  uid: 4c527f81-54f9-4c56-93f7-a997d5845fca
spec:
  clusterIP: 10.96.202.179
  clusterIPs:
  - 10.96.202.179
  internalTrafficPolicy: Cluster
  ipFamilies:
  - IPv4
  ipFamilyPolicy: SingleStack
  ports:
  - port: 80
    protocol: TCP
    targetPort: 8080
  selector:
    app: cart
  sessionAffinity: None
  type: ClusterIP
status:
  loadBalancer: {}

$ kubectl --context kind-kc-c25 get deployment cart -n shop -o jsonpath='{.spec.template.spec.containers[*].ports}'
[{"containerPort":80,"name":"http","protocol":"TCP"}]

$ kubectl --context kind-kc-c25 patch service cart -n shop --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
service/cart patched

# Fault 3: orders shows 0/2 and has no Pods
$ kubectl --context kind-kc-c25 get deployment orders -n shop
NAME     READY   UP-TO-DATE   AVAILABLE   AGE
orders   0/2     0            0           0s

$ kubectl --context kind-kc-c25 describe replicaset -n shop -l app=orders | grep -B2 -A6 Events
  ----             ------  ------
  ReplicaFailure   True    FailedCreate
Events:
  Type     Reason        Age   From                   Message
  ----     ------        ----  ----                   -------
  Warning  FailedCreate  0s    replicaset-controller  Error creating: pods "orders-59d9d96965-z2npw" is forbidden: failed quota: shop-quota: must specify limits.memory for: orders; requests.memory for: orders
  Warning  FailedCreate  0s    replicaset-controller  Error creating: pods "orders-59d9d96965-4bbvs" is forbidden: failed quota: shop-quota: must specify limits.memory for: orders; requests.memory for: orders
  Warning  FailedCreate  0s    replicaset-controller  Error creating: pods "orders-59d9d96965-75ft5" is forbidden: failed quota: shop-quota: must specify limits.memory for: orders; requests.memory for: orders
  Warning  FailedCreate  0s    replicaset-controller  Error creating: pods "orders-59d9d96965-h2qf6" is forbidden: failed quota: shop-quota: must specify limits.memory for: orders; requests.memory for: orders

$ kubectl --context kind-kc-c25 describe quota shop-quota -n shop
Name:            shop-quota
Namespace:       shop
Resource         Used   Hard
--------         ----   ----
limits.memory    384Mi  4Gi
pods             3      12
requests.memory  192Mi  2Gi

$ kubectl --context kind-kc-c25 set resources deployment/orders -n shop --requests=memory=64Mi --limits=memory=128Mi
deployment.apps/orders resource requirements updated

# Fault 4: payments shows 0/1 and has no Pods
$ kubectl --context kind-kc-c25 describe replicaset -n shop -l app=payments | grep -B2 -A6 Events
  ----             ------  ------
  ReplicaFailure   True    FailedCreate
Events:
  Type     Reason        Age              From                   Message
  ----     ------        ----             ----                   -------
  Warning  FailedCreate  1s (x8 over 1s)  replicaset-controller  Error creating: pods "payments-6f549dd4bd-" is forbidden: error looking up service account shop/payments-sa: serviceaccount "payments-sa" not found

$ kubectl --context kind-kc-c25 create serviceaccount payments-sa -n shop
serviceaccount/payments-sa created

$ kubectl --context kind-kc-c25 rollout restart deployment/payments -n shop
deployment.apps/payments restarted

# Fault 5: the reports Pod is Pending
$ kubectl --context kind-kc-c25 get pods -n shop -l app=reports
NAME                       READY   STATUS    RESTARTS   AGE
reports-855c655d9f-66q5v   0/1     Pending   0          1s

$ kubectl --context kind-kc-c25 describe pvc reports-data -n shop
Name:          reports-data
Namespace:     shop
StorageClass:  fast
Status:        Pending
Volume:        
Labels:        kc.lab=25-5
Annotations:   <none>
Finalizers:    [kubernetes.io/pvc-protection]
Capacity:      
Access Modes:  
VolumeMode:    Filesystem
Used By:       reports-855c655d9f-66q5v
Events:
  Type     Reason              Age   From                         Message
  ----     ------              ----  ----                         -------
  Warning  ProvisioningFailed  1s    persistentvolume-controller  storageclass.storage.k8s.io "fast" not found

$ kubectl --context kind-kc-c25 get pv reports-pv
NAME         CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS      CLAIM   STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
reports-pv   1Gi        RWO            Retain           Available           manual         <unset>                          1s

$ kubectl --context kind-kc-c25 get pvc reports-data -n shop -o json | jq 'del(.status,.metadata.uid,.metadata.resourceVersion,.metadata.creationTimestamp,.metadata.annotations,.spec.volumeName) | .spec.storageClassName="manual"' > /tmp/tmp.mjKn9ckf3Q/reports-data.json

$ cat /tmp/tmp.mjKn9ckf3Q/reports-data.json
{
  "apiVersion": "v1",
  "kind": "PersistentVolumeClaim",
  "metadata": {
    "finalizers": [
      "kubernetes.io/pvc-protection"
    ],
    "labels": {
      "kc.lab": "25-5"
    },
    "name": "reports-data",
    "namespace": "shop"
  },
  "spec": {
    "accessModes": [
      "ReadWriteOnce"
    ],
    "resources": {
      "requests": {
        "storage": "1Gi"
      }
    },
    "storageClassName": "manual",
    "volumeMode": "Filesystem"
  }
}

$ kubectl --context kind-kc-c25 delete pvc reports-data -n shop
persistentvolumeclaim "reports-data" deleted from shop namespace

$ kubectl --context kind-kc-c25 apply -f /tmp/tmp.mjKn9ckf3Q/reports-data.json
persistentvolumeclaim/reports-data created

# wait for the Pods, then evidence.md, the test and finish.mjs
$ kubectl --context kind-kc-c25 rollout status deployment/cart -n shop --timeout=240s
deployment "cart" successfully rolled out

$ kubectl --context kind-kc-c25 rollout status deployment/orders -n shop --timeout=240s
Waiting for deployment "orders" rollout to finish: 1 of 2 updated replicas are available...
deployment "orders" successfully rolled out

$ kubectl --context kind-kc-c25 rollout status deployment/payments -n shop --timeout=240s
deployment "payments" successfully rolled out

$ kubectl --context kind-kc-c25 rollout status deployment/reports -n shop --timeout=240s
Waiting for deployment "reports" rollout to finish: 0 of 1 updated replicas are available...
deployment "reports" successfully rolled out

$ kubectl --context kind-kc-c25 get pods,pvc -n shop
NAME                            READY   STATUS        RESTARTS   AGE
pod/cart-76c954c4d-b6tgg        1/1     Running       0          4s
pod/cart-76c954c4d-ksxvr        1/1     Running       0          4s
pod/orders-77848fdcd-btwgv      1/1     Running       0          3s
pod/orders-77848fdcd-lwmtt      1/1     Running       0          2s
pod/payments-6f549dd4bd-xtlqm   1/1     Terminating   0          3s
pod/payments-7797b79df8-w2w5l   1/1     Running       0          3s
pod/reports-855c655d9f-66q5v    1/1     Running       0          4s

NAME                                 STATUS   VOLUME       CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/reports-data   Bound    reports-pv   1Gi        RWO            manual         <unset>                 2s

$ grep -v '^fault 6:' challenges/lab-25-5-troubleshooting/part-1-five-faults/reference/evidence.md > challenges/lab-25-5-troubleshooting/part-1-five-faults/evidence.md

$ cat challenges/lab-25-5-troubleshooting/part-1-five-faults/evidence.md
# Evidence

One line per fault: the symptom, the words that proved the cause, and the fix.

fault 1: all new shop Pods Pending; scheduler event: 1 node had untolerated taint maintenance, 1 node unschedulable, 1 node the control-plane taint (correct, kept); uncordoned kc-c25-worker, removed the maintenance taint from kc-c25-worker2
fault 2: cart had 2 endpoints but calls were refused; Service targetPort 8080, container port 80 named http; set targetPort 80; wget from a Pod in shop returns the page
fault 3: orders 0/2 and no Pods; ReplicaSet FailedCreate, failed quota shop-quota, must specify memory requests and limits; set 64Mi and 128Mi, quota kept
fault 4: payments 0/1 and no Pods; ReplicaSet FailedCreate, error looking up service account shop/payments-sa, not found; created payments-sa in shop, restarted the rollout
fault 5: reports Pod Pending, pod has unbound immediate PersistentVolumeClaims; claim event storageclass fast not found; reports-pv is class manual; recreated the claim with class manual

$ node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs
✔ evidence.md: a line for each of the five faults, naming its cause (2.108453ms)
✔ fault 1: every new Pod is Pending (422.998754ms)
✔ fault 2: cart has endpoints, but calls to it are refused (4624.754352ms)
✔ fault 3: orders shows 0/2 and has no Pods at all (151.452287ms)
✔ fault 4: payments shows 0/1 and has no Pods (86.860174ms)
✔ fault 5: the reports Pod is Pending (90.92868ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5468.206364

$ node challenges/lab-25-5-troubleshooting/part-1-five-faults/finish.mjs
context guard: ok (kind-kc-c25)
5 of 5 faults fixed in 1 minutes (limit 30)
facts written: node toolkit/facts.js l25.5


========================================================
```
