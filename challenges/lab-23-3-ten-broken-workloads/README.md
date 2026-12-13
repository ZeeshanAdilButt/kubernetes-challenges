# Lab 23.3: ten broken workloads

The night before launch, ten tickets arrive, and the auditor wants to know how fast the team fixes a broken night. This lab trains the habit that makes you fast: find the object that holds the evidence before you touch any file. The target is 60 minutes, and your time goes to `facts.json`. Chapter 23.3 is the full text.

## The task

Each workload lives in its own namespace, `case-01` to `case-10`, with its file in `cases/`. Each is broken in exactly one way, and the fix is one small change to its file, applied again.

| Case | Ticket |
|---|---|
| 01 | The label printer has waited since it was created. |
| 02 | Both payments Pods wait, and the payments node is empty. |
| 03 | Invoice 1.1 never shipped: its apply step fails every time, and 1.0 keeps running. |
| 04 | The api in a restricted namespace has no Pod, though its securityContext looks complete. |
| 05 | The stock report says `forbidden: cannot list pods`. |
| 06 | Both api Pods are Ready, and calls to the Service fail. |
| 07 | The stock worker finds no name since an egress deny went in. |
| 08 | The api has no Pod since its last change. |
| 09 | The catalog has no Pod, in a namespace with an image policy. |
| 10 | Every drain of a node with a checkout Pod hangs. |

You are done when every workload runs with the copies it asks for, the report can list Pods and nothing more, the Service has two endpoints, the worker's DNS allow covers it, the budget lets one Pod move at a time, and nothing that guards the cluster was weakened to get there. A taint, a Pod Security label, an egress deny and an admission policy all stay in place. The time limit is 60 minutes, counted from `start.mjs`.

The modules behind the cases are 7 (node selectors and taints), 9 (Pod Security, RBAC and network policies), 11 (the method and the statuses), 12 (budgets), 13 (admission policies) and 14 (a selector that never changes). When a Deployment has no Pod at all, there is no Pod to describe: the refusal is recorded on its ReplicaSet.

## What it uses

- Cluster `kc-c23` with **three nodes** (`--nodes 3`): two cases need a node with a label and a node with a taint. It needs more memory than a one-node lab; the next lab deletes it, or delete it yourself at the end. Every script runs the context guard first (`kind-kc-c23` only).
- Images `daftar-api:1.0.0` (built and loaded) and `busybox:1.37.0` (pulled on your machine and loaded).
- `start.mjs` labels `kc-c23-worker` with `disk=ssd`, labels and taints `kc-c23-worker2` (`pool=payments`, `dedicated=payments:NoSchedule`), applies the ten cases and writes `l23.3.started_at` once (`--restart` starts the clock again).
- `run.mjs` prints one line per case and changes nothing. `run.mjs --record` also writes the facts; the first one that finds all ten fixed writes `l23.3.minutes`.
- `notes.md`: three lines per case (`Symptom:`, `Evidence:`, `Fix:`), as in challenge 10.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c23
node toolkit/cluster.mjs create kc-c23 --nodes 3
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c23
docker pull busybox:1.37.0
kind load docker-image busybox:1.37.0 --name kc-c23
L=challenges/lab-23-3-ten-broken-workloads
node $L/start.mjs
node $L/run.mjs
```

The reading commands, shown for some of the cases; use the namespace and app of the case you are on:

```bash
kubectl get pods -n case-01 -o wide
kubectl describe pod -n case-01 -l app=label-printer
kubectl events -n case-01
kubectl --context kind-kc-c23 apply -f $L/cases/03-invoice.yaml
kubectl describe replicaset -n case-04 -l app=daftar-api
kubectl get nodes --show-labels
kubectl auth can-i list pods -n case-05 --as=system:serviceaccount:case-05:stock-report
kubectl get endpointslices -n case-06 -l kubernetes.io/service-name=daftar-api
kubectl logs -n case-07 deploy/stock-worker --tail 4
kubectl get pdb -n case-10
```

Fix one file, apply it, and run `run.mjs` again before the next case. Then write `notes.md` and record the run:

```bash
kubectl --context kind-kc-c23 apply -f $L/cases/01-label-printer.yaml
node $L/run.mjs --record
node toolkit/facts.js l23.3
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 23.3: ten broken workloads, with my time"
git push
```

The test reads the case files, `notes.md` and `facts.json`. Each case file may differ from the starter only in its fault, and must keep its requests and limits. If you stop halfway and come back tomorrow, the clock keeps running, so say so in your log. The test passes without a time limit; the 60 minutes are your target, not a gate. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Three nodes share the memory you gave Docker Desktop; give it at least 6 GB. |
| Linux, or Docker Engine in WSL2 | For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace may not fit three nodes; if the workers stay NotReady, use a laptop. |

## If it does not work

| You see | Do this |
|---|---|
| A script says `context guard: stopped` | Run `kubectl config use-context kind-kc-c23`. |
| `start.mjs` says it needs three nodes | Create the cluster again with `node toolkit/cluster.mjs create kc-c23 --nodes 3`. Cases 01 and 02 need two workers. |
| `kubectl describe pod` finds no Pod | The Pod was refused. Describe the ReplicaSet with `-l app=NAME` instead. |
| `field is immutable` when you apply case 03 | That is the fault, not a broken cluster. Compare the selector in the file with the live one. |
| A Pod stays Pending after your fix | Read its newest event again. A second reason, such as the taint in case 02, can hide behind the first. |
| `run.mjs` still shows a case as broken after you applied the file | Wait a moment. A ReplicaSet retries a refused Pod, and a budget's status updates after a short delay. |
| Case 05 still says `no` after your fix | Check the subject's `namespace`, not only its name. |
| `the image policy is not active` from `start.mjs` | Wait half a minute and run `start.mjs` again. A new policy takes a moment to reach the API server. |
| `ErrImagePull` in case 07 or 09 | Load the image into the cluster with `kind load docker-image`, as in the setup block. |

## Cleanup

None in this lab: the next lab deletes `kc-c23`. To stop here: `node toolkit/cluster.mjs delete kc-c23`. The admission policy of case 09 is cluster-wide as an object, but its binding selects only the namespace labelled `kc.policy: pinned`, so no other namespace is touched; it goes with the cluster.
