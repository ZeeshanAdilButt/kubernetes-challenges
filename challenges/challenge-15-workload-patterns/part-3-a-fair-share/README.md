# Challenge 15 part 3: a fair share, and priority for checkout

On sale night the reports team scaled up and filled the workers, and checkout, the one service that earns money, had nowhere to run. Nothing was broken; nothing said who mattered more. In this part you fence the reports team inside a fair share and give checkout the priority to push a batch Pod off a full worker.

## The idea

- A **ResourceQuota** caps a namespace's totals. Once it caps `requests.cpu` and the others, it refuses any Pod that does not say its requests and limits: `failed quota: reports-quota: must specify ...`.
- A **LimitRange** sets defaults and a maximum per container, so a Deployment that forgot its resources gets them filled in, and the quota can count it. The quota's `pods: "4"` then stops the fifth Pod with `exceeded quota`.
- A **PriorityClass** gives Pods a number. When a Pod cannot be scheduled, the scheduler may evict (preempt) Pods of lower priority on one node to make room. Equal priority never preempts.
- A quota with a `scopeSelector` on `PriorityClass` counts only Pods of that class. With `pods: "0"`, it keeps the reports team from simply taking checkout's class.

## Before you start

This part uses the same three-node cluster `kc-c15` as parts 1 and 2, which needs more memory than a one-node part. Delete it at the end of this part (below). It pulls nothing new: every container runs `daftar-api:1.0.0`. The context must be `kind-kc-c15`.

Do not apply `checkout.yaml` yourself: `run.mjs` applies it at the right moment. `run.mjs` also evicts a Pod on purpose: a filler Pod it makes for the experiment in the namespace `c15-filler`, and deletes afterwards.

## Files

| File | What it is |
|---|---|
| `namespace.yaml` | the Namespace `team-reports` and the quota `reports-quota` (requests 500m CPU and 512Mi, limits 1 CPU and 1Gi, 4 Pods). You add `no-critical`. |
| `report-worker.yaml` | the reports team's Deployment, 2 replicas, with no resources (on purpose) and no class. You add `priorityClassName: batch-low`, and no resources. |
| `checkout.yaml` | one checkout Pod in `default`, requesting 300m CPU. You add `priorityClassName: kapra-critical`. |
| `limitrange.yaml` | you write it: LimitRange `reports-defaults` in `team-reports` |
| `priority.yaml` | you write it: PriorityClasses `kapra-critical` (100000) and `batch-low` (-10), both `globalDefault: false` |
| `run.mjs` | the four experiments; writes the `c15.p3` facts, and `results.md` with `--record` |
| `test.mjs` | checks your files and your facts |

## Steps

| # | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs` | fails: limitrange.yaml and priority.yaml are missing, checkout names no PriorityClass, no quota stops `kapra-critical` |
| 2 | `kubectl --context kind-kc-c15 taint nodes kc-c15-worker2 dedicated-` | `node/kc-c15-worker2 untainted` |
| 3 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/namespace.yaml` | namespace and quota created |
| 4 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/report-worker.yaml` | `created` |
| 5 | `kubectl get deployment,replicaset,pods -n team-reports` | READY `0/2`, no Pods |
| 6 | `kubectl describe replicaset -n team-reports -l app=report-worker` | `FailedCreate`: `failed quota: reports-quota: must specify ...` |
| 7 | write `limitrange.yaml` (default request 100m and 64Mi, default limit 200m and 128Mi, max 500m and 256Mi) | |
| 8 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/limitrange.yaml` | `created` |
| 9 | `kubectl get pods -n team-reports` | two Pods Running |
| 10 | `kubectl describe quota reports-quota -n team-reports` | `requests.cpu 200m 500m` |
| 11 | `kubectl --context kind-kc-c15 scale deployment report-worker -n team-reports --replicas=6` | |
| 12 | `kubectl get pods -n team-reports` | four Pods |
| 13 | `kubectl describe replicaset -n team-reports -l app=report-worker` | `exceeded quota: reports-quota, requested: pods=1, used: pods=4, limited: pods=4` |
| 14 | `kubectl --context kind-kc-c15 scale deployment report-worker -n team-reports --replicas=2` | |
| 15 | write `priority.yaml`; add `priorityClassName: kapra-critical` to `checkout.yaml` and `priorityClassName: batch-low` to `report-worker.yaml`; add the quota `no-critical` to `namespace.yaml` | |
| 16 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/priority.yaml` | classes first: a Pod naming a missing class is refused |
| 17 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/namespace.yaml` | `resourcequota/no-critical created` |
| 18 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-3-a-fair-share/report-worker.yaml` | `configured`, new Pods |
| 19 | `kubectl get priorityclasses` | your two classes beside the two system ones |
| 20 | `kubectl get pods -n team-reports -o custom-columns=NAME:.metadata.name,PRIORITY:.spec.priority` | `-10` |
| 21 | `node challenges/challenge-15-workload-patterns/part-3-a-fair-share/run.mjs --record` | the four experiments, one line each |
| 22 | `node toolkit/facts.js c15.p3` | your numbers |
| 23 | `node --test challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs` | passes |

The scoped quota, as in chapter 15.6:

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: no-critical
  namespace: team-reports
spec:
  hard:
    pods: "0"
  scopeSelector:
    matchExpressions:
      - scopeName: PriorityClass
        operator: In
        values: ["kapra-critical"]
```

## What run.mjs measures

1. It checks that `kc-c15-worker2` has no `dedicated` taint, makes a control namespace `team-reports-control` with a copy of `reports-quota` and no LimitRange, applies the starter `report-worker` into it, waits 15 s, counts its Pods, reads the newest `FailedCreate` message and deletes the namespace.
2. In `team-reports` it counts the Running report workers and reads the quota's used `requests.cpu`, scales to 6, waits 20 s, counts again, reads the newest refusal and scales back to 2.
3. It asks the API server, with `kubectl run ... --dry-run=server`, to create a Pod of class `kapra-critical` in `team-reports`, and records whether `no-critical` refused it.
4. It scales `report-worker` to 0, reads each worker's allocatable CPU and the CPU already requested on it (`requestedCpuMillis` from the toolkit), and starts one filler Pod with no class on each worker, sized to leave 100m free (less than checkout's 300m). A control checkout with no class (`checkout-control`) runs for 30 s and should stay Pending with `No preemption victims found`. Then your `checkout.yaml` is applied and timed until its Pod is Running and Ready, and the `Preempted` events on the fillers are counted. Last, it deletes `c15-filler` and checkout and scales `report-worker` back to 2.

Facts: `c15.p3.control_pods_created`, `c15.p3.control_refusal`, `c15.p3.yours_pods_running`, `c15.p3.yours_quota_used_cpu_m`, `c15.p3.scaled_pods_running`, `c15.p3.scaled_refusal`, `c15.p3.critical_in_reports_refused`, `c15.p3.control_checkout_status`, `c15.p3.yours_checkout_status`, `c15.p3.yours_checkout_priority`, `c15.p3.victims`, `c15.p3.preempt_to_running_s`. Write down the last one: the filler ignores SIGTERM, so most of it is the victim's 30 s grace period.

Commit `namespace.yaml`, `report-worker.yaml`, `checkout.yaml`, `limitrange.yaml`, `priority.yaml`, `results.md` and `facts.json`.

## Save your proof, then delete the cluster

```bash
node --test challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs
node --test challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs
node --test challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs
git add challenges/challenge-15-workload-patterns facts.json
git commit -m "Challenge 15: a node agent everywhere and a fair share, my numbers"
git push
node toolkit/cluster.mjs delete kc-c15
```

## Docker Desktop, WSL2 and Codespaces

| | Docker Desktop | Docker Engine in WSL2 | Codespace |
|---|---|---|---|
| CPU a worker offers | the CPUs of the Docker Desktop virtual machine | the CPUs of the WSL2 virtual machine | the codespace's 2 cores |
| Why that matters | each kind node reports the whole machine's CPUs as allocatable, so `run.mjs` measures it and sizes the fillers; no number is fixed in advance | the same | the fillers are small and preemption still happens, but every step is slower |
| Where to run commands | any terminal | the WSL2 terminal, not PowerShell | the codespace terminal |
