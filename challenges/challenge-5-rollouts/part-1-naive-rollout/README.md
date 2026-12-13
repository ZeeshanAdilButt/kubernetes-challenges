# Challenge 5 part 1: the naive rollout under load

A deploy that says "successfully rolled out" can still drop requests for a minute, and your customers are the ones who count them. In this part you count them yourself: steady load goes through a LoadBalancer Service while three Pods of daftar-api roll out with no probe and no hook. This is the control: the number you get here is the one parts 2 to 4 have to beat.

## The idea

With no readiness probe, a new Pod counts as ready as soon as its container runs. This Deployment starts with `sh -c "sleep 3 && exec node server.mjs"`, so for 3 seconds nothing listens, and `WARMUP_MS=2000` keeps `/ready` at 503 for 2 seconds more. The rollout sends visitors to the new Pod in those seconds and moves on to the next Pod at once. `exec` keeps node as process 1, so SIGTERM still reaches it.

`run.mjs` runs three trials. Each trial starts the load (8 workers, one request every 100 ms each, a new connection per request, half `GET /` and half `GET /slow?ms=200`), waits 3 s, runs `kubectl set env deployment/daftar-api VERSION=1.0.N` so the Pod template changes, times `kubectl rollout status`, sends 3 s more load and stops. A request fails when it is refused, reset, takes more than 3 s or gets a 5xx answer. The facts keep the median of the three trials.

You do not change the manifests here. You write a guess first, and commit it, so your repository shows what you expected before you saw it.

## Before you start

- The cluster `kc-c5` (one node) and cloud-provider-kind v0.12.0 running in a second terminal. Nothing new is pulled: the kind node image is already on your machine and daftar-api is built from this repository.
- Every script calls the context guard first and stops unless the context is `kind-kc-c5`.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node toolkit/cluster.mjs create kc-c5` | one `is Ready` line and `done in <n> s` |
| 2 | `kubectl config current-context` | `kind-kc-c5` |
| 3 | `docker build -t daftar-api:1.0.0 apps/daftar-api` | the image is built |
| 4 | `kind load docker-image daftar-api:1.0.0 --name kc-c5` | the image is loaded into the node |
| 5 | second terminal: `sudo cloud-provider-kind` (Windows: `cloud-provider-kind` in an administrator terminal) | it keeps running; leave it open |
| 6 | `node --test challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs` | fails: no guess and no run yet |
| 7 | edit `prediction.json`: replace `null` with your guess, for example `{ "failed_requests_guess": 40 }` | |
| 8 | `git add challenges/challenge-5-rollouts/part-1-naive-rollout/prediction.json` | |
| 9 | `git commit -m "Challenge 5 part 1: my guess"` | `run.mjs` checks that the guess is committed |
| 10 | `node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs` | `load: http://<address>:<port>   target 80 requests a second`, then three `trial N:` lines, about 3 minutes |
| 11 | optional, while it runs: `kubectl get pods -w` (Ctrl+C at the end) | each new Pod shows `1/1 Running` within a second, while node inside it still sleeps |
| 12 | `node toolkit/facts.js c5.p1` | your `c5.p1` facts |
| 13 | `node --test challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs` | passes |

Each trial prints the load tool's summary:

```text
trial 1: requests <total>   failed <failed>   (refused <a>, reset <b>, timeout <c>, 5xx <d>)
versions: 1.0.0 <x>, 1.0.1 <y>
rollout took <s> s
```

Facts: `c5.p1.total_requests`, `c5.p1.failed_requests`, `c5.p1.failed_requests_trials`, `c5.p1.refused_requests`, `c5.p1.reset_requests`, `c5.p1.timeout_requests`, `c5.p1.http5xx_requests`, `c5.p1.versions_seen_count`, `c5.p1.rollout_s`, `c5.p1.restarts_count` and `c5.p1.prediction_failed_requests` (your guess). Write `c5.p1.failed_requests` next to your guess.

## What the test checks

- **files** (no cluster needed): `prediction.json` holds a whole number of 0 or more; `deployment.yaml` still has no `readinessProbe`, `livenessProbe`, `startupProbe` or `lifecycle`.
- **facts**: `c5.p1.total_requests` is above 0, `c5.p1.failed_requests_trials` has 3 entries, `c5.p1.versions_seen_count` is 2 or more.

## Where you run it

> **Docker Desktop (macOS, Windows):** the load balancer address is not reachable from your laptop, so cloud-provider-kind maps a `localhost` port. The script finds it and prints it. cloud-provider-kind needs `sudo` on macOS and an administrator terminal on Windows.
>
> **Docker Engine in WSL2:** run everything inside WSL2, `sudo cloud-provider-kind` included.
>
> **Codespace:** run `sudo cloud-provider-kind` in a second terminal of the codespace. The 2-core machine starts containers more slowly, so your part 1 counts may be higher.

If the script waits for a load balancer address and stops with `no load balancer address after 120 s`, start cloud-provider-kind and leave it open. Delete nothing yet: parts 2 to 4 use the same cluster.
