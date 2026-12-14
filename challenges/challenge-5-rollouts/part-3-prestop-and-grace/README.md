# Challenge 5 part 3: preStop and the grace period

Readiness closed the front of the rollout. The back is still open: an old Pod gets SIGTERM and closes its listener at the moment the node proxies start to forget it, so a few requests still land on a Pod that has stopped answering. This part closes that race, and the goal is zero failed requests.

## The idea

When a Pod is deleted, two things start at the same time: the endpoint removal (the Pod leaves the Service and every node proxy updates) and the shutdown in the kubelet (preStop hook, then SIGTERM). daftar-api closes its listener as soon as it starts to drain. A `preStop` sleep makes the kubelet wait before SIGTERM, so the proxies have time to stop sending new connections. `terminationGracePeriodSeconds` is the budget for the whole shutdown: the sleep, daftar-api's drain of 500 ms (`DRAIN_MS`) and a margin.

The `sleep` action is run by the kubelet and is stable since Kubernetes 1.34, so the image needs no `sleep` program for it.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs` | fails: no `lifecycle` |
| 2 | edit `deployment.yaml` (below) | |
| 3 | `node challenges/challenge-5-rollouts/part-3-prestop-and-grace/run.mjs` | three `trial N:` lines, then `old Pods, Terminating to gone: <t> s each` |
| 4 | `node toolkit/facts.js c5.p3` | your `c5.p3` facts |
| 5 | `node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs` | passes when `c5.p3.failed_requests` is 0 |

Add these two fields (the file is the fixed file of part 2):

```yaml
    spec:
      terminationGracePeriodSeconds: <your grace period>
      containers:
        - name: daftar-api
          lifecycle:
            preStop:
              sleep:
                seconds: <your sleep>
```

If `c5.p3.failed_requests` is not 0, raise the sleep and the grace period together, run again, and write down which value got you to zero. A sleep of 5 s with a grace period of 15 s is only a starting point. On the reference machine (a shared 4-core runner) it gave 5, 3 and 5 failed requests, and a sleep of 8 s with a grace period of 20 s gave 0, 0 and 0. A slower machine may need even more. Keep the grace period greater than the sleep plus 1 s. An `exec` hook that runs `sleep` is accepted too, with the same seconds check.

The run also watches the old Pods and records how long each one took from Terminating to gone, as the median `c5.p3.old_pod_stop_s`; expect a little over your sleep: the sleep, then the drain. Facts: the names of part 1 with `p3`, `c5.p3.restarts_count` and `c5.p3.old_pod_stop_s`.

## What the test checks

- **files**: `lifecycle.preStop.sleep.seconds` is a whole number of 3 or more; `terminationGracePeriodSeconds` is written and greater than the sleep plus 1 second; the readiness probe of part 2 is still there.
- **facts**: `c5.p3.failed_requests` is 0 (median of three trials; on failure: `c5.p3.failed_requests is <n>, the goal is 0. Raise the preStop sleep and the grace period, then run again.`) and `c5.p3.restarts_count` is 0.

If old Pods stay Terminating for the whole grace period and end with exit code 137, the drain did not fit: check that the container command starts with `exec`, so node gets SIGTERM. Docker Desktop, WSL2 and Codespace differ as in part 1; on a slow machine the node proxies update later, so a longer sleep may be needed.
