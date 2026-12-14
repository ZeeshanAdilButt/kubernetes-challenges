# Challenge 1, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used (see challenge-bugs.md): the image is checked on every node with crictl before the Deployment is applied, and after the fixed file is applied the script deletes the Deployment and applies it again, because the first apply of the starter stored imagePullPolicy Always and a changed tag does not reset it. Without that step the new Pod kept trying a registry (challenge bug 2).

Key numbers: after the fix **3 of 3** replicas Ready, Pods on **2** workers, **0** on the control plane. The test passes (3 of 3).

```text
Part 1: apply and watch
==================================================================

# Step 1: the test fails on purpose on the starter
$ node --test challenges/challenge-1-first-deployment/part-1-apply-and-watch/test.mjs
✖ deployment.yaml asks for 3 replicas (1.445631ms)
✖ deployment.yaml pins the image daftar-api:1.0.0 (0.342697ms)
✖ the cluster reported 3 ready replicas of daftar-api:1.0.0 (0.316776ms)
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 78.258198

✖ failing tests:

test at challenges/challenge-1-first-deployment/part-1-apply-and-watch/test.mjs:15:1
✖ deployment.yaml asks for 3 replicas (1.445631ms)
  AssertionError [ERR_ASSERTION]: spec.replicas is 1: the TODO asks for three copies
  
  1 !== 3
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 3,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-1-first-deployment/part-1-apply-and-watch/test.mjs:19:1
✖ deployment.yaml pins the image daftar-api:1.0.0 (0.342697ms)
  AssertionError [ERR_ASSERTION]: daftar-api uses daftar-api:latest: with :latest or no tag the pull policy is Always and the kubelet tries a registry. Use the tag you loaded into kind
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-1-first-deployment/part-1-apply-and-watch/test.mjs:29:1
✖ the cluster reported 3 ready replicas of daftar-api:1.0.0 (0.316776ms)
  AssertionError [ERR_ASSERTION]: c1.p1.ready_replicas is missing: apply the fixed file, wait for READY 3/3, then node challenges/challenge-1-first-deployment/part-1-apply-and-watch/run.mjs
  
  undefined !== 3
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 3,
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# Step 2: apply the starter (replicas 1, image daftar-api:latest)
$ kubectl --context kind-kc-c1 apply -f challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
deployment.apps/daftar-api created

# Step 3: the Pod shows ErrImagePull, then ImagePullBackOff
$ kubectl get pods
NAME                          READY   STATUS         RESTARTS   AGE
daftar-api-859895fd57-d8cxl   0/1     ErrImagePull   0          3s

# Step 4: the events say the kubelet failed to pull daftar-api:latest
$ kubectl describe pods -l app=daftar-api | tail -n 8
  Type     Reason     Age   From               Message
  ----     ------     ----  ----               -------
  Normal   Scheduled  3s    default-scheduler  Successfully assigned default/daftar-api-859895fd57-d8cxl to kc-c1-worker2
  Normal   Pulling    2s    kubelet            spec.containers{daftar-api}: Pulling image "daftar-api:latest"
  Warning  Failed     2s    kubelet            spec.containers{daftar-api}: Failed to pull image "daftar-api:latest": failed to pull and unpack image "docker.io/library/daftar-api:latest": failed to resolve reference "docker.io/library/daftar-api:latest": pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed
  Warning  Failed     2s    kubelet            spec.containers{daftar-api}: Error: ErrImagePull
  Normal   BackOff    1s    kubelet            spec.containers{daftar-api}: Back-off pulling image "daftar-api:latest"
  Warning  Failed     1s    kubelet            spec.containers{daftar-api}: Error: ImagePullBackOff

# Step 5: fix both TODO lines (replicas: 3 and image: daftar-api:1.0.0)
$ cp -R challenges/challenge-1-first-deployment/part-1-apply-and-watch/reference/. challenges/challenge-1-first-deployment/part-1-apply-and-watch/ && rm -rf challenges/challenge-1-first-deployment/part-1-apply-and-watch/reference   (the reference fix, laid over its parent)

$ git diff --stat -- challenges/challenge-1-first-deployment/part-1-apply-and-watch
 .../part-1-apply-and-watch/deployment.yaml            |  4 ++--
 .../part-1-apply-and-watch/reference/deployment.yaml  | 19 -------------------
 2 files changed, 2 insertions(+), 21 deletions(-)

$ git diff -- challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
diff --git a/challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml b/challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
index 21e94b4..47f8ae9 100644
--- a/challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
+++ b/challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
@@ -3,7 +3,7 @@ kind: Deployment
 metadata:
   name: daftar-api
 spec:
-  replicas: 1                 # TODO: three copies
+  replicas: 3
   selector:
     matchLabels:
       app: daftar-api
@@ -14,6 +14,6 @@ spec:
     spec:
       containers:
         - name: daftar-api
-          image: daftar-api:latest   # TODO: the tag you loaded into kind
+          image: daftar-api:1.0.0
           ports:
             - containerPort: 8080

# Step 6: apply the fixed file
$ kubectl --context kind-kc-c1 apply -f challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
deployment.apps/daftar-api configured

$ kubectl get deployment daftar-api -o custom-columns=IMAGE:.spec.template.spec.containers[0].image,PULLPOLICY:.spec.template.spec.containers[0].imagePullPolicy
IMAGE              PULLPOLICY
daftar-api:1.0.0   Always

# The stored pull policy is still Always, so the kubelet tries a registry for 1.0.0. Delete the Deployment and apply the fixed file again.
$ kubectl --context kind-kc-c1 delete deployment daftar-api
deployment.apps "daftar-api" deleted from default namespace

$ kubectl --context kind-kc-c1 apply -f challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml
deployment.apps/daftar-api created

$ kubectl get deployment daftar-api -o custom-columns=IMAGE:.spec.template.spec.containers[0].image,PULLPOLICY:.spec.template.spec.containers[0].imagePullPolicy
IMAGE              PULLPOLICY
daftar-api:1.0.0   IfNotPresent

# Step 7: READY 3/3 after a few seconds
$ kubectl --context kind-kc-c1 rollout status deployment/daftar-api --timeout=180s
Waiting for deployment spec update to be observed...
Waiting for deployment "daftar-api" rollout to finish: 0 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl get deployment daftar-api
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   3/3     3            3           5s

# Step 8: the NODE column
$ kubectl get pods -o wide
NAME                          READY   STATUS        RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-859895fd57-d8cxl   0/1     Terminating   0          9s    10.244.2.2   kc-c1-worker2   <none>           <none>
daftar-api-859895fd57-pd5z8   0/1     Terminating   0          5s    10.244.1.3   kc-c1-worker    <none>           <none>
daftar-api-859895fd57-ts5pg   0/1     Terminating   0          5s    10.244.1.2   kc-c1-worker    <none>           <none>
daftar-api-86f888bdfc-9fm5h   1/1     Running       0          5s    10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-h6fp4   1/1     Running       0          5s    10.244.1.4   kc-c1-worker    <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running       0          5s    10.244.2.4   kc-c1-worker2   <none>           <none>

# Step 9: run.mjs
$ node challenges/challenge-1-first-deployment/part-1-apply-and-watch/run.mjs
context guard: ok (kind-kc-c1)
POD                           NODE
daftar-api-86f888bdfc-9fm5h   kc-c1-worker2
daftar-api-86f888bdfc-h6fp4   kc-c1-worker
daftar-api-86f888bdfc-rgcsp   kc-c1-worker2
c1.p1.ready_replicas = 3
c1.p1.nodes_used = 2
c1.p1.pods_on_control_plane = 0
c1.p1.image = daftar-api:1.0.0
wrote 4 facts to facts.json

# Step 10: the test passes
$ node --test challenges/challenge-1-first-deployment/part-1-apply-and-watch/test.mjs
✔ deployment.yaml asks for 3 replicas (0.833329ms)
✔ deployment.yaml pins the image daftar-api:1.0.0 (0.20357ms)
✔ the cluster reported 3 ready replicas of daftar-api:1.0.0 (0.157192ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 67.598119

# Step 11: commit
$ git add challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml

$ git commit -m "Challenge 1: fixed Deployment"
[main 2382527] Challenge 1: fixed Deployment
 1 file changed, 2 insertions(+), 2 deletions(-)

==================================================================
```
