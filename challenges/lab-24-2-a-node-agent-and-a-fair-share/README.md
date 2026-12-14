# Lab 24.2: a node agent and a fair share

Day two on a platform team: a node agent that misses two of three nodes sees nothing there, and a team that can name the cluster's top priority can push the platform's own Pods off a node. This lab makes the agent run everywhere, keeps one team inside its share, and keeps the top priority for the platform. Chapter 24.2 is the full text.

## The task

You look after a three-node cluster. The DaemonSet `kapra-agent` in `kapra-system` was written for one node pool, and the nodes keep their own labels and taints: the checkout node is reserved, and the control plane is tainted as always. The namespace `team-reports` has a quota, and its Deployment `report-worker` sets no requests or limits. Nothing yet stops that team from naming the cluster's highest priority for its own Pods.

Fix it so that the agent runs everywhere, the team runs inside its share, and the top priority belongs to the platform. Done when:

- `kapra-agent` shows DESIRED 3 and READY 3, and every node keeps its labels and taints.
- The `report-worker` Pods run without a change to their resources, because a LimitRange fills them in. The quota is unchanged.
- A PriorityClass `kapra-critical` (value 100000) is used by the agent, and `batch-low` (value -10) by the reports. Neither is the global default.
- A Pod of class `kapra-critical` is refused in `team-reports` and admitted elsewhere.
- Your `findings.md` answers its five questions, including why the agent cannot live in `team-reports`.

Reread if you need to: DaemonSets and eligible nodes (15.2), taints and selectors (15.4), priority and preemption (15.5), quotas and LimitRanges (15.6), the tenant fence (18.4), and custom columns and events (19.2). The agent mounts a hostPath, and the team's namespace enforces Pod Security baseline, which is the last question's clue.

## What it uses

- Cluster `kc-c24` with **three nodes**, context `kind-kc-c24`; every lab of module 24 deletes and creates it again. It needs more memory than a one-node lab; delete it at the end. Every script runs the context guard first.
- Images `daftar-api:1.0.0` (built and loaded) and metrics-server v0.9.1 (from `metrics-server-v0.9.1.yaml`, the release manifest with `--kubelet-insecure-tls` added for kind only).
- `setup.mjs` labels the workers with their pools (`kapra.io/pool=general` and `=checkout`), taints the checkout node (`dedicated=checkout:NoSchedule`), installs metrics-server and notes your start time in `.lab-start.json` (ignored by Git).
- You change `node-agent.yaml`, `team-reports.yaml` and `report-worker.yaml`, write `priority.yaml` and `limitrange.yaml`, and fill in `findings.md`.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c24
node toolkit/cluster.mjs create kc-c24 --nodes 3
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c24
L=challenges/lab-24-2-a-node-agent-and-a-fair-share
node $L/setup.mjs
node --test $L/test.mjs
```

Apply the starters and look before you change anything:

```bash
kubectl --context kind-kc-c24 apply -f $L/node-agent.yaml -f $L/team-reports.yaml -f $L/report-worker.yaml
kubectl get daemonset kapra-agent -n kapra-system
kubectl get nodes -o custom-columns=NAME:.metadata.name,POOL:.metadata.labels.kapra\\.io/pool,TAINTS:.spec.taints[*].key
kubectl describe replicaset -n team-reports -l app=report-worker
kubectl describe quota -n team-reports
kubectl top pods -n kapra-system
```

Write what you see into `findings.md` as you go, then do the work. Apply in this order, because the API server refuses a Pod that names a PriorityClass that does not exist yet:

```bash
kubectl --context kind-kc-c24 apply -f $L/priority.yaml
kubectl --context kind-kc-c24 apply -f $L/node-agent.yaml -f $L/team-reports.yaml -f $L/limitrange.yaml -f $L/report-worker.yaml
kubectl --context kind-kc-c24 rollout restart deployment/report-worker -n team-reports
kubectl rollout status daemonset/kapra-agent -n kapra-system
kubectl rollout status deployment/report-worker -n team-reports
```

The restart matters: a refused ReplicaSet may wait before it tries again, and a new LimitRange does not wake it. Then let the script check your work and record your numbers:

```bash
node $L/run.mjs
node toolkit/facts.js l24.2
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 24.2: a node agent and a fair share"
git push
```

`run.mjs` also runs two experiments of its own. It scales `report-worker` to 6 and reads which quota line stops it. Then it fills `kc-c24-worker` with a Pod of no class (in a namespace `l24-filler` it deletes afterwards), raises the agent's CPU request, times how long the agent takes to make room by preemption, waits up to 15 seconds for the `Preempted` event to appear (the scheduler writes it a moment after the new agent is Ready), and puts your `node-agent.yaml` back. It writes `l24.2.node_count`, `tainted_nodes`, `agent_desired`, `agent_ready`, `agent_nodes`, `agent_priority`, `reports_running`, `reports_priority`, `quota_used_cpu_m`, `scaled_running`, `scaled_refusal`, `critical_refused_in_reports`, `critical_admitted_in_default`, `preempted_filler`, `preempt_to_ready_s`, `agent_cpu_m_max` and `minutes`. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Three nodes share the memory you gave Docker Desktop; give it at least 6 GB. |
| Linux, or Docker Engine in WSL2 | For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace may not fit three nodes; if the workers stay NotReady, use a laptop. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` from a script | Run `kubectl config use-context kind-kc-c24`, then the script again. |
| DESIRED stays below 3 after you added tolerations | The node selector still rules nodes out. Remove it: the control plane has no pool label. |
| `no PriorityClass with name kapra-critical was found` | Apply `priority.yaml` first, then the other files. |
| No `report-worker` Pods after the LimitRange | Run `kubectl --context kind-kc-c24 rollout restart deployment/report-worker -n team-reports`, then read the newest events. |
| `must specify limits.cpu` in the events | The LimitRange has no `default` entry, or it is in another namespace. It needs `default` and `defaultRequest`. |
| `kubectl top` says `Metrics API not available` | metrics-server needs a minute after setup. Check `kubectl get deployment metrics-server -n kube-system`. |
| `preempted_filler` is false although your files are right | The run read the event too early. Run `node $L/run.mjs` once more. Nothing is wrong in your files. |
| `fill in every ____ in findings.md` | Replace every blank with a sentence in your own words, then run the test again. |

## Cleanup

The next lab deletes `kc-c24`. To stop here: `node toolkit/cluster.mjs delete kc-c24`.
