# Capstone part 3: break it

Why you care: a platform is only as good as what happens on its bad days. You break Kapra three ways while customers shop (about 20 requests a second), measure what they saw, recover, and write it down so the next person can do it at 3 a.m.

The idea: three drills, each measured by `run.mjs` under load. **node**: a worker stops (`docker stop`); the node is marked after a grace period, its Pods are replaced after the 300 s tolerations. **release**: a bad release that the readiness probe cannot see, rolled back with `helm rollback`. **drain**: a worker taken out for maintenance; the budgets hold each eviction until a replacement is ready, so the goal is 0 failed requests. Two of the drills use the worker that does not hold `postgres-0`, because kind's volumes live on one node: stopping that node takes the database with it, and the fourth runbook entry asks you what you expect from that, without running it.

About 3 hours. Never use `--disable-eviction` on a drain: it bypasses the budgets that drill 3 tests.

## Files

- `bad-release.yaml` (given): `api.version: "1.2.0"` and `db.host: postgres-primary`, a host that does not exist.
- `prediction.json`: three guesses, failed requests for each drill. Write whole numbers and commit them before any drill.
- `../RUNBOOK.md`: four entries (`Node lost`, `Bad release`, `Drain for maintenance`, `The node that holds Postgres (not run)`), each with `What customers saw:`, `How I knew:`, `What I did:`, `How I confirmed:`, `What I would change:`.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-14-capstone/part-3-break-it/test.mjs` | Fails. |
| 2 | Edit `prediction.json`. | |
| 3 | `git add challenges/challenge-14-capstone/part-3-break-it/prediction.json` | |
| 4 | `git commit -m "Capstone part 3: my three guesses"` | |
| 5 | Terminal A: `node challenges/challenge-14-capstone/part-3-break-it/run.mjs node` | It names the worker without Postgres. |
| 6 | Terminal B: `docker stop <the node it names>` | |
| 7 | Terminal B: `kubectl get nodes -w` | Optional; Ctrl+C to leave. |
| 8 | `kubectl get pods -n kapra -o wide` | |
| 9 | `docker start <the node>` | When the script says so. |
| 10 | `node toolkit/facts.js c14.p3.node` | Compare `last_failure_s` with `notready_s`. |
| 10b | `kubectl --context kind-kc-c14 rollout restart deployment/daftar-web deployment/daftar-api -n kapra` | Kubernetes never moves a Pod that already runs. After drill 1, every web and api copy sits on the Postgres node. A restart makes new Pods, and the scheduler places them again. Drills 2 and 3 need a copy on the other worker. |
| 10c | `kubectl --context kind-kc-c14 rollout status deployment/daftar-web -n kapra`, the same for `deployment/daftar-api`, then `kubectl get pods -n kapra -o wide` | Both rollouts finish. Web and api copies run on the worker without Postgres (they may run on both workers). |
| 11 | Terminal A: `node challenges/challenge-14-capstone/part-3-break-it/run.mjs release` | `ready: release bad-release.yaml now from a second terminal` |
| 12 | Terminal B: `helm --kube-context kind-kc-c14 upgrade kapra challenges/challenge-14-capstone/kapra/chart -n kapra -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml -f challenges/challenge-14-capstone/part-3-break-it/bad-release.yaml --wait --timeout 60s` | Expected to FAIL after 60 s. The new api Pods become ready, but the post-upgrade migration Job cannot reach `postgres-primary`, so it never completes, and Helm waits for a hook Job to finish. Helm marks revision 3 `failed`. The shop is already returning errors. |
| 13 | `helm test kapra -n kapra` | |
| 14 | `kubectl logs -n kapra deployment/daftar-api --tail=5` | |
| 15 | `helm history kapra -n kapra` | |
| 16 | `helm --kube-context kind-kc-c14 rollback kapra -n kapra --wait` | Goal: complete within 120 s of the first failure. Start it as soon as the upgrade fails. Without `--timeout 60s` the upgrade waits 3 minutes, and the goal is missed. |
| 17 | `node toolkit/facts.js c14.p3.release` | |
| 18 | Terminal A: `node challenges/challenge-14-capstone/part-3-break-it/run.mjs drain` | It names the worker without Postgres. |
| 19 | Terminal B: `kubectl --context kind-kc-c14 drain <the node it names> --ignore-daemonsets` | |
| 20 | `kubectl get pdb -n kapra` | `ALLOWED DISRUPTIONS` at work. |
| 21 | `kubectl --context kind-kc-c14 uncordon <the node>` | When the script says so. |
| 22 | `node toolkit/facts.js c14.p3.drain` | Goal: `failed_requests` 0. |
| 23 | `kubectl get daemonsets -n kube-system` | Optional (drain trap 3). |
| 24 | Write `RUNBOOK.md`. | |
| 25 | `node --test challenges/challenge-14-capstone/part-3-break-it/test.mjs` | Passes. |
| 26 | `git add challenges/challenge-14-capstone facts.json` | |
| 27 | `git commit -m "Capstone part 3: three drills and a runbook"` | |
| 28 | `git push` | |

## What run.mjs measures

Every mode: the guard, the release deployed, every workload ready, `c14.p1.postgres_node` read from your facts and checked against the live Pod, then the load, keeping the second of every failure. **node**: it waits for the node container to stop (it polls `docker inspect`), then records, from that moment, the first and last failed request, when the Node turns `NotReady` or `Unknown`, and when web and api again have their desired ready copies off the stopped node; it ends 30 s after that, or at 420 s, then waits up to 180 s for the node to be Ready after your `docker start`. **release**: from the moment the api template has `VERSION=1.2.0`, the first and last failure, whether a new Pod became ready, and when the template is back on the previous version with the rollout complete; it ends 30 s later, or at 10 minutes. **drain**: from the cordon, the fewest ready web and api copies, the budgets' lowest `disruptionsAllowed`, any Pending copy, and when the node holds no web or api Pod and all are ready; it ends 30 s later, then waits up to 120 s for your uncordon.

```text
postgres-0 is on <node>, so this drill stops the other worker
load running against http://<host>:<port>, 20 requests a second
stop this node now, in another terminal: docker stop <node>
requests <total>   failed <n>   (refused <a>, reset <b>, timeout <c>, 5xx <d>)
first failure <f> s, last failure <l> s, NotReady at <r> s, all copies ready elsewhere at <p> s
start the node again: docker start <node>

drain took <s> s, fewest ready: web <w>, api <p>, Pending seen: <yes|no>
uncordon it: kubectl uncordon <node>
```

## The test

Static: three whole numbers in `prediction.json`; `RUNBOOK.md` keeps its four headings and five lines each, no `TODO`, each entry 60 words or more with at least one command in backticks, and the three drill entries each hold that drill's own `failed_requests` as a whole number. Live: drill 1 served again in its last 30 s and did not stop the Postgres node; drill 2 ended on a newer revision than the bad one, with the api version of your last part 2 release (`c14.p3.release.api_version_before`); drill 3 had 0 failed requests, never fewer than 1 ready web and api copy, and the node was uncordoned. No test asserts a time.

## Traps

1. A drain refuses Pods that use `emptyDir` unless you add `--delete-emptydir-data`, which deletes that local data. 2. A budget that allows 0, or a replacement that cannot start (a spread rule counting the cordoned node), makes a drain retry forever. 3. A drain does not pass DaemonSet Pods without `--ignore-daemonsets`.

## If it does not work

| You see | Do this |
|---|---|
| The script refuses the node you want to stop | It never stops the control plane or the Postgres node: use the node it prints. |
| The node does not come back after `docker start` | Wait a minute; if it stays `NotReady`, `docker start` again and check Docker's memory. |
| `helm rollback` says there is no previous release | Read `helm history kapra -n kapra` and roll back to the last good revision by number. |
| Drill 2 or 3 says `no worker other than the Postgres node ... holds a ready web or api Pod` | Drill 1 left every copy on the Postgres node. Do steps 10b and 10c, then run the drill again. |
| The drain keeps retrying the same Pod | `kubectl get pdb -n kapra` and the Pending Pod's event (trap 2). |
| The test says an entry does not hold your number | Copy the drill's `failed_requests` from `node toolkit/facts.js c14.p3` into that entry. |
