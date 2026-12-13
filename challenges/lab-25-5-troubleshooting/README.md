# Lab 25.5: troubleshooting under time

In a troubleshooting round, nobody tells you what broke: you get a red namespace and a clock. What the interviewer listens for is one line per fault: the symptom, the words that proved the cause, and the fix. This lab gives you five faults in 30 minutes, then a broken scheduler in 15, and records both times. The faults are built from the CKA and CKAD curriculum lines; they do not reproduce any real exam question. Chapter 25.5 is the full text.

| Part | Folder | Time |
|---|---|---|
| 1. Five faults in the namespace `shop` | `part-1-five-faults/` | 30 minutes |
| 2. A broken scheduler (your own cluster only) | `part-2-a-broken-scheduler/` | 15 minutes |

Both parts run on the same three-node cluster `kc-c25` (context `kind-kc-c25`), which needs more memory than a one-node lab: close other clusters first and delete it at the end. Every script runs the context guard first. Part 2 changes a control plane file on purpose, inside `kc-c25-control-plane` only; `reset.mjs` puts the original back if you are stuck.

## Commands

```bash
node toolkit/cluster.mjs delete kc-c25
node toolkit/cluster.mjs create kc-c25 --nodes 3
kubectl config use-context kind-kc-c25
node challenges/lab-25-5-troubleshooting/part-1-five-faults/break.mjs
# find and fix, write evidence.md as you go
node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs
node challenges/lab-25-5-troubleshooting/part-1-five-faults/finish.mjs
node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/break.mjs
# find and fix the scheduler
node --test challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs
node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/finish.mjs
node toolkit/facts.js l25.5
git add challenges/lab-25-5-troubleshooting facts.json
git commit -m "Lab 25.5: troubleshooting under time"
node toolkit/cluster.mjs delete kc-c25
```

The facts are `l25.5.minutes`, `l25.5.faults_fixed` and `l25.5.limit_minutes` for part 1, and `l25.5.p2.minutes` and `l25.5.p2.fixed` for part 2. Times are recorded, never failed. `node challenges/lab-25-5-troubleshooting/run.mjs` shows both clocks and what passes so far, without recording anything. `.gitignore` keeps the clocks, the scheduler backup and your working copy `kube-scheduler.yaml` out of Git.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Three nodes share the memory you gave Docker Desktop; give it at least 6 GB. `docker cp` and `docker exec` reach the node directly. |
| Linux, or Docker Engine in WSL2 | For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace may not fit three nodes; if the workers stay NotReady, use a laptop. |

## Cleanup

`node toolkit/cluster.mjs delete kc-c25`. Delete your working copy `kube-scheduler.yaml` if you made one.
