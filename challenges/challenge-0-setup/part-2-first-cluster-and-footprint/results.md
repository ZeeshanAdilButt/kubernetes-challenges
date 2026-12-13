# Challenge 0, part 2: results

Reference run, 2026-12-13, on a Windows 11 laptop with Docker Desktop (engine 29.9.2, WSL2 backend, about 16 GB of memory for Docker), kind v0.33.0, kubectl v1.36.1 and Node.js 22.22.2 (the course asks for Node.js 24; the toolkit ran unchanged on 22). The run used its own kubeconfig file. It was made before the practice context was renamed from `kc-wrong` to `kc-guard-test` and before the `get-contexts` checks were added around it; with the new name the guard prints the same four lines with `kc-guard-test` in place of `kc-wrong`. A second run with the new name was cut short when the host ran out of memory, after it had shown the same guard lines and samples of 580, 585.7 and 591.7 MiB. The cluster creation time includes the first download of the node image.

`c0.p2.node_mem_mb` on this machine: **591 MiB** (samples 590.7, 595.1 and 591 MiB). Your number depends on your machine and Docker settings; chapter 2.3 may quote this one only as the reference machine's.

```text
$ node toolkit/cluster.mjs create kc-c0
cluster.mjs: creating kc-c0 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c0-control-plane is Ready
cluster.mjs: current context is now kind-kc-c0
cluster.mjs: LimitRange kc-defaults applied in namespace default
cluster.mjs: done in 313 s

$ kubectl config current-context
kind-kc-c0

$ kubectl get nodes
NAME                  STATUS   ROLES           AGE   VERSION
kc-c0-control-plane   Ready    control-plane   67s   v1.37.0

$ docker ps --filter name=kc-c0
CONTAINER ID   IMAGE                  COMMAND                  CREATED         STATUS              PORTS                       NAMES
cde7b2a66701   kindest/node:v1.37.0   "/usr/local/bin/entr…"   2 minutes ago   Up About a minute   127.0.0.1:49686->6443/tcp   kc-c0-control-plane

$ kubectl get pods -n kube-system
NAME                                          READY   STATUS    RESTARTS   AGE
coredns-559f6c778d-ddflh                      1/1     Running   0          56s
coredns-559f6c778d-kbffk                      1/1     Running   0          55s
etcd-kc-c0-control-plane                      1/1     Running   0          65s
kindnet-572vx                                 1/1     Running   0          44s
kube-apiserver-kc-c0-control-plane            1/1     Running   0          60s
kube-controller-manager-kc-c0-control-plane   1/1     Running   0          64s
kube-proxy-jv4kq                              1/1     Running   0          56s
kube-scheduler-kc-c0-control-plane            1/1     Running   0          60s

$ kubectl config set-context kc-wrong
Context "kc-wrong" created.

$ kubectl config use-context kc-wrong
Switched to context "kc-wrong".

$ node challenges/challenge-0-setup/part-2-first-cluster-and-footprint/run.mjs
context guard: stopped
  current kubectl context: kc-wrong
  this script runs only against: kind-kc-c0
  switch with: kubectl config use-context kind-kc-c0
recorded c0.p2.guard_refused = true
(exit 1)

$ kubectl config use-context kind-kc-c0
Switched to context "kind-kc-c0".

$ kubectl config delete-context kc-wrong
deleted context kc-wrong from C:\work\k8s-ref\kubeconfig

$ node challenges/challenge-0-setup/part-2-first-cluster-and-footprint/run.mjs
context guard: ok (kind-kc-c0)
waiting for the node and the kube-system Pods to be Ready ... ok
settling for 30 s
sample 1 of 3: kc-c0-control-plane 590.7 MiB
sample 2 of 3: kc-c0-control-plane 595.1 MiB
sample 3 of 3: kc-c0-control-plane 591 MiB
c0.p2.node_mem_mb = 591   your guess: 700
wrote 4 facts to facts.json

$ docker stats --no-stream kc-c0-control-plane
CONTAINER ID   NAME                  CPU %     MEM USAGE / LIMIT     MEM %     NET I/O           BLOCK I/O       PIDS
cde7b2a66701   kc-c0-control-plane   81.41%    593.6MiB / 15.46GiB   3.75%     58.8kB / 1.87MB   127kB / 664MB   323

$ node toolkit/cluster.mjs delete kc-c0
cluster.mjs: deleting kc-c0
cluster.mjs: done

$ kind get clusters
No kind clusters found.

$ node --test challenges/challenge-0-setup/part-2-first-cluster-and-footprint/test.mjs
TAP version 13
# Subtest: prediction.json holds your guess as a number
ok 1 - prediction.json holds your guess as a number
# Subtest: the guard refused the wrong context once
ok 2 - the guard refused the wrong context once
# Subtest: the node's memory was measured
ok 3 - the node's memory was measured
# Subtest: the cluster ran Kubernetes 1.37
ok 4 - the cluster ran Kubernetes 1.37
# Subtest: kc-c0 is deleted
ok 5 - kc-c0 is deleted
1..5
# tests 5
# suites 0
# pass 5
# fail 0
# cancelled 0
# skipped 0
# todo 0

$ cat facts.json
{
  "c0.p2.guard_refused": true,
  "c0.p2.guard_refused_context": "kc-wrong",
  "c0.p2.k8s_server_version": "v1.37.0",
  "c0.p2.node_count": 1,
  "c0.p2.node_mem_mb": 591,
  "c0.p2.node_mem_samples_mb": [
    590.7,
    595.1,
    591
  ]
}
```
