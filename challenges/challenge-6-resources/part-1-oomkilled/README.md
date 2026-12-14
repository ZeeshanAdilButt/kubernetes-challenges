# Challenge 6 part 1: go past the memory limit

Bilal's limit from chapter 7.1 looked safe until the monthly export ran and the api vanished mid-request. Here you make that happen on purpose on your own cluster, read why the container was ended (`OOMKilled`, exit code 137), and size the memory so the same export runs with no restart. After this part you can read a memory kill from `kubectl describe` instead of guessing at it.

## The idea

A **request** is what the scheduler sets aside for a container; a **limit** is the most it may use. Past the memory limit, the kernel ends the container and the kubelet restarts it. When a file sets a memory limit and no memory request, the API server copies the limit into the request, so the Pod reserves only what it may use at most.

The made-up job: a monthly export that holds 160 MB in memory while it runs. The route `GET /alloc?mb=160` of `daftar-api` does exactly that. The Node.js process needs memory of its own on top.

## Files

| File | What it is |
|---|---|
| `deployment.yaml` | you edit it: Deployment `daftar-api`, 1 replica. Starter: CPU request 100m, CPU limit 500m, memory limit 128Mi, no memory request |
| `control.yaml` | do not edit: the same settings as a Deployment `daftar-api-control`, the control `run.mjs` measures |
| `alloc.mjs` | `node alloc.mjs <mb>`: checks the context, port-forwards to the `daftar-api` Pod, sends `GET /alloc?mb=<mb>` |
| `run.mjs` | measures the control and yours, writes the `c6.p1` facts; `--record` also writes `results.md` |
| `test.mjs` | checks your file (no cluster needed) and your facts |

## Before you start

Make the cluster and load the image (from the repository root):

```bash
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c6
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c6
```

The context line must print `kind-kc-c6`. Nothing new is downloaded in this part: the kind node image and the Node base image are on your machine from earlier challenges.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-6-resources/part-1-oomkilled/test.mjs` | fails: `memory limit is 128Mi; the export needs 160 MB plus the process itself` and `no memory request` |
| 2 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml` | `deployment.apps/daftar-api created` |
| 3 | `kubectl rollout status deployment/daftar-api` | `successfully rolled out` |
| 4 | `node challenges/challenge-6-resources/part-1-oomkilled/alloc.mjs 160` | `context kind-kc-c6: ok`, `GET /alloc?mb=160 on daftar-api-...`, `connection cut before an answer` |
| 5 | `kubectl get pods -l app=daftar-api` | RESTARTS went up by one |
| 6 | `kubectl describe pod -l app=daftar-api` | Last State `Terminated`, Reason `OOMKilled`, Exit Code `137`; Requests memory `128Mi`, copied from the limit |
| 7 | `kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.containerStatuses[0].lastState.terminated.reason}'` | `OOMKilled` |
| 8 | `kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.containerStatuses[0].lastState.terminated.exitCode}'` | `137` |
| 9 | `kubectl get pod -l app=daftar-api -o jsonpath='{.items[0].status.qosClass}'` | `Burstable` (the CPU limit is not equal to its request) |
| 10 | edit `deployment.yaml` | size the memory so the export fits with room for the process itself, and decide how the request relates to the limit (chapter 7.2); keep the CPU request. Stuck? Open the hint in chapter 7.7 part 1 |
| 11 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml` | `deployment.apps/daftar-api configured` |
| 12 | `kubectl rollout status deployment/daftar-api` | `successfully rolled out` |
| 13 | `node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record` | the control's reason and exit code, then yours with 0 restarts |
| 14 | `node toolkit/facts.js c6.p1` | your nine `c6.p1` facts |
| 15 | `node --test challenges/challenge-6-resources/part-1-oomkilled/test.mjs` | passes |

How you know it is right: step 13 shows your Pod with 0 restarts after the same export, and step 9, run again, still reports `Burstable`. The memory request equals the limit, but the CPU request (100m) does not equal the CPU limit (500m). A Pod is `Guaranteed` only when every container has a request equal to its limit for both CPU and memory (Kubernetes Pod QoS page). The test checks only the memory request and limit. You choose the numbers and the shape; the test in step 15 says if they do not fit.

## What run.mjs records

`c6.p1.alloc_mb` (160), `c6.p1.control_reason`, `c6.p1.control_exit_code`, `c6.p1.control_restart_count`, `c6.p1.control_qos_class`, `c6.p1.yours_mem_limit_mb`, `c6.p1.yours_mem_request_mb` (both in MiB, read from your running Pod), `c6.p1.yours_restart_count` (restarts in the 30 s after the export; goal 0) and `c6.p1.yours_qos_class`. It deletes `daftar-api-control` at the end and leaves your `daftar-api` running.

## Docker Desktop, WSL2 and Codespaces

> The OOM kill happens in the kernel of the machine that runs Docker: the Docker Desktop virtual machine on macOS and Windows, the WSL2 virtual machine with Docker Engine, or the codespace. The record in the cluster reads the same on all three. `alloc.mjs` uses a port-forward through the API server, so it needs no published port on any path. With Docker Engine inside WSL2, run every command in the WSL2 terminal.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c6`, or make the cluster again |
| `ErrImageNeverPull` or `ErrImagePull` | `kind load docker-image daftar-api:1.0.0 --name kc-c6` |
| The connection is not cut and RESTARTS stays 0 | check with `kubectl get deploy daftar-api -o yaml` that the starter runs, and give `alloc.mjs` 160 |

Commit your `deployment.yaml`, `results.md` and `facts.json`.
