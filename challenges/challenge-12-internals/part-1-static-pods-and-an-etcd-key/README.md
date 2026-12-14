# Challenge 12 part 1: static Pods and an etcd key

Why you care: when the control plane misbehaves (chapter 13.1), the person who knows where its parts live fixes it in minutes. On a kind node, and on every kubeadm cluster, the control plane is four static Pods: files the kubelet reads from a folder, with copies in the API server that you can delete without touching the real thing. And everything the cluster remembers is a key in etcd. In this part you find both on your own cluster.

The idea (chapters 13.2 and 13.3): the kubelet runs each file in `/etc/kubernetes/manifests` as a Pod and posts a **mirror Pod** to the API server, marked with the annotation `kubernetes.io/config.mirror`. Deleting the mirror only deletes the copy; the kubelet posts it again and the container keeps running. Only the API server talks to etcd, and it stores each object under a key like `/registry/configmaps/<namespace>/<name>`, encoded as protobuf with the prefix `k8s`.

About 30 minutes. Cluster `kc-c12` (one node), context `kind-kc-c12`.

## Setup (once, before part 1)

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c12
kubectl config current-context
kubectl get nodes
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c12
kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/namespace.yaml
```

`namespace.yaml` creates the namespace `c12` and the LimitRange `c12-defaults`, which gives containers default requests and limits (part 2 relies on it). Nothing new is downloaded.

## The safety rule

Every command runs against `kc-c12`, context `kind-kc-c12`, and every script calls `guard(12)` first. The scripts use `docker exec` only on `kc-c12-control-plane` and refuse any other container. Nothing edits `/etc/kubernetes/manifests`, the kubelet settings, iptables or etcd. The only object deleted in `kube-system` is the scheduler's mirror Pod, which the kubelet recreates. etcd is read with `etcdctl get` only, and the only value read is your own ConfigMap. The policy and the broken webhook select only the namespace `c12`.

## Files

- `settings.yaml`: your ConfigMap `kapra-settings` in `c12` (given, do not change it).
- `findings.md`: seven lines ending in `____`; fill them in your own words as you go.
- `run.mjs`, `test.mjs`, `results.md`.

## Steps

`P1=challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key`

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test $P1/test.mjs` | Fails: the findings are blank and there are no facts. |
| 2 | `docker exec kc-c12-control-plane ls /etc/kubernetes/manifests` | Four files. |
| 3 | `kubectl get pods -n kube-system` | Four Pods whose names end in `-kc-c12-control-plane`. |
| 4 | `docker exec kc-c12-control-plane grep -l -r etcd-servers /etc/kubernetes/manifests` | One file. Lines 1 to 3 of `findings.md`. |
| 5 | `docker exec kc-c12-control-plane grep -e "--kubeconfig" /etc/kubernetes/manifests/kube-scheduler.yaml` | The scheduler's way to the API server. |
| 6 | `kubectl get pod kube-scheduler-kc-c12-control-plane -n kube-system -o jsonpath="{.metadata.annotations}"` | `kubernetes.io/config.mirror` among them. |
| 7 | `docker exec kc-c12-control-plane crictl ps --name kube-scheduler` | Note the container id and CREATED. |
| 8 | `kubectl --context kind-kc-c12 delete pod kube-scheduler-kc-c12-control-plane -n kube-system` | The only delete in `kube-system`. |
| 9 | `kubectl get pod kube-scheduler-kc-c12-control-plane -n kube-system` | Back, with a new AGE. |
| 10 | `docker exec kc-c12-control-plane crictl ps --name kube-scheduler` | Compare with step 7. Line 4. |
| 11 | `kubectl --context kind-kc-c12 apply -f $P1/settings.yaml` | |
| 12 | `kubectl exec -n kube-system etcd-kc-c12-control-plane -- etcdctl version` | Proves the client is in the etcd image. |
| 13 | `kubectl exec -n kube-system etcd-kc-c12-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key get /registry/configmaps/c12 --prefix --keys-only` | Your key and `kube-root-ca.crt`. |
| 14 | `kubectl exec -n kube-system etcd-kc-c12-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key get /registry/configmaps/c12/kapra-settings --print-value-only` | Starts with `k8s`. Lines 5 to 7. |
| 15 | `node $P1/run.mjs` | The summary; writes the facts and `results.md`. If it says the mirror Pod did not come back, wait a minute and run it again: a mirror Pod deleted twice in a short time can stay `Terminating` for a while. |
| 16 | `node toolkit/facts.js c12.p1` | |
| 17 | `node --test $P1/test.mjs` | Passes. |
| 18 | `git add $P1/findings.md $P1/results.md facts.json` | |
| 19 | `git commit -m "Challenge 12 part 1: static Pods and an etcd key"` | |

`run.mjs` repeats the reads, deletes the scheduler's mirror Pod once more and checks that the container id did not change, then reads your key from etcd as JSON so it can check the first bytes exactly. It also records `c12.p1.rv_equals_mod_revision`: note it in your log, and do not build on it, because the API treats resource versions as its own values.

## Facts the test checks

`c12.p1.static_pod_files` (4), `c12.p1.etcd_servers_files` (`kube-apiserver.yaml`), `c12.p1.mirror_pods` (4 or more), `c12.p1.mirror_recreated` and `c12.p1.scheduler_container_unchanged` (true), `c12.p1.etcdctl_present` (true), `c12.p1.etcd_key`, `c12.p1.etcd_value_prefix` (`k8s`), `c12.p1.etcd_value_fourth_byte` (0), `c12.p1.etcd_value_has_greeting` (true).

## What is different on Docker Desktop, WSL2 and Codespaces

- **Every setup.** The node commands use `docker exec` on the node container `kc-c12-control-plane`, which works the same with Docker Desktop on macOS and Windows, Docker Engine in WSL2, Linux and a Codespace. No load balancer is needed, so there is no `sudo` step.
- **PowerShell on Windows.** The `P1=...` lines are for bash, Git Bash and WSL2. In PowerShell write `$P1 = "challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key"` (and the same for `$P2`, `$P3`, `$P4`) and use it the same way. The `sh -c "..."` commands run `grep` inside the node, so they work from PowerShell too.
- **Docker Engine in WSL2.** Run everything inside WSL2.
- **Low memory.** One node and at most four small daftar-api Pods: the lightest cluster since challenge 5.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c12`. |
| `dockerExec: refusing container` | The script only uses `kc-c12-control-plane`; check `kind get clusters`. |
| `mirror Pod recreated: no` | The script waits up to 120 s. Wait a minute, check with `kubectl get pod kube-scheduler-kc-c12-control-plane -n kube-system` that the Pod is back, and run `node $P1/run.mjs` again. |
| `etcdctl version` says `executable file not found` | This etcd image has no etcdctl. Run `node $P1/run.mjs` to record it, note it in `findings.md` and tell your mentor. |
| `context deadline exceeded` or a certificate error from etcdctl | A flag is missing or mistyped; copy the whole line again. |
| `apply settings.yaml first` | `kubectl --context kind-kc-c12 apply -f $P1/settings.yaml`, then the script again. |
| `fill in every ____ in findings.md` | Replace every blank with a sentence in your own words. |
