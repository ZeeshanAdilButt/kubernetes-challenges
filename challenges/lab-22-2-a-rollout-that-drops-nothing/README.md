# Lab 22.2: a rollout that drops nothing

It is 11:00 on sale day. Release 2.0.0 of daftar-api shows last month's prices, every rollout this week has dropped requests at the front and at the back, and a teammate left a liveness probe on `/ready` that restarts Pods while they warm up. Every request a rollout drops is a customer who sees an error. Chapter 22.2 is the full text.

## The task

Get the good release back, then change the Deployment so that the next rollouts lose nothing. Nobody gives you the order of the steps: you decide which problem comes first, which field fixes it and how you will prove it. The Deployment runs 4 replicas, so the default rollout limits matter.

You are done when all of this is true:

- daftar-api runs the good release again after a bad one, brought back with `kubectl --context kind-kc-c22 rollout undo`, not by hand. On kind, the bad one is the stuck release at the end of the run: the kind starter has only 1.0.0, so there is no earlier release to undo before that.
- The container has a readiness probe on `/ready` and a liveness probe on `/health`, both on port 8080.
- A rollout of 4 Pods adds at most 1 Pod at a time and never has fewer than 4 ready.
- An old Pod waits 5 seconds in a preStop hook before SIGTERM, inside a grace period of 15 seconds.
- A stuck rollout is reported within 60 seconds, and every release carries a change cause.
- On kind, three rollouts under load fail 0 requests (the median of three trials), no Pod restarts, and a release that never gets ready is reported by the deadline and undone with 0 failed requests.

The ideas come from chapters 6.2 (probes), 6.3 (rollout limits and the progress deadline), 6.4 (graceful shutdown) and 6.5 (rollback), with the Service from chapter 4.2. Challenge 5 built the same pieces one part at a time.

## What it uses

- Cluster `kc-c22`, one node, context `kind-kc-c22`. Each lab of module 22 deletes and creates it again. Every script runs the context guard first and stops on any other context.
- Image `daftar-api:1.0.0`, built from `apps/daftar-api` and loaded into the cluster.
- cloud-provider-kind v0.12.0 in a second terminal, for the LoadBalancer Service the load goes through.
- `service.yaml` (given, do not change) and `deployment.yaml` (the starter with the teammate's probe; you edit it). Objects carry the label `kc.lab: "22.2"` and live in `default`.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c22
node toolkit/cluster.mjs create kc-c22
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c22
```

The delete prints `cluster.mjs: no cluster kc-c22, nothing to delete` if there is none yet; that is fine. Start cloud-provider-kind in a second terminal and leave it open: `sudo cloud-provider-kind` on macOS, Linux and WSL2, or `cloud-provider-kind` in an administrator terminal on Windows.

Run the test first, so you see every line that fails, then apply the starter and look at what it does:

```bash
node --test challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs
kubectl --context kind-kc-c22 apply -f challenges/lab-22-2-a-rollout-that-drops-nothing/
kubectl get pods
kubectl describe pod -l app=daftar-api
```

Fix `deployment.yaml` until the static checks pass, apply it again, and run the experiment:

```bash
kubectl --context kind-kc-c22 apply -f challenges/lab-22-2-a-rollout-that-drops-nothing/deployment.yaml
node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs
```

`run.mjs` deletes and applies the Deployment, rolls out three times under load (8 workers, about 80 requests a second, a new connection per request) and prints one summary line per trial. Then it releases a version that never gets ready (`VERSION=2.0.0`) and waits. When it prints that the release is stuck, do the rollback in the second terminal:

```bash
kubectl rollout status deployment/daftar-api
kubectl get deployment daftar-api
kubectl rollout history deployment/daftar-api
kubectl --context kind-kc-c22 rollout undo deployment/daftar-api
kubectl rollout status deployment/daftar-api
```

When the run ends, read your numbers, run the test again and commit:

```bash
node toolkit/facts.js l22.2
node --test challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs
git add challenges/lab-22-2-a-rollout-that-drops-nothing facts.json
git commit -m "Lab 22.2: a rollout that drops nothing"
git push
```

The live part of the test reads `facts.json`, so it passes only after a run whose counts meet the goal. To check only your file, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs`.

To see the count by hand, run the load tool against the address the script printed while you change the version in another terminal: `node toolkit/load.js http://<address>/ --rate 50 --seconds 90` and `kubectl --context kind-kc-c22 set env deployment/daftar-api VERSION=1.0.9`.

`run.mjs` writes `l22.2.total_requests`, `failed_requests`, `failed_requests_trials`, `refused_requests`, `reset_requests`, `timeout_requests`, `http5xx_requests`, `versions_seen_count`, `rollout_s`, `old_pod_stop_s`, `restarts_count`, `bad_total_requests`, `bad_failed_requests`, `deadline_exceeded_s`, `bad_ready_pods_max`, `undo_complete_s` and `revision_final`, and rewrites `results.md` with your run.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | The load balancer address is inside Docker Desktop's virtual machine. cloud-provider-kind maps a `localhost` port instead, and the scripts use it and print it. On Windows, run cloud-provider-kind in an administrator terminal. |
| Linux, or Docker Engine in WSL2 | The address answers directly. Run `sudo cloud-provider-kind`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | The same commands. Open a second terminal from the terminal panel. On a 2-core machine the rollouts take longer; the counts are what matter. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` from a script | Run `kubectl config use-context kind-kc-c22`, or create the cluster again. |
| The script waits for a load balancer address and never gets one | Start cloud-provider-kind in a second terminal, with `sudo` or as administrator, and leave it open. |
| `a Pod restarted 3 times: look at its liveness probe` | A liveness probe still asks `/ready`. Point it at `/health` and apply again. |
| The rollout never finishes and the new Pods stay `0/1` | Check the probe's path and port with `kubectl describe pod`. Port 80 is the Service port, not the container's. |
| A trial still fails a few requests, mostly `refused` or `reset` | The back of the rollout. Check the preStop hook and that the grace period is longer than the sleep plus the drain. |
| The script waits ten minutes for the bad release to be reported | `progressDeadlineSeconds` is not written, so the default of 600 applies. Set it and run again. |
| The bad release fails requests | The limits let a ready old Pod go before a new one was ready. Check that `maxUnavailable` is 0. |
| The history shows no `2.0.0 never ready` | The script writes that note. Run it again; it needs to reach the bad release step. |

## Cleanup

The next lab deletes `kc-c22`. To stop here: `node toolkit/cluster.mjs delete kc-c22`, and Ctrl+C in the cloud-provider-kind terminal. The image `daftar-api:1.0.0` stays on the laptop; remove it with `docker rmi daftar-api:1.0.0` when you are done with the course.
