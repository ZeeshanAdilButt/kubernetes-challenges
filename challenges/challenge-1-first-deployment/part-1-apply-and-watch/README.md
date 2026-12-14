# Challenge 1, part 1: apply and watch

`kubectl apply` printed `created`, so it works? Not yet. The API server stores what you asked for, and the failure comes later, from a node. This part shows it with a wrong image tag, then puts three copies of `daftar-api` on a three-node cluster and records where they landed.

## The idea

A Deployment keeps a number of identical Pods running from one Pod template. The starter `deployment.yaml` has two faults, each marked `# TODO`:

- `replicas: 1`, where you want three copies;
- `image: daftar-api:latest`. With `:latest` the pull policy becomes `Always`, so the kubelet tries a registry where `daftar-api` does not exist: `ErrImagePull`, then `ImagePullBackOff`. With the pinned tag `1.0.0` the policy is `IfNotPresent`, and the image you loaded with `kind load docker-image` is used. The policy is set once, when the object is created: a new tag in an existing Deployment keeps the stored `Always`, so step 6 deletes the Deployment first.

`kc-c1` has three nodes from `toolkit/kind/three-node.yaml`: `kc-c1-control-plane`, `kc-c1-worker` and `kc-c1-worker2`, each pinned to the same node image. Part 2 uses the same cluster, so keep it.

## Steps

Run every command from the root of your repository. The variable `P1` saves typing in this terminal only.

```bash
P1=challenges/challenge-1-first-deployment/part-1-apply-and-watch
node toolkit/cluster.mjs create kc-c1
kubectl get nodes
docker ps --filter name=kc-c1 --format '{{.Names}}'
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c1
node --test $P1/test.mjs
```

| Step | Command | What happens |
|---|---|---|
| 1 | `node --test $P1/test.mjs` | Fails on purpose: both `TODO` lines, and no facts yet. |
| 2 | `kubectl --context kind-kc-c1 apply -f $P1/deployment.yaml` | `deployment.apps/daftar-api created`. |
| 3 | `kubectl get pods` | The Pod shows `ErrImagePull`, then `ImagePullBackOff`. |
| 4 | `kubectl describe pods -l app=daftar-api \| tail -n 8` | The events say the kubelet failed to pull `daftar-api:latest`. |
| 5 | Fix both `TODO` lines: `replicas: 3` and `image: daftar-api:1.0.0` | |
| 6 | `kubectl --context kind-kc-c1 delete deployment daftar-api` | Removes the old object and its stored pull policy `Always`. |
| 6b | `kubectl --context kind-kc-c1 apply -f $P1/deployment.yaml` | `created`, with the pull policy `IfNotPresent`. If a new Pod still says `Pulling image`, check `kubectl get deployment daftar-api -o yaml \| grep imagePullPolicy`. |
| 7 | `kubectl get deployment daftar-api` | `READY 3/3` after a few seconds. |
| 8 | `kubectl get pods -o wide` | The `NODE` column: write down how many Pods each node got. |
| 9 | `node $P1/run.mjs` | Guard, rollout status, writes the `c1.p1` facts and prints Pod and node. |
| 10 | `node --test $P1/test.mjs` | Passes. |
| 11 | `git add $P1/deployment.yaml` and `git commit -m "Challenge 1: fixed Deployment"` | |

## Facts

| Name | What |
|---|---|
| `c1.p1.ready_replicas` | `status.readyReplicas` of the Deployment (3) |
| `c1.p1.nodes_used` | distinct nodes the Pods run on |
| `c1.p1.pods_on_control_plane` | Pods on `kc-c1-control-plane` |
| `c1.p1.image` | the image of the template (`daftar-api:1.0.0`) |

The test checks your file without a cluster (3 replicas, the image exactly `daftar-api:1.0.0`, no `:latest` and no untagged image), then the facts.

## What is different on Docker Desktop, WSL2 and Codespaces

This part needs more memory than a one-node part: three node containers use roughly three times your `c0.p2.node_mem_mb`. Check it, and the memory line of the setup check, before you start.

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | All three nodes share Docker Desktop's virtual machine: check its memory setting first. |
| Docker Engine in WSL2 | The same, inside WSL2. Run every command, `docker` included, in the WSL2 terminal. |
| Linux | Three nodes may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512` (Pods fail with `too many open files` otherwise). |
| Codespace | Same commands. A 2-core codespace may be slow with three nodes; the reference run records whether it fits. |

If `kind load docker-image` fails with `content digest ... not found`, Docker's containerd image store is on. Save your platform's image and load the archive (`linux/arm64` on ARM):

```bash
docker image save --platform linux/amd64 --output daftar-api.tar daftar-api:1.0.0
kind load image-archive daftar-api.tar --name kc-c1
```

## Cleanup

Keep `kc-c1` for part 2. At the end of part 2, `node toolkit/cluster.mjs delete kc-c1` deletes it and nothing else.
