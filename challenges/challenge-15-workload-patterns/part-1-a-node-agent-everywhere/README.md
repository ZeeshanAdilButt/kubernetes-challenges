# Challenge 15 part 1: a node agent on every node

Imran's log agent from chapter 15.1 missed the node that ran checkout, so the one night checkout misbehaved, its logs were not collected. An agent that skips a node fails silently: nothing errors, the node is just not there. In this part you make the agent miss two nodes on purpose, then cover all three and roll it out one node at a time.

## The idea

- A DaemonSet runs one Pod on each **eligible** node: a node its selector and affinity match, and whose `NoSchedule` and `NoExecute` taints it tolerates. DESIRED counts only those nodes, so a DESIRED of 1 on a three-node cluster is not an error message, it is the answer.
- `kc-c15` has two tainted nodes once you reserve one: the control plane (`node-role.kubernetes.io/control-plane:NoSchedule`, which kind keeps on a cluster with workers) and `kc-c15-worker2`, which you taint `dedicated=checkout:NoSchedule`.
- A toleration matches a taint by key, effect, and (for `operator: Equal`) value. One toleration with `operator: Exists` and no key matches every taint; the test accepts it, but think about what it does on a node someone reserved for a reason you do not know.
- `updateStrategy: RollingUpdate` with `maxUnavailable: 1` replaces the agent one node at a time, so no node ever runs two agents.

## Before you start

This part uses a **three-node** cluster, which needs more memory than a one-node part: close other programs first, and delete the cluster at the end of part 3. It pulls nothing new: the kind node image is already on your machine, and every container runs the `daftar-api:1.0.0` image you build and load below. All three parts of challenge 15 use this cluster.

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c15 --nodes 3
kubectl config current-context
kubectl get nodes
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c15
```

The context must be `kind-kc-c15`, and `kubectl get nodes` must list `kc-c15-control-plane`, `kc-c15-worker` and `kc-c15-worker2`. The toolkit makes one node by default for `kc-c15`, which is why `--nodes 3` is there.

Optional practice first: the desktop shell lab `k8s-workload-patterns` (Labs, **Kubernetes: node agents, sidecars and a fair share**) has the same three shapes on a simulated cluster. It writes no facts.

## Files

| File | What it is |
|---|---|
| `node-agent.yaml` | the DaemonSet `node-agent` you fix: it mounts `/var/log/pods` read-only and prints its node and the number of Pod log folders every 30 s. It has no tolerations. |
| `control.yaml` | a fixed copy of the starter, `node-agent-control`. `run.mjs` applies it, reads DESIRED and deletes it. Do not edit it. |
| `prediction.json` | your guess: `{ "agent_pods": <number> }`. Commit it before you apply anything. |
| `run.mjs` | the experiment; writes the `c15.p1` facts, and `results.md` with `--record` |
| `test.mjs` | checks your files, the order of your commits, and your facts |

## Steps

| # | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs` | fails: no toleration for the control plane, none for `dedicated=checkout`, no number in `prediction.json` |
| 2 | `kubectl --context kind-kc-c15 taint nodes kc-c15-worker2 dedicated=checkout:NoSchedule` | `node/kc-c15-worker2 tainted` |
| 3 | `kubectl get nodes -o custom-columns='NAME:.metadata.name,TAINTS:.spec.taints[*].key'` | two nodes with a taint key |
| 4 | write your guess into `prediction.json`, for example `{ "agent_pods": 3 }` | |
| 5 | `git add challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/prediction.json` | |
| 6 | `git commit -m "Challenge 15 part 1: my guess"` | |
| 7 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml` | `daemonset.apps/node-agent created` |
| 8 | `kubectl get daemonset node-agent` | DESIRED 1 |
| 9 | `kubectl get pods -l app=node-agent -o wide` | one Pod, on `kc-c15-worker` |
| 10 | edit `node-agent.yaml`: add one toleration per taint under the Pod template's `spec` (below) | |
| 11 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/node-agent.yaml` | `configured` |
| 12 | `kubectl rollout status daemonset/node-agent` | `successfully rolled out` |
| 13 | `kubectl get daemonset node-agent` | DESIRED 3, READY 3 |
| 14 | `kubectl get pods -l app=node-agent -o wide` | one Pod on each node |
| 15 | `kubectl logs -l app=node-agent --prefix` | one `node=... pod_log_dirs=...` line per node |
| 16 | `node challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/run.mjs --record` | the measurements, then `facts written` |
| 17 | `node toolkit/facts.js c15.p1` | your numbers |
| 18 | `node --test challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/test.mjs` | passes |

The two tolerations, as in the chapter:

```yaml
tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  - key: dedicated
    operator: Equal
    value: checkout
    effect: NoSchedule
```

Keep the hostPath, `readOnly: true` and the resources as they are.

## What run.mjs measures

It checks the context (`kind-kc-c15`) and that the cluster has three nodes, counts the nodes with a `NoSchedule` or `NoExecute` taint, and stops with the `kubectl taint` command if `kc-c15-worker2` is not reserved. It applies `control.yaml`, waits up to 30 s for its status, reads DESIRED and deletes it. It reads your DaemonSet's DESIRED and READY and the node of each agent Pod, and your `prediction.json`. Last, it starts a rollout with `kubectl set env daemonset/node-agent AGENT_VERSION=run-<unix time>` and, every second until `kubectl rollout status` returns, counts the agent Pods on each node that are not terminating.

Facts: `c15.p1.node_count`, `c15.p1.tainted_node_count`, `c15.p1.predicted_agent_pods`, `c15.p1.control_desired`, `c15.p1.yours_desired`, `c15.p1.yours_ready`, `c15.p1.yours_nodes`, `c15.p1.rollout_s`, `c15.p1.max_agent_pods_per_node`. The goal: DESIRED and READY 3, at most one agent per node during the rollout.

Commit `prediction.json` (already committed), `node-agent.yaml`, `results.md` and `facts.json`. Keep the taint and the agent for now; part 3 removes the taint.

## Docker Desktop, WSL2 and Codespaces

| | Docker Desktop | Docker Engine in WSL2 | Codespace |
|---|---|---|---|
| `/var/log/pods` | a folder inside the node container, not on your laptop | the same | the same |
| Memory | three nodes share the memory you give Docker Desktop; 8 GB is enough with other programs closed | three nodes share the WSL2 machine's memory | fits on the 2-core machine, every step is slower |
| Where to run commands | any terminal | the WSL2 terminal, not PowerShell | the codespace terminal |
| Too many open files | rare | raise `fs.inotify.max_user_watches` and `fs.inotify.max_user_instances` as kind's known issues page says | the same as WSL2 |
