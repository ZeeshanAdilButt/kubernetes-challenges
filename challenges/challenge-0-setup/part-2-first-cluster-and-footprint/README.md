# Challenge 0, part 2: your first cluster and its footprint

A kind node is a container, so it uses memory like any container, and no kind page gives a figure for a running cluster. You also need proof that no script of this course can reach a cluster from your job or school. This part creates `kc-c0`, shows the guard refusing the wrong context, and measures what one idle node costs your machine.

## The idea

`node toolkit/cluster.mjs create kc-c0` makes a one-node cluster from `toolkit/kind/one-node.yaml` (node image pinned by digest), switches your context to `kind-kc-c0` and applies the LimitRange `kc-defaults` in `default`. `run.mjs` starts with the context guard: it reads `kubectl config current-context` and stops unless it is exactly `kind-kc-c0`, before it sends any request. When the guard passes, it waits for the system Pods, settles for 30 s and samples `docker stats` three times, 10 s apart. The test reads your guess and the facts, and checks that you deleted the cluster.

Write your guess first. `prediction.json` holds `{ "node_mem_mb_guess": null }`: put a number of MB in place of `null` and commit it before you measure. `run.mjs` stops if the guess is not committed.

## Steps

Run every command from the root of your repository. Commit your guess and create the cluster:

```bash
git add challenges/challenge-0-setup/part-2-first-cluster-and-footprint/prediction.json
git commit -m "Challenge 0: my memory guess"
node toolkit/cluster.mjs create kc-c0
kubectl config current-context
kubectl get nodes
docker ps --filter name=kc-c0
kubectl get pods -n kube-system
```

Meet the guard. `kc-guard-test` has no cluster and no user, so it points at nothing: even a broken guard could send nothing anywhere.

First check that the name is free. If `kc-guard-test` is already listed, stop and tell your mentor: it is not yours to change.

```bash
kubectl config get-contexts -o name
kubectl config set-context kc-guard-test
kubectl config use-context kc-guard-test
node challenges/challenge-0-setup/part-2-first-cluster-and-footprint/run.mjs
kubectl config use-context kind-kc-c0
kubectl config get-contexts kc-guard-test
kubectl config delete-context kc-guard-test
```

Before the delete, the `get-contexts` line must show no cluster and no user: that proves it is the one you made.

The script prints the four guard lines and `recorded c0.p2.guard_refused = true`, and exits 1. Then measure:

| Step | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-0-setup/part-2-first-cluster-and-footprint/test.mjs` | Fails: no facts yet, and `kc-c0` still exists. |
| 2 | `node challenges/challenge-0-setup/part-2-first-cluster-and-footprint/run.mjs` | Guard ok, waits for the system Pods, settles 30 s, samples memory three times, 10 s apart. About 2 minutes. |
| 3 | `docker stats --no-stream kc-c0-control-plane` | The same number by hand, once. |
| 4 | `node toolkit/cluster.mjs delete kc-c0` | Deletes the cluster and its context, nothing else. |
| 5 | `kind get clusters` | `kc-c0` is no longer listed. |
| 6 | `node --test challenges/challenge-0-setup/part-2-first-cluster-and-footprint/test.mjs` | Passes. |

Then save your proof:

```bash
node --test challenges/challenge-0-setup/part-1-check-your-tools/test.mjs
node --test challenges/challenge-0-setup/part-2-first-cluster-and-footprint/test.mjs
git add facts.json
git commit -m "Challenge 0: setup check and node footprint"
git push
```

## Facts

| Name | What |
|---|---|
| `c0.p2.guard_refused` | `true` once the guard refused `kc-guard-test` |
| `c0.p2.guard_refused_context` | the context it refused |
| `c0.p2.node_mem_mb` | the median of the three samples, in MiB |
| `c0.p2.node_mem_samples_mb` | the three samples |
| `c0.p2.node_count` | Nodes in the cluster (1) |
| `c0.p2.k8s_server_version` | the server version, starting with `v1.37` |

The test checks five things: your guess is a number, the guard refused once, the memory is above zero, the server runs 1.37, and `kind get clusters` does not list `kc-c0`.

## What is different on Docker Desktop, WSL2 and Codespaces

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | The node runs inside Docker Desktop's virtual machine. `docker stats` reports its memory inside that machine; if the cluster struggles, the Docker Desktop memory setting is the number to look at. The node's address is not reachable from your laptop, and nothing here needs it. |
| Docker Engine in WSL2 | The same, inside WSL2's virtual machine. Run every command in the WSL2 terminal. |
| Codespace | Docker runs inside the codespace; the commands, the guard and the measurement are the same. Stop the codespace when you finish, because a running one uses your free quota. |

The first `cluster.mjs create` pulls the kind node image, so it is the slow one. It is large, close to one gigabyte on disk.

## Cleanup

`node toolkit/cluster.mjs delete kc-c0` removes this cluster and its context and nothing else. Never run `docker system prune`.
