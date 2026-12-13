# Challenge 10 part 1: five that never run

Why you care: on a Monday morning three Pods are red at once (chapter 11.1), and the person on call is the one who finds the cause from the cluster's side, with proof, before anyone changes a line. Here are five workloads that never start, each broken in exactly one line. You find each line from what the cluster tells you, not by reading the files, the way you would on a team's cluster with a hundred manifests.

The idea is the ladder of chapter 11.2. Read the STATUS word, which points at a layer (chapter 11.3). Then go down: `kubectl get pods`, `kubectl describe pod` and its events, `kubectl logs --previous` if a container ran. Stop at the first output that proves the cause, change one thing, and read again. Write what proved it, in three lines, in `notes.md`. The test reads those lines, so a fix without evidence does not pass.

About 55 minutes. Cluster `kc-c10` (one node), context `kind-kc-c10`. Every script calls `guard(10)` first and stops on any other context.

## The tickets

| Case | File | Namespace | Ticket |
|---|---|---|---|
| 01 | `cases/case-01.yaml` | `c10-01` | The api in `c10-01` never starts after a version bump. |
| 02 | `cases/case-02.yaml` | `c10-02` | The api in `c10-02` was given a database password and has not started since. |
| 03 | `cases/case-03.yaml` | `c10-03` | The report builder in `c10-03` has waited since it was created. |
| 04 | `cases/case-04.yaml` | `c10-04` | The report writer in `c10-04` has waited since someone copied its claim from the cloud cluster. |
| 05 | `cases/case-05.yaml` | `c10-05` | The api in `c10-05` got a new start command and restarts all the time. |

Each case has its own namespace, so a fault in one cannot reach another. Every Pod sets requests and limits. Each file is correct except for one line, and your fix is that one line.

## Setup (once, before part 1)

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c10
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c10
docker pull busybox:1.37.0
kind load docker-image busybox:1.37.0 --name kc-c10
```

The context line must print `kind-kc-c10`. busybox is loaded now so that part 2 and the debug containers need no pull from inside the node. Downloads: `busybox:1.37.0`, unless challenge 3 pulled it; its size is added after the reference run.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-10-debugging/part-1-wont-run/test.mjs` | Fails. Each message names a symptom, never the fix. |
| 2 | `kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/` | Five namespaces and their objects created. |
| 3 | `node challenges/challenge-10-debugging/part-1-wont-run/run.mjs` | One line per case, such as `case-01  <STATUS> <READY>  (first: <STATUS> <READY>)`. The first statuses go to `facts.json` once and are never replaced. |
| 4 | Write a guess per case in `notes.md`: which layer, which command will prove it. | |
| 5 | `kubectl get pods -n c10-01 -o wide` | STATUS, READY and the node. Repeat with `c10-02` to `c10-05`. |
| 6 | `kubectl describe pod -n c10-01` | The Events at the end. Repeat for each namespace. |
| 7 | `kubectl events -n c10-01` | The events of the namespace in time order. Repeat for each namespace. |
| 8 | `kubectl logs -n <namespace> deploy/<name> --previous` | For a case where a container ran: notice what the log holds, and what that tells you. |
| 9 | `kubectl describe <kind> <name> -n <namespace>` | When the Events point at another object, such as a claim or a Secret, read that object's own events. |
| 10 | Write Symptom, Evidence and Fix for the case in `notes.md`; fix the one line. | |
| 11 | `kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-01.yaml` | Apply only the file you fixed (here case 01). |
| 12 | `kubectl --context kind-kc-c10 -n c10-04 delete deployment report-writer` | Case 04 only: a claim's spec cannot change once made. |
| 13 | `kubectl --context kind-kc-c10 -n c10-04 delete pvc report-data` | |
| 14 | `kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-1-wont-run/cases/case-04.yaml` | |
| 15 | `node challenges/challenge-10-debugging/part-1-wont-run/run.mjs --record` | Every case `Running 1/1`, `fixed: 5 of 5`; writes `results.md`. |
| 16 | `node toolkit/facts.js c10.p1` | Your facts. |
| 17 | `node --test challenges/challenge-10-debugging/part-1-wont-run/test.mjs` | Passes. |

Commit from part 1: the five case files, `notes.md`, `results.md` and `facts.json`.

## The notes format

`notes.md` has one heading per case. Under each, three lines:

```text
Symptom: what you saw, in the cluster's words (STATUS, READY, how long).
Evidence: the command you ran and the words it printed that prove the cause.
Fix: the one line you changed, and what you applied.
```

Each line needs at least 15 characters and no `TODO`. The Evidence line must hold the words that prove its case, for example the reason string or the message text your own command printed. Quote your own terminal: the test looks for those words, and the message names the case and the words it looked for.

## Facts

| Fact | Goal |
|---|---|
| `c10.p1.c01_first_status` to `c10.p1.c05_first_status` | recorded before any fix, not `Running 1/1` |
| `c10.p1.c01_status` to `c10.p1.c05_status` | `Running 1/1` |
| `c10.p1.c04_pvc_phase` | `Bound` |
| `c10.p1.fixed_count` | 5 |

## What is different on Docker Desktop, WSL2 and Codespaces

- **Case 01 tries a real registry.** The kubelet asks Docker Hub for a tag that does not exist. Offline, the message is about the network instead. Either way the pull fails; read your own message.
- **The node is a container.** `kc-c10-control-plane` is a Docker container on every path. On kind you can also run `docker exec kc-c10-control-plane crictl ps`.
- **`$(...)` needs a Linux shell.** With Docker Engine inside WSL2, run every command in the WSL2 terminal, not in PowerShell.
- **A 2-core Codespace is slower.** Give `run.mjs` its full minute per case.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c10`; if it does not exist, create the cluster again. |
| An untouched case shows `ErrImageNeverPull` or `ErrImagePull` for `daftar-api:1.0.0` | Run the `kind load docker-image` line again with `--name kc-c10`. |
| `spec is immutable after creation` on case 04 | Delete the Deployment and the claim in `c10-04`, then apply the file again. |
| A fixed case still shows the old status | `kubectl rollout status deployment -n <namespace>`, then read the newest Pod. |
| The test says a first status is missing | `git restore <the case file>`, apply it, run `run.mjs`, then make your one-line fix again. |

When you are done with both parts, delete the cluster: `node toolkit/cluster.mjs delete kc-c10`. It deletes this cluster and nothing else; never `docker system prune`.
