# Lab 25.4: timed CKA style tasks

The other half of a hands-on round is the cluster itself: who may do what, which node runs what, where the data lives and how to undo a bad release. This lab gives you six such tasks and 40 minutes on a three-node cluster, and records your time. The tasks are built from the CKA curriculum lines; they do not reproduce any real exam question. Chapter 25.4 is the full text.

## The task

Pixel Bakery's cluster has three nodes and a new team, `team-a`. You have **40 minutes** for six tasks, in almost any order. One order rule is below. Most have an imperative command; storage has none, so you write that file. Each task combines chapters you have done, named in brackets.

1. **Narrow access** (chapters 9.2, 9.5). ServiceAccount `deployer`, Role `deployer` with `get`, `list`, `create`, `update` and `patch` on `deployments`, and RoleBinding `deployer`, all in `team-a`.
2. **Maintenance** (chapter 12.2). Move every workload Pod off the first worker node and keep new Pods away from it. A DaemonSet `log-agent` runs on every node.
3. **A reserved node** (chapters 7.3, 15.4). Taint the second worker node `dedicated=reports:NoSchedule`, label it `disk=fast`, and make the `reports` Deployment in `team-a` run there and only there.
4. **Storage** (chapter 8.2). PersistentVolume `reports-pv` (1Gi, ReadWriteOnce, Retain, class `manual`, host path `/mnt/reports`) and claim `reports-data` in `team-a` (500Mi, ReadWriteOnce, class `manual`), bound to each other.
5. **Undo a bad release** (chapter 6.5). The `api` Deployment in `team-a` was moved to `nginx:1.99`, a tag nobody built. Roll it back, then run 3 replicas.
6. **A door from outside** (chapter 4.3). NodePort Service `api` in `team-a`: port 80, target port 80, node port 30080.

The node names differ between the two ways to run the lab:

| Role in the task | Desktop app | Your kind cluster |
|---|---|---|
| First worker, drained in task 2 | `node-000001` | `kc-c25-worker` |
| Second worker, reserved in task 3 | `node-000002` | `kc-c25-worker2` |
| The other node | `node-000000`, takes Pods | `kc-c25-control-plane`, keeps its NoSchedule taint |

**Done when** every check is green:

- `kubectl auth can-i` as `system:serviceaccount:team-a:deployer` says yes to create and update deployments in `team-a`, and no to delete them, to create them in `default` and to read secrets.
- The first worker shows `SchedulingDisabled`, runs no `shop` Pod and still runs its `log-agent` Pod; `shop` shows `6/6`.
- The `reports` Pod runs on the second worker, which carries the taint and the label.
- `reports-data` is Bound to `reports-pv`.
- `api` runs `nginx:1.27` with `3/3` and a revision of 3 or more.
- Service `api` is a NodePort on 80 to 80 with node port 30080 and 3 endpoints.

Read the six tasks and decide the order before you start. Do task 3 after tasks 2 and 5. The control plane keeps its taint, the first worker is cordoned after task 2, and the taint of task 3 closes the second worker to every Pod without a toleration. After that, no node can take a new `shop` or `api` Pod, and they wait in Pending. Task 4 has no generator, so plan its minutes; the docs page on persistent volumes links to a `hostPath` example. A `hostPath` volume is for single node testing only, which is fine for practice and wrong for production.

## What it uses

- Cluster `kc-c25` with **three nodes** (`--nodes 3`): a drain and a reserved node need more than one worker. It needs more memory than a one-node lab, so close other clusters first, and delete it at the end. Every script runs the context guard first (`kind-kc-c25` only).
- Images `nginx:1.27` and `busybox:1.36`, pulled into all three nodes by `start.mjs` before the clock starts. `nginx:1.99` does not exist, which is the point of task 5.
- `setup.yaml` and `api.yaml`: the starting state (`shop` and `log-agent` in `default`, `team-a` with `reports` and `api`), applied by `start.mjs`, which puts all six `shop` Pods on `kc-c25-worker` and moves `api` to the bad tag.
- You write `answers/storage.yaml` and fill in `notes.md`.

## Commands

```bash
node toolkit/cluster.mjs delete kc-c25
node toolkit/cluster.mjs create kc-c25 --nodes 3
kubectl config use-context kind-kc-c25
node challenges/lab-25-4-cka-tasks/start.mjs
```

Do the six tasks with `kubectl`, and write the storage file as `challenges/lab-25-4-cka-tasks/answers/storage.yaml`. Run the test whenever you like:

```bash
node --test challenges/lab-25-4-cka-tasks/test.mjs
```

When all six pass, record your time and clean up:

```bash
node challenges/lab-25-4-cka-tasks/finish.mjs
node toolkit/facts.js l25.4
git add challenges/lab-25-4-cka-tasks/answers challenges/lab-25-4-cka-tasks/notes.md facts.json
git commit -m "Lab 25.4: CKA style tasks"
node toolkit/cluster.mjs delete kc-c25
```

`finish.mjs` runs the test and writes `l25.4.minutes` (whole minutes since `start.mjs`, rounded up), `l25.4.tasks_passed` and `l25.4.limit_minutes`. A time over 40 is recorded, never failed. `node challenges/lab-25-4-cka-tasks/run.mjs` shows the clock and the tasks passed so far. In `notes.md`, write for each task the minutes it took and the one command that proved it done. To check only your file, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-25-4-cka-tasks/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Three nodes share the memory you gave Docker Desktop; give it at least 6 GB. The test calls port 30080 inside a node with `docker exec`, so nothing is published. |
| Linux, or Docker Engine in WSL2 | For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace may not fit three nodes; if the workers stay NotReady, use a laptop. |

## If it does not work

| What you see | Likely cause | What to do |
|---|---|---|
| `drain` stops with an error about DaemonSet-managed Pods | The `log-agent` Pod cannot be evicted, it belongs to its node | Add `--ignore-daemonsets` |
| `can-i create deployments -n default` says yes | A ClusterRoleBinding was used, so the grant is cluster wide | Delete it; use a Role and a RoleBinding in `team-a` |
| The `reports` Pod is Pending after your change | The node selector is there but the toleration is not | Add a toleration for `dedicated=reports:NoSchedule` |
| A `shop` or `api` Pod stays Pending after task 3 | The taint closed the second worker, and the first worker is cordoned | Do task 3 last, or remove the taint and do it again after tasks 2 and 5 |
| The `reports` Pod runs on another node | The toleration is there but nothing sends it to `disk=fast` | Add the node selector |
| The claim stays Pending | Its class, size or access mode does not match the volume | Compare the three fields; a claim cannot shrink, so delete and create it again |
| `api` is back on `nginx:1.99` | `rollout undo` ran twice, the second undo went back to the bad release | Read `rollout history` and undo with `--to-revision` |
| The NodePort is not 30080 | `kubectl expose --type=NodePort` picked a port | Use `kubectl --context kind-kc-c25 create service nodeport` with `--node-port=30080` |

## Cleanup

`node toolkit/cluster.mjs delete kc-c25` deletes the three nodes, and with them the `/mnt/reports` folder of the volume.
