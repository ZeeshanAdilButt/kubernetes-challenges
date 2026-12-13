# Challenge 17 part 2: back up and restore etcd

etcd is the cluster's whole memory. On a managed cluster the provider backs it up; on your own control plane, a deleted Deployment or a broken upgrade is gone unless you took a snapshot and know how to put it back. In this part you take a snapshot, make a mistake on purpose, and restore, then the script repeats the drill and measures how long the API answers nothing.

About 35 minutes. Cluster `kc-c17` (one node), context `kind-kc-c17`. **This part changes the control plane**: it stops the static Pods and swaps etcd's data folder. Do it only on `kc-c17`. Every script calls the context guard first, uses `docker exec` on `kc-c17-control-plane` only, and moves the static Pod files back in a `finally` block, printing `static Pod files are back in /etc/kubernetes/manifests` (or the exact command to run if that failed).

## The idea

- `etcdctl snapshot save` writes the whole key space to one file. The file holds every Secret in the cluster, so it never leaves the node here, and `*.db` is in the challenge's `.gitignore`.
- A restore is not a copy back. `etcdutl snapshot restore` builds a new data folder; then you stop every static Pod, swap the folders, start them again and restart the kubelet. The member keeps its name and peer address, read from `etcd.yaml`.
- `--bump-revision 1000000000 --mark-compacted` moves the revision far ahead and ends every watch, so the controllers list again instead of trusting their caches. A new object's `resourceVersion` then has ten digits or more.
- A restore puts etcd back exactly as it was at the snapshot: what was deleted after it comes back, and what was made after it is gone.

## Files

| File | What it is | You change it? |
|---|---|---|
| `kapra.yaml` | Deployment `daftar-api` (2 replicas), ConfigMap `kapra-settings`, Secret `db-password` with a made-up value, all in `c17` | no |
| `prediction.json` | your guess: is `after-snapshot` still there after the restore? | yes, then commit before you restore |
| `etcdutl.mjs` | the fallback when the node's etcd image has no `etcdutl`: same arguments, runs etcdutl from `gcr.io/etcd-development/etcd:v3.7.0` on a copy in a temporary folder outside the repository, deleted at the end | no |
| `run.mjs` | checks your restore, then repeats the drill once with `drill-before` and `drill-after` and measures the downtime | no |
| `test.mjs` | checks your guess, the facts, and that no key or snapshot is tracked | no |

## What this part pulls

Nothing on the main path. Only if `etcdutl version` fails in the etcd Pod does `etcdutl.mjs` pull `gcr.io/etcd-development/etcd:v3.7.0`, once, and it says so first.

## Steps

Each command is one line. Put the address from step 13 in place of `<node-ip>` in step 14.

| Step | Command | What you should see |
|---|---|---|
| 1 | `P2=challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd` | |
| 2 | `node --test $P2/test.mjs` | fails: no guess in `prediction.json`, no `c17.p2` facts |
| 3 | write your guess, for example `{ "after_snapshot_exists_after_restore_guess": false }`, in `prediction.json` | |
| 4 | `git add $P2/prediction.json` | |
| 5 | `git commit -m "Challenge 17 part 2: my guess"` | |
| 6 | `kubectl --context kind-kc-c17 apply -f $P2/kapra.yaml` | a Deployment, a ConfigMap and a Secret |
| 7 | `kubectl rollout status deployment/daftar-api -n c17` | `successfully rolled out` |
| 8 | `kubectl --context kind-kc-c17 exec -n kube-system etcd-kc-c17-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /var/lib/etcd/kc-c17-snapshot.db` | `Snapshot saved at /var/lib/etcd/kc-c17-snapshot.db` |
| 9 | `kubectl exec -n kube-system etcd-kc-c17-control-plane -- etcdutl version` | the etcdutl version, or `executable file not found`: then use `node $P2/etcdutl.mjs` in place of `kubectl exec ... -- etcdutl` below |
| 10 | `kubectl exec -n kube-system etcd-kc-c17-control-plane -- etcdutl --write-out=table snapshot status /var/lib/etcd/kc-c17-snapshot.db` | a table with a hash, a revision, the number of keys and a size |
| 11 | `kubectl --context kind-kc-c17 delete deployment daftar-api -n c17`, then `kubectl --context kind-kc-c17 delete configmap kapra-settings -n c17`, then `kubectl --context kind-kc-c17 create configmap after-snapshot -n c17 --from-literal=made=after` | the mistake |
| 12 | `kubectl get deployment,configmap -n c17` | no Deployment; `after-snapshot` and `kube-root-ca.crt` |
| 13 | `docker exec kc-c17-control-plane grep -e "--name=" -e "--initial-cluster=" -e "--initial-advertise-peer-urls=" /etc/kubernetes/manifests/etcd.yaml` | the member name and `https://<node-ip>:2380` |
| 14 | `kubectl --context kind-kc-c17 exec -n kube-system etcd-kc-c17-control-plane -- etcdutl snapshot restore /var/lib/etcd/kc-c17-snapshot.db --data-dir /var/lib/etcd/restored --name kc-c17-control-plane --initial-cluster kc-c17-control-plane=https://<node-ip>:2380 --initial-advertise-peer-urls https://<node-ip>:2380 --bump-revision 1000000000 --mark-compacted` | a new data folder, `/var/lib/etcd/restored` |
| 15 | `docker exec kc-c17-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/*.yaml /etc/kubernetes/manifests-off/"` | the downtime starts: every `kubectl` fails from here |
| 16 | `docker exec kc-c17-control-plane crictl ps` | repeat until no `etcd`, `kube-apiserver`, `kube-scheduler` or `kube-controller-manager` container is listed (about 20 s) |
| 17 | `docker exec kc-c17-control-plane sh -c "mkdir -p /root/etcd-before-restore && mv /var/lib/etcd/member /var/lib/etcd/kc-c17-snapshot.db /root/etcd-before-restore/ && mv /var/lib/etcd/restored/member /var/lib/etcd/member && rmdir /var/lib/etcd/restored"` | the swap; the old data stays in `/root/etcd-before-restore` |
| 18 | `docker exec kc-c17-control-plane sh -c "mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"` | the static Pod files are back |
| 19 | `docker exec kc-c17-control-plane systemctl restart kubelet` | |
| 20 | `kubectl get nodes` | repeat until it answers |
| 21 | `kubectl get deployment,configmap -n c17` | the Deployment and `kapra-settings` are back, `after-snapshot` is gone |
| 22 | `kubectl rollout status deployment/daftar-api -n c17 --timeout=180s` | `successfully rolled out` |
| 23 | `kubectl --context kind-kc-c17 create configmap rv-check -n c17 --from-literal=a=1 -o jsonpath="{.metadata.resourceVersion}"` | ten digits or more: the revision bump |
| 24 | `node $P2/run.mjs` | your restore checked, the drill, `static Pod files are back in /etc/kubernetes/manifests`, the downtime |
| 25 | `node toolkit/facts.js c17.p2` | your facts |
| 26 | `node --test $P2/test.mjs` | passes |
| 27 | `git add $P2/results.md facts.json` | |
| 28 | `git commit -m "Challenge 17 part 2: back up and restore etcd"` | |

`run.mjs` stops with `commit your guess in prediction.json first` when the guess is missing or not committed. If it stops with `/var/lib/etcd/restored is left from an earlier restore`, run the `rm -rf` line it prints. If the script is stopped halfway, run `docker exec kc-c17-control-plane sh -c "mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"`, then `docker exec kc-c17-control-plane systemctl restart kubelet`.

## The facts

`c17.p2.etcdutl_in_etcd_image`, `c17.p2.snapshot_revision` and `c17.p2.snapshot_total_keys` (from the drill's snapshot), `c17.p2.your_restore_deleted_back`, `c17.p2.your_restore_after_snapshot_gone` and `c17.p2.your_restore_swap_done` (true), `c17.p2.drill_before_back` and `c17.p2.drill_after_gone` (true), `c17.p2.rv_after_restore_digits` (10 or more), `c17.p2.api_down_s` (your measured downtime, one decimal) and `c17.p2.app_ready_after_restore` (true). The snapshot itself is never a fact or a file in the repository.

## Docker Desktop, WSL2 and Codespaces

> All node commands use `docker exec` and work the same on Docker Desktop, Docker Engine in WSL2, Linux and a Codespace. The fallback `etcdutl.mjs` mounts a temporary folder from your machine into a container: on Docker Desktop that folder is under your user's temporary folder, which Docker Desktop shares by default. In PowerShell write `$P2 = "challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd"`.

## What to commit

`prediction.json` (before the restore), then `results.md` and `facts.json`. Never a `.db` file. Keep the cluster for part 3.
