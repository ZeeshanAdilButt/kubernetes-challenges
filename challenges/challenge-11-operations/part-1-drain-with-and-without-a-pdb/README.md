# Challenge 11 part 1: drain with and without a budget

Bilal's Saturday in chapter 12.1 took the shop down with one `kubectl drain`. Every node in a real cluster is drained a few times a year for a patch, so a drain that drops requests is a small outage you schedule yourself. Here you drain a worker under load twice and count what each drain costs: once with the app as it was before module 6, and once with readiness, a preStop sleep and a PodDisruptionBudget. The goal of the second drain is 0 failed requests.

## The idea

`kubectl drain` cordons the node (no new Pods go there), then asks the API server to evict each Pod through the Eviction API. With no budget, every eviction is allowed at once, and a Pod stops while its replacement is still asleep. A PodDisruptionBudget makes the API server refuse an eviction (HTTP 429) while too few Pods are Ready, so the drain waits and retries every 5 seconds. A readiness probe tells the budget and the Service which Pods are really ready, and a preStop sleep gives the endpoints time to drop a Pod before it stops. After the drain you patch the node (on kind, `docker restart` of its container) and uncordon it.

The starter `deployment.yaml` starts with `sleep 3 && exec node server.mjs`, so for 3 seconds nothing listens, and `WARMUP_MS` makes `/ready` answer 503 for 2 more. Its spread rule is soft (`ScheduleAnyway`), because the default `nodeTaintsPolicy` counts a cordoned node in the spread and a hard rule could leave a replacement Pending.

## What you need

- The cluster `kc-c11`, three nodes on Kubernetes 1.36.4, from the setup of chapter 12.5. Three nodes need more memory than a one-node cluster: look at your `c0.p2.node_mem_mb` and multiply it by three. Delete the cluster at the end of the challenge (part 2 does that).
- cloud-provider-kind v0.12.0 running in a second terminal for the whole challenge: `sudo cloud-provider-kind`, or `cloud-provider-kind` in an administrator terminal on Windows.
- Three terminals: the setup terminal, terminal A for `run.mjs`, terminal B for your commands.

Setup, from the repository root:

```bash
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c11 --image kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed
kubectl config current-context
kubectl get nodes
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c11
```

The create pulls the kind node image for 1.36.4 once (its size is measured in the reference run).

## Files

| File | What it is |
|---|---|
| `service.yaml` | the LoadBalancer Service `daftar-api`, port 80 to 8080 (do not change it) |
| `deployment.yaml` | the starter: 3 replicas, no probe, no preStop hook, no grace period; you fix it after the first drain |
| `pdb.yaml` | does not exist yet: you write it after the first drain |
| `prediction.json` | your guess of the failed requests of the first drain, committed before anything runs |
| `run.mjs` | `naive` or `safe`: the load, the target node, the watch, the facts |
| `test.mjs` | checks your files and your facts |

## Steps

| Step | Where | Command | What you should see |
|---|---|---|---|
| 1 | A | `P1=challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb` | (PowerShell: `$P1 = "challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb"`) |
| 2 | A | `node --test $P1/test.mjs` | fails: no guess, no budget, no facts |
| 3 | A | edit `prediction.json`, for example `{ "failed_requests_guess": 30 }` | |
| 4 | A | `git add $P1/prediction.json` and `git commit -m "Challenge 11 part 1: my guess"` | the guess is committed before any drain |
| 5 | A | `kubectl --context kind-kc-c11 apply -f $P1/service.yaml -f $P1/deployment.yaml` | the Service and the Deployment are created |
| 6 | A | `kubectl rollout status deployment/daftar-api` | `successfully rolled out` |
| 7 | A | `kubectl get pods -l app=daftar-api -o wide` | three Pods on the two workers, none on the control plane |
| 8 | A | `node $P1/run.mjs naive` | the load address, then `drain this node now, in terminal B: kubectl drain <node> --ignore-daemonsets --context kind-kc-c11` |
| 9 | B | `kubectl --context kind-kc-c11 drain kc-c11-worker --ignore-daemonsets` (the node run.mjs names) | `cordoned`, the DaemonSet warning, `evicting pod` lines, `drained` |
| 10 | B | `kubectl get nodes` | the node is `Ready,SchedulingDisabled` |
| 11 | B | `kubectl get pods -l app=daftar-api -o wide` | every Pod on the other worker |
| 12 | B | `docker restart kc-c11-worker` | the patch: the node container restarts |
| 13 | B | `kubectl get nodes -w` | Ctrl+C when the node is Ready again; note whether it still says `SchedulingDisabled` |
| 14 | B | `kubectl --context kind-kc-c11 uncordon kc-c11-worker` | terminal A finishes |
| 15 | A | `node toolkit/facts.js c11.p1` | `naive_failed_requests`, `naive_ready_pods_min`, `naive_drain_s` next to your guess |
| 16 | A | edit `deployment.yaml`, write `pdb.yaml` | see "What you change" below |
| 17 | A | `kubectl --context kind-kc-c11 apply -f $P1/deployment.yaml -f $P1/pdb.yaml` | |
| 18 | A | `kubectl rollout status deployment/daftar-api` | |
| 19 | A | `kubectl get pdb daftar-api` | `MAX UNAVAILABLE` 1, `ALLOWED DISRUPTIONS` 1 |
| 20 | A | `kubectl get pods -l app=daftar-api -o wide` | the Pods spread over both workers again |
| 21 | A | `node $P1/run.mjs safe` | the node to drain |
| 22 | B | `kubectl --context kind-kc-c11 drain kc-c11-worker --ignore-daemonsets` (the node run.mjs names) | `evicting pod` lines, with `error when evicting pods ... (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.` before each retry, then `drained` |
| 23 | B | `docker restart kc-c11-worker` | |
| 24 | B | `kubectl get nodes -w` | Ctrl+C when Ready |
| 25 | B | `kubectl --context kind-kc-c11 uncordon kc-c11-worker` | terminal A finishes |
| 26 | A | `node toolkit/facts.js c11.p1` | `safe_failed_requests` 0, `safe_ready_pods_min` 2 or more, `safe_pdb_allowed_min` 0 |
| 27 | A | `node --test $P1/test.mjs` | passes |
| 28 | A | `git add $P1/deployment.yaml $P1/pdb.yaml $P1/results.md facts.json` and `git commit -m "Challenge 11 part 1: a drain that drops nothing"` | |

## What you change after the first drain

- In `deployment.yaml`, on the container: a `readinessProbe` with `httpGet` on `/ready`, port 8080, `periodSeconds: 2`, and `lifecycle.preStop.sleep.seconds: 5`. On the Pod spec: `terminationGracePeriodSeconds: 15`.
- A new file `pdb.yaml`: `apiVersion: policy/v1`, `kind: PodDisruptionBudget`, name `daftar-api`, label `kc.challenge: "11"`, `maxUnavailable: 1` (or `minAvailable: 2`), `unhealthyPodEvictionPolicy: AlwaysAllow` and the selector `app: daftar-api`.

If you fixed the file before the first drain, `run.mjs naive` refuses. Run `kubectl --context kind-kc-c11 delete pdb daftar-api`, then `git show HEAD:$P1/deployment.yaml | kubectl --context kind-kc-c11 apply -f -`, which applies the committed starter and leaves your edited file alone.

## What run.mjs measures

The load tool of challenge 5: 8 workers, a new connection per request, `/` and `/slow?ms=200` in turn, a target of 80 requests a second. A request fails when it is refused, reset, slower than 3 seconds or answered with 500 or more. While you drain, the script reads the node, the Pods and (safe only) the budget twice a second. Facts, with `<t>` = `naive` or `safe`:

- `c11.p1.<t>_total_requests`, `_failed_requests`, `_refused_requests`, `_reset_requests`, `_timeout_requests`, `_http5xx_requests`
- `c11.p1.<t>_drained_node`, `_pods_on_drained_node`, `_drain_s` (cordon to empty node), `_ready_pods_min`
- `c11.p1.<t>_node_restarted`, `_uncordoned`, `_node_back_s`
- `c11.p1.safe_pdb_allowed_min`, and `c11.p1.prediction_failed_requests` (copied on the first run)

Each trial also writes its summary to `results.md`.

## What is different on Docker Desktop, WSL2 and Codespaces

- **Docker Desktop (macOS, Windows):** cloud-provider-kind maps a `localhost` port for the LoadBalancer Service; `run.mjs` finds it. The three nodes share the memory you gave Docker Desktop.
- **Docker Engine in WSL2:** run everything inside WSL2, `docker restart` and `sudo cloud-provider-kind` included.
- **Linux:** for two three-node clusters in part 2, run `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`.
- **Codespaces:** the same commands; cloud-provider-kind under `sudo` in a second terminal. A 2-core machine is slow with three nodes.
- **Everywhere:** your counts depend on how fast your machine starts containers. Compare your two drains with each other.

## Safety

`run.mjs` calls the context guard first and runs only against `kind-kc-c11`. Drain and restart only the worker it names, never `kc-c11-control-plane`. Cleanup deletes only `kc-c11` and `kc-c11b`; never `docker system prune`.
