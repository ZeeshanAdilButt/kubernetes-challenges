# Challenge 1, part 2: stop a node

A server fails at 9 pm. On a cluster, where does the api run at 9:01, and how long do customers wait? Real clusters wait before they decide a machine is gone. This part measures how long, and a script keeps the time for you. You then explain every minute from the documented defaults.

## The idea

You stop a worker node container with `docker stop`. `run.mjs` only watches. From the moment the container stops (t0) it polls every second:

- the container, with `docker inspect -f {{.State.Running}}`;
- the Node's `Ready` condition: the first value other than `True` (expect `Unknown`) is when the cluster noticed;
- the Pods of `app=daftar-api`: recovered when 3 are Ready, none is being deleted and none is on the stopped node.

Then you start the node again, and the script waits for the Node to be Ready and the `Terminating` Pods to disappear. The defaults that explain your numbers: the kubelet renews its Lease every 10 s, the node controller checks every 5 s, `Ready` becomes `Unknown` after `node-monitor-grace-period` (50 s), and each Pod tolerates the `unreachable` taint for 300 s, added by the DefaultTolerationSeconds admission plugin. So expect `notready_s` near 50 and `recover_s` above about 350.

Before you run, open `prediction.json`, replace `null` in `recover_s_guess` with your guess in seconds, and commit it. `run.mjs` stops if the guess is not committed.

## Steps

Keep the cluster from part 1. Run every command from the root of your repository.

```bash
P2=challenges/challenge-1-first-deployment/part-2-stop-a-node
kubectl get pods -l app=daftar-api -o wide
kubectl get pods -l app=daftar-api -o 'custom-columns=NAME:.metadata.name,KEY:.spec.tolerations[*].key,SECONDS:.spec.tolerations[*].tolerationSeconds'
git add $P2/prediction.json && git commit -m "Challenge 1: my recovery guess"
```

The tolerations command shows `node.kubernetes.io/not-ready,node.kubernetes.io/unreachable` and `300,300` for each Pod. Then:

| Step | Command | Where | What happens |
|---|---|---|---|
| 1 | `node $P2/run.mjs` | terminal 1 | Guard, checks 3 Ready Nodes and 3 Ready Pods, names the node to stop: `kc-c1-worker`, or `kc-c1-worker2` if no Pod landed on the first. |
| 2 | `kubectl get nodes -w` | terminal 2 | Watch the Node's STATUS. |
| 3 | `docker stop <node name printed by run.mjs>` | terminal 3 (a new terminal) | Within about a minute the Node is `NotReady`. |
| 4 | `kubectl get pods -l app=daftar-api -o wide` | now and then | The Pods stay on the stopped node for minutes, then turn `Terminating`, and new ones start elsewhere. |
| 5 | `docker start <node name printed by run.mjs>` | when the summary asks | The Node becomes `Ready`, the `Terminating` Pods disappear. |
| 6 | `kubectl get nodes` and `kubectl get pods -l app=daftar-api -o wide` | | The new Pods stay where they are. |
| 7 | `node $P2/run.mjs --repeat 2` | optional, about 15 minutes | Two more cycles by itself on the worker with the most Pods; rewrites the medians. |
| 8 | `node --test $P2/test.mjs` | | Passes. |

The summary looks like this, with your numbers:

```text
stopped node:            kc-c1-worker (2 Pods on it)
Node NotReady after:     <n> s
3 Pods Ready again after: <n> s
your guess was:          <guess> s
start the node again:    docker start kc-c1-worker
```

Then commit and clean up:

```bash
git add facts.json
git commit -m "Challenge 1: my recovery time"
git push
node toolkit/cluster.mjs delete kc-c1
docker image rm daftar-api:1.0.0
```

Keep the image instead if you start challenge 2 soon: it uses the same one.

## Facts

| Name | What |
|---|---|
| `c1.p2.stopped_node` | the node you stopped |
| `c1.p2.pods_on_stopped_node` | its `daftar-api` Pods at the stop |
| `c1.p2.ready_condition` | the `Ready` status seen (expect `Unknown`) |
| `c1.p2.notready_s` | seconds from the stop to NotReady (median when several runs) |
| `c1.p2.recover_s` | seconds from the stop to 3 Ready Pods off that node (median) |
| `c1.p2.recover_runs_s` | every run's recover time |
| `c1.p2.runs` | how many runs |
| `c1.p2.terminating_seen` | a Pod on the stopped node was seen `Terminating` |
| `c1.p2.back_ready_s` | seconds from the container's start to Node Ready (median) |
| `c1.p2.terminating_cleared` | the `Terminating` Pods disappeared after the start |

The test reads only the facts and your guess, so it passes after the cluster is deleted. It asserts no particular time.

## Safety

Stop and start only `kc-c1-worker` and `kc-c1-worker2`. `run.mjs` refuses any other container name, never stops two nodes at once and never touches `kc-c1-control-plane`. Stopping both workers is a different experiment: with 55 percent or more of a small cluster's nodes unhealthy, the node controller stops evicting.

## What is different on Docker Desktop, WSL2 and Codespaces

This part needs more memory than a one-node part (three nodes). Delete the cluster at the end.

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | All three nodes run in one virtual machine. `docker stop` and `docker start` work the same; short memory makes a node slow to become Ready, and your times grow. |
| Docker Engine in WSL2 | Run every command, `docker stop` included, in the WSL2 terminal, where the cluster runs. |
| Linux | Pods failing with `too many open files`: `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. |
| Codespace | Three nodes on two cores: creation and recovery can take longer, the defaults and the shape of the timeline do not change. Open terminals 2 and 3 with the plus button of the terminal panel. |

## If it times out

After 15 minutes without recovery the script prints `kubectl get nodes` and exits 1. Two `NotReady` nodes hit the eviction rule above: start both and run again.
