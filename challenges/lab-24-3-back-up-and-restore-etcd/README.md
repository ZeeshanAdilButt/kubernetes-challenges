# Lab 24.3: back up and restore etcd

Everything a cluster knows lives in etcd. When a script deletes the wrong namespace on a Friday, the files in Git can rebuild the objects, but not with their UIDs, their history or the state no file ever held. A real restore brings the cluster back as it was. This lab makes you do one by hand, on a cluster you own. Chapter 24.3 is the full text.

**Safety.** The lab changes the control plane on purpose, exactly as challenge 17 did, so run it only on `kc-c24`. Every script runs the context guard first, and every `docker exec` names `kc-c24-control-plane` only. A snapshot holds every Secret of every team in plain form: keep it on the node and in `~/kc-c24-backup/` (mode 600), never in this repository. `.gitignore` lists `*.db` and `*.sha256`, and the test fails if a snapshot is tracked.

## The task

A cleanup script that a teammate runs on Fridays has a bug: it deletes the namespace `kapra`. Inside it are the Deployment `daftar-api`, the ConfigMap `kapra-settings`, the Secret `db-password` and a SaleDay `eid-sale`, an object of a custom kind from chapter 16.2. Before the script runs, take a snapshot of etcd and keep a safe copy. After it runs, restore.

A rebuild from YAML files is not the task. A rebuilt object gets a new UID, a new history and none of the state that the files never held. Done when:

- The namespace `kapra` is back with the UID it had before, and so are `kapra-settings`, `db-password` and `eid-sale`. `daftar-api` has 2 ready Pods.
- The ConfigMap `note-after-backup`, which the script writes after the delete, is gone.
- The old etcd data folder sits in `/root/etcd-before-restore` on the node, because you swapped the folders yourself.
- A new object's `resourceVersion` has 10 digits or more, because you bumped the revision.
- A copy of the snapshot is in `~/kc-c24-backup/` with mode 600 and a checksum file that matches, and no snapshot is tracked by Git.
- Your `findings.md` answers its five questions.

Reread if you need to: what kubeadm built (17.2), the snapshot, the restore order and the revision bump (17.3), challenge 17 part 2, where all its commands are written out (17.6), and custom resources (16.2). Treat the snapshot as you would the most secret value in the cluster (chapter 18.4).

## What it uses

- Cluster `kc-c24`, **one node** (`kc-c24-control-plane`), context `kind-kc-c24`; every lab of module 24 deletes and creates it again.
- Image `daftar-api:1.0.0`, built and loaded. If the node's etcd image has no `etcdutl`, `etcdutl.mjs` runs it from `gcr.io/etcd-development/etcd:v3.7.0` (pulled once) on copies of the files, outside the repository.
- `crd.yaml` and `kapra.yaml` (given; the password in `kapra.yaml` is not a real one). `setup.mjs` applies them and records each UID in `.lab-state.json`; `friday-cleanup.mjs` is the bad script; `run.mjs` checks your restore. You fill in `findings.md`.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c24
node toolkit/cluster.mjs create kc-c24
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c24
L=challenges/lab-24-3-back-up-and-restore-etcd
node $L/setup.mjs
node --test $L/test.mjs
```

The tools you will need, in the order you meet them; chapter 17.6 writes out every other line:

```bash
docker exec kc-c24-control-plane grep -e "--listen-client-urls=" -e "--data-dir=" -e "--name=" -e "--initial-cluster=" -e "--initial-advertise-peer-urls=" /etc/kubernetes/manifests/etcd.yaml
kubectl exec -n kube-system etcd-kc-c24-control-plane -- etcdutl version
kubectl get namespace kapra -o jsonpath="{.metadata.uid}"
kubectl get saledays -n kapra
node $L/friday-cleanup.mjs
```

Take the snapshot and the off-node copy before you run the cleanup, and check the copy's checksum before you restore from it. If `etcdutl version` fails in the etcd Pod, use `node $L/etcdutl.mjs` with the same arguments. Write your snapshot's revision into `findings.md` when you check it. When the API answers again, check the UIDs yourself, then let the script check everything:

```bash
node $L/run.mjs
node toolkit/facts.js l24.3
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 24.3: back up and restore etcd"
git push
node toolkit/cluster.mjs delete kc-c24
```

Run `run.mjs` before you delete the cluster, because it reads the cluster. It writes `l24.3.etcdutl_in_etcd_image`, `cleanup_ran`, `namespace_uid_match`, `objects_uid_match`, `app_ready`, `after_snapshot_gone`, `swap_by_hand`, `rv_after_restore_digits`, `offsite_copy_ok`, `offsite_mode`, `snapshot_in_git` and `minutes`. It never reads a Secret's value and never copies the snapshot. Your `~/kc-c24-backup/` folder is outside the repository on purpose: delete it when you have passed. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | `docker cp` copies the snapshot to your laptop. On macOS use `shasum -a 256` if `sha256sum` is missing; it writes the same format. On Windows the file mode is not kept, and the script records it as unknown. |
| Linux, or Docker Engine in WSL2 | The same commands. In WSL2, keep `~/kc-c24-backup/` inside WSL2. |
| GitHub Codespace | The same commands. The copy stays in the Codespace's home folder, outside the repository. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` from a script | Run `kubectl config use-context kind-kc-c24`, then the script again. |
| `etcdutl version` says `executable file not found` | Use `node $L/etcdutl.mjs` with the same arguments. It runs etcdutl from the etcd project's image. |
| `etcdutl snapshot restore` says the data directory exists | Run `docker exec kc-c24-control-plane rm -rf /var/lib/etcd/restored`, then restore again. |
| `kubectl` fails for minutes after the restore | On the node, `ls /etc/kubernetes/manifests` must show four files and `ls /var/lib/etcd` only `member`. |
| `kapra was made again, not restored: its UID is new` | You rebuilt it from files. Run the cleanup again, then restore from your snapshot. |
| The checksum does not match your copy | Copy the snapshot from the node again before the restore. Never restore from a file that fails its check. |
| `a snapshot is tracked by Git` | Run `git rm --cached` on the file. It holds every Secret, so keep it outside the repository. |

## Cleanup

`node toolkit/cluster.mjs delete kc-c24` deletes the node, the snapshot on it and `/root/etcd-before-restore`. Delete `~/kc-c24-backup/` yourself when you have passed.
