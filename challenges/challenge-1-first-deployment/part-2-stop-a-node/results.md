# Challenge 1, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the same delete-and-apply step in part 1 (challenge bug 2). run.mjs asks for a manual stop even with `--repeat`, so the script played the `docker stop` and `docker start` of the first cycle itself.

Key numbers (3 cycles, kc-c1-worker2 held 3 Pods): the Node went NotReady (Ready=Unknown) after **49 s**; the Pods were Ready again on other nodes after **348.2, 353.5 and 350.2 s** (median **350.2 s**, guess 360 s); the node was Ready again **2.2 s** after its container started; the Terminating Pods cleared. The test passes (5 of 5).

```text
Part 2: stop a node
==================================================================

# Before the run: where the Pods are, and their tolerations (300 s each)
$ kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS        RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-859895fd57-pd5z8   0/1     Terminating   0          6s    10.244.1.3   kc-c1-worker    <none>           <none>
daftar-api-859895fd57-ts5pg   0/1     Terminating   0          6s    10.244.1.2   kc-c1-worker    <none>           <none>
daftar-api-86f888bdfc-9fm5h   1/1     Running       0          6s    10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-h6fp4   1/1     Running       0          6s    10.244.1.4   kc-c1-worker    <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running       0          6s    10.244.2.4   kc-c1-worker2   <none>           <none>

$ kubectl get pods -l app=daftar-api -o 'custom-columns=NAME:.metadata.name,KEY:.spec.tolerations[*].key,SECONDS:.spec.tolerations[*].tolerationSeconds'
NAME                          KEY                                                           SECONDS
daftar-api-859895fd57-pd5z8   node.kubernetes.io/not-ready,node.kubernetes.io/unreachable   300,300
daftar-api-859895fd57-ts5pg   node.kubernetes.io/not-ready,node.kubernetes.io/unreachable   300,300
daftar-api-86f888bdfc-9fm5h   node.kubernetes.io/not-ready,node.kubernetes.io/unreachable   300,300
daftar-api-86f888bdfc-h6fp4   node.kubernetes.io/not-ready,node.kubernetes.io/unreachable   300,300
daftar-api-86f888bdfc-rgcsp   node.kubernetes.io/not-ready,node.kubernetes.io/unreachable   300,300

# The guess: the reference value (360 s) from reference/prediction.json, committed before the run
$ cp -R challenges/challenge-1-first-deployment/part-2-stop-a-node/reference/. challenges/challenge-1-first-deployment/part-2-stop-a-node/ && rm -rf challenges/challenge-1-first-deployment/part-2-stop-a-node/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-1-first-deployment/part-2-stop-a-node/prediction.json
{ "recover_s_guess": 360 }

$ git add challenges/challenge-1-first-deployment/part-2-stop-a-node/prediction.json && git commit -m "Challenge 1: my recovery guess"
[main 4259ba5] Challenge 1: my recovery guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Step 2 (terminal 2): kubectl get nodes -w, in the background, with the time of each line
# Steps 1, 3, 4 and 5: run.mjs, docker stop, the Pods now and then, docker start
$ node challenges/challenge-1-first-deployment/part-2-stop-a-node/run.mjs 
context guard: ok (kind-kc-c1)
Pods on kc-c1-worker: 1, on kc-c1-worker2: 2
stop this node now, in another terminal: docker stop kc-c1-worker
$ docker stop kc-c1-worker
kc-c1-worker
kc-c1-worker stopped; watching the Node and the Pods (up to 15 minutes)
Node kc-c1-worker Ready=Unknown after 45.6 s
  1 min since the stop, still waiting
  2 min since the stop, still waiting
  3 min since the stop, still waiting
  4 min since the stop, still waiting
  5 min since the stop, still waiting
Pods on kc-c1-worker are Terminating after 345.8 s

stopped node:            kc-c1-worker (1 Pods on it)
Node NotReady after:     45.6 s
3 Pods Ready again after: 346.9 s
your guess was:          360 s
start the node again:    docker start kc-c1-worker

$ docker start kc-c1-worker
kc-c1-worker
Node kc-c1-worker Ready again 2.2 s after its container started
the Terminating Pods are gone

c1.p2.stopped_node = "kc-c1-worker"
c1.p2.pods_on_stopped_node = 1
c1.p2.ready_condition = "Unknown"
c1.p2.notready_s = 45.6
c1.p2.recover_s = 346.9
c1.p2.recover_runs_s = [346.9]
c1.p2.runs = 1
c1.p2.terminating_seen = true
c1.p2.back_ready_s = 2.2
c1.p2.terminating_cleared = true
wrote 10 facts to facts.json
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-6tn7j   1/1     Running   0          6s      10.244.2.5   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-9fm5h   1/1     Running   0          5m59s   10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running   0          5m59s   10.244.2.4   kc-c1-worker2   <none>           <none>

kubectl get pods -l app=daftar-api -o wide, sampled while the run was going:
--- 09:30:53  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE    IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-9fm5h   1/1     Running   0          2m6s   10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-h6fp4   1/1     Running   0          2m6s   10.244.1.4   kc-c1-worker    <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running   0          2m6s   10.244.2.4   kc-c1-worker2   <none>           <none>
--- 09:32:53  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE    IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-9fm5h   1/1     Running   0          4m6s   10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-h6fp4   1/1     Running   0          4m6s   10.244.1.4   kc-c1-worker    <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running   0          4m6s   10.244.2.4   kc-c1-worker2   <none>           <none>

# Step 6: the Node is Ready and the new Pods stay where they are
$ kubectl get nodes
NAME                  STATUS   ROLES           AGE     VERSION
kc-c1-control-plane   Ready    control-plane   6m57s   v1.37.0
kc-c1-worker          Ready    <none>          6m42s   v1.37.0
kc-c1-worker2         Ready    <none>          6m42s   v1.37.0

$ kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-6tn7j   1/1     Running   0          7s    10.244.2.5   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-9fm5h   1/1     Running   0          6m    10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running   0          6m    10.244.2.4   kc-c1-worker2   <none>           <none>

# Step 7: run.mjs --repeat 2 (the first cycle is stopped by hand again, the repeats by the script)
$ node challenges/challenge-1-first-deployment/part-2-stop-a-node/run.mjs --repeat 2
context guard: ok (kind-kc-c1)
Pods on kc-c1-worker: 0, on kc-c1-worker2: 3
stop this node now, in another terminal: docker stop kc-c1-worker2
$ docker stop kc-c1-worker2
kc-c1-worker2
kc-c1-worker2 stopped; watching the Node and the Pods (up to 15 minutes)
Node kc-c1-worker2 Ready=Unknown after 46.8 s
  1 min since the stop, still waiting
  2 min since the stop, still waiting
  3 min since the stop, still waiting
  4 min since the stop, still waiting
  5 min since the stop, still waiting
Pods on kc-c1-worker2 are Terminating after 347 s

stopped node:            kc-c1-worker2 (3 Pods on it)
Node NotReady after:     46.8 s
3 Pods Ready again after: 348.2 s
your guess was:          360 s
start the node again:    docker start kc-c1-worker2

$ docker start kc-c1-worker2
kc-c1-worker2
Node kc-c1-worker2 Ready again 2.2 s after its container started
the Terminating Pods are gone

repeat 1 of 2: waiting for 3 Ready Nodes and Pods and no Terminating Pod
stopping kc-c1-worker (3 Pods on it)
kc-c1-worker stopped; watching the Node and the Pods (up to 15 minutes)
Node kc-c1-worker Ready=Unknown after 52.3 s
  1 min since the stop, still waiting
  2 min since the stop, still waiting
  3 min since the stop, still waiting
  4 min since the stop, still waiting
  5 min since the stop, still waiting
Pods on kc-c1-worker are Terminating after 352.4 s

stopped node:            kc-c1-worker (3 Pods on it)
Node NotReady after:     52.3 s
3 Pods Ready again after: 353.5 s
your guess was:          360 s
starting it again:       docker start kc-c1-worker

starting kc-c1-worker
Node kc-c1-worker Ready again 2.2 s after its container started
the Terminating Pods are gone

repeat 2 of 2: waiting for 3 Ready Nodes and Pods and no Terminating Pod
stopping kc-c1-worker2 (3 Pods on it)
kc-c1-worker2 stopped; watching the Node and the Pods (up to 15 minutes)
Node kc-c1-worker2 Ready=Unknown after 49 s
  1 min since the stop, still waiting
  2 min since the stop, still waiting
  3 min since the stop, still waiting
  4 min since the stop, still waiting
  5 min since the stop, still waiting
Pods on kc-c1-worker2 are Terminating after 349.1 s

stopped node:            kc-c1-worker2 (3 Pods on it)
Node NotReady after:     49 s
3 Pods Ready again after: 350.2 s
your guess was:          360 s
starting it again:       docker start kc-c1-worker2

starting kc-c1-worker2
Node kc-c1-worker2 Ready again 2.2 s after its container started
the Terminating Pods are gone

c1.p2.stopped_node = "kc-c1-worker2"
c1.p2.pods_on_stopped_node = 3
c1.p2.ready_condition = "Unknown"
c1.p2.notready_s = 49
c1.p2.recover_s = 350.2
c1.p2.recover_runs_s = [348.2,353.5,350.2]
c1.p2.runs = 3
c1.p2.terminating_seen = true
c1.p2.back_ready_s = 2.2
c1.p2.terminating_cleared = true
wrote 10 facts to facts.json
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE           NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-6csxq   1/1     Running   0          6s    10.244.1.4   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-hkg2m   1/1     Running   0          6s    10.244.1.2   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-xv45m   1/1     Running   0          6s    10.244.1.3   kc-c1-worker   <none>           <none>

kubectl get pods -l app=daftar-api -o wide, sampled while the run was going:
--- 09:36:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE    IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-6tn7j   1/1     Running   0          2m7s   10.244.2.5   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-9fm5h   1/1     Running   0          8m     10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running   0          8m     10.244.2.4   kc-c1-worker2   <none>           <none>
--- 09:38:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE    IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-6tn7j   1/1     Running   0          4m7s   10.244.2.5   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-9fm5h   1/1     Running   0          10m    10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-rgcsp   1/1     Running   0          10m    10.244.2.4   kc-c1-worker2   <none>           <none>
--- 09:40:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE           NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-dmwzp   1/1     Running   0          12s   10.244.1.3   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-f5qgp   1/1     Running   0          12s   10.244.1.4   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-shlkq   1/1     Running   0          12s   10.244.1.2   kc-c1-worker   <none>           <none>
--- 09:42:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE           NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-dmwzp   1/1     Running   0          2m12s   10.244.1.3   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-f5qgp   1/1     Running   0          2m12s   10.244.1.4   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-shlkq   1/1     Running   0          2m12s   10.244.1.2   kc-c1-worker   <none>           <none>
--- 09:44:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE           NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-dmwzp   1/1     Running   0          4m12s   10.244.1.3   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-f5qgp   1/1     Running   0          4m12s   10.244.1.4   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-shlkq   1/1     Running   0          4m12s   10.244.1.2   kc-c1-worker   <none>           <none>
--- 09:46:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-257cx   1/1     Running   0          12s   10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-lb6l4   1/1     Running   0          12s   10.244.2.4   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-zb9k9   1/1     Running   0          12s   10.244.2.2   kc-c1-worker2   <none>           <none>
--- 09:48:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-257cx   1/1     Running   0          2m12s   10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-lb6l4   1/1     Running   0          2m12s   10.244.2.4   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-zb9k9   1/1     Running   0          2m12s   10.244.2.2   kc-c1-worker2   <none>           <none>
--- 09:50:47  kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE     IP           NODE            NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-257cx   1/1     Running   0          4m12s   10.244.2.3   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-lb6l4   1/1     Running   0          4m12s   10.244.2.4   kc-c1-worker2   <none>           <none>
daftar-api-86f888bdfc-zb9k9   1/1     Running   0          4m12s   10.244.2.2   kc-c1-worker2   <none>           <none>

$ kubectl get nodes
NAME                  STATUS   ROLES           AGE   VERSION
kc-c1-control-plane   Ready    control-plane   24m   v1.37.0
kc-c1-worker          Ready    <none>          24m   v1.37.0
kc-c1-worker2         Ready    <none>          24m   v1.37.0

$ kubectl get pods -l app=daftar-api -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP           NODE           NOMINATED NODE   READINESS GATES
daftar-api-86f888bdfc-6csxq   1/1     Running   0          7s    10.244.1.4   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-hkg2m   1/1     Running   0          7s    10.244.1.2   kc-c1-worker   <none>           <none>
daftar-api-86f888bdfc-xv45m   1/1     Running   0          7s    10.244.1.3   kc-c1-worker   <none>           <none>

kubectl get nodes -w, as it ran in terminal 2:
09:28:53 NAME                  STATUS   ROLES           AGE   VERSION
09:28:53 kc-c1-control-plane   Ready    control-plane   63s   v1.37.0
09:28:53 kc-c1-worker          Ready    <none>          48s   v1.37.0
09:28:53 kc-c1-worker2         Ready    <none>          48s   v1.37.0
09:28:54 kc-c1-control-plane   Ready    control-plane   64s   v1.37.0
09:29:06 kc-c1-worker2         Ready    <none>          61s   v1.37.0
09:29:39 kc-c1-worker          NotReady   <none>          94s   v1.37.0
09:29:39 kc-c1-worker          NotReady   <none>          94s   v1.37.0
09:29:40 kc-c1-worker          NotReady   <none>          95s   v1.37.0
09:31:49 kc-c1-worker2         Ready      <none>          3m44s   v1.37.0
09:33:40 kc-c1-control-plane   Ready      control-plane   5m50s   v1.37.0
09:34:44 kc-c1-worker          Ready      <none>          6m39s   v1.37.0
09:34:44 kc-c1-worker          Ready      <none>          6m39s   v1.37.0
09:34:45 kc-c1-worker          Ready      <none>          6m40s   v1.37.0
09:35:35 kc-c1-worker2         NotReady   <none>          7m30s   v1.37.0
09:35:35 kc-c1-worker2         NotReady   <none>          7m30s   v1.37.0
09:35:35 kc-c1-worker2         NotReady   <none>          7m30s   v1.37.0
09:38:44 kc-c1-control-plane   Ready      control-plane   10m     v1.37.0
09:40:39 kc-c1-worker2         Ready      <none>          12m     v1.37.0
09:40:39 kc-c1-worker2         Ready      <none>          12m     v1.37.0
09:40:40 kc-c1-worker2         Ready      <none>          12m     v1.37.0
09:41:35 kc-c1-worker          NotReady   <none>          13m     v1.37.0
09:41:35 kc-c1-worker          NotReady   <none>          13m     v1.37.0
09:41:35 kc-c1-worker          NotReady   <none>          13m     v1.37.0
09:43:50 kc-c1-control-plane   Ready      control-plane   16m     v1.37.0
09:44:04 kc-c1-worker2         Ready      <none>          15m     v1.37.0
09:46:38 kc-c1-worker          Ready      <none>          18m     v1.37.0
09:46:38 kc-c1-worker          Ready      <none>          18m     v1.37.0
09:46:40 kc-c1-worker          Ready      <none>          18m     v1.37.0
09:47:30 kc-c1-worker2         NotReady   <none>          19m     v1.37.0
09:47:30 kc-c1-worker2         NotReady   <none>          19m     v1.37.0
09:47:30 kc-c1-worker2         NotReady   <none>          19m     v1.37.0
09:48:56 kc-c1-control-plane   Ready      control-plane   21m     v1.37.0
09:52:04 kc-c1-worker          Ready      <none>          23m     v1.37.0
09:52:34 kc-c1-worker2         Ready      <none>          24m     v1.37.0
09:52:34 kc-c1-worker2         Ready      <none>          24m     v1.37.0
09:52:35 kc-c1-worker2         Ready      <none>          24m     v1.37.0

# Step 8: the test passes
$ node --test challenges/challenge-1-first-deployment/part-2-stop-a-node/test.mjs
✔ prediction.json holds your guess in seconds (1.674963ms)
✔ at least one stop was timed (0.159824ms)
✔ the Node went NotReady, and the Pods came back later (0.117431ms)
✔ the stopped node held at least one Pod (0.090667ms)
✔ the node was started again and the Terminating Pods cleared (0.216519ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 70.328871

==================================================================
```
