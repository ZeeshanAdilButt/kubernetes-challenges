# Challenge 5 part 2: readiness, and a trap

Part 1 sent customers to Pods that were not listening yet. A readiness probe is how a Pod tells the cluster the truth about that, and a liveness probe on the wrong path is how a well-meant change takes a rollout down. This part has both: you give the cluster a true answer about readiness and remove a teammate's trap.

## The idea

`deployment.yaml` is the naive file of part 1 plus a change a teammate made last week: a `livenessProbe` on `/ready`, every second, giving up after one failure. `/ready` answers 503 while the container sleeps and warms up, so the kubelet kills each new container before it can ever be ready. That is the liveness trap of chapter 6.2.

The fix moves the probe to readiness and points liveness at `/health`, which answers 200 whenever the process runs. A readiness probe keeps a new Pod out of the Service's endpoints until `/ready` says 200, and the rollout waits for it before it moves on. The limits `maxSurge: 1` and `maxUnavailable: 0` are what the defaults already resolve to for 3 replicas; writing them out tells the next reader that capacity must never drop.

`run.mjs` watches the Pods every 500 ms. If a new Pod restarts more than twice it stops with `a new Pod restarted <n> times: look at its liveness probe` and exits 1. With the starter file that can happen during the first rollout, before the load starts, because the starting Pods hit the same trap. On the reference machine it did not: each new Pod restarted once, the script ran all three trials, and it printed `restarts during the run: 18` and a high failed count. Either way the test fails, because the restart count is not 0 and liveness is on `/ready`.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-5-rollouts/part-2-readiness/test.mjs` | fails: no readiness probe, liveness on `/ready`, no strategy |
| 2 | `node challenges/challenge-5-rollouts/part-2-readiness/run.mjs` | stops with `a new Pod restarted <n> times: look at its liveness probe`, or finishes with `restarts during the run:` above 0 and a high failed count |
| 3 | `kubectl get pods` | the RESTARTS column above 0 (on the reference machine each Pod showed `1`), READY `0/1` or `1/1` |
| 4 | edit `deployment.yaml` (below) | |
| 5 | `node challenges/challenge-5-rollouts/part-2-readiness/run.mjs` | three `trial N:` lines, then `restarts during the run: 0` |
| 6 | `node toolkit/facts.js c5.p2` | your `c5.p2` facts |
| 7 | `node --test challenges/challenge-5-rollouts/part-2-readiness/test.mjs` | passes |

The three changes:

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    spec:
      containers:
        - name: daftar-api
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            periodSeconds: 2
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
```

Removing the liveness probe entirely is also accepted. Keep the other fields as they are.

Facts: the names of part 1 with `p2` (`c5.p2.total_requests`, `c5.p2.failed_requests`, `c5.p2.failed_requests_trials`, `c5.p2.refused_requests`, `c5.p2.reset_requests`, `c5.p2.timeout_requests`, `c5.p2.http5xx_requests`, `c5.p2.versions_seen_count`, `c5.p2.rollout_s`) and `c5.p2.restarts_count`, which must be 0. Compare `c5.p2.failed_requests` with part 1: the front gap is closed. Failures left over come at the end of a step, as an old Pod stops; part 3 is about those.

## What the test checks

- **files**: a `readinessProbe` with `httpGet` path `/ready` and port 8080; no `livenessProbe` on `/ready`; `maxSurge` and `maxUnavailable` written, with `maxUnavailable` resolving to 0 for 3 replicas (a percentage rounds down) and `maxSurge` to 1 or more (a percentage rounds up).
- **facts**: 3 trials, `c5.p2.restarts_count` is 0, `c5.p2.versions_seen_count` is 2 or more, and `c5.p2.failed_requests` is not more than `c5.p1.failed_requests` (run part 1 first).

If the rollout never finishes, check the readiness path and port with `kubectl describe pod -l app=daftar-api`: a probe on the wrong port fails for ever. Docker Desktop, WSL2 and Codespace differ as in part 1: cloud-provider-kind must keep running in a second terminal.
