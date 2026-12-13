# Challenge 15 part 2: a sidecar that lets a Job finish

The daily export writes its file in ten seconds and ends, and its log shipper keeps the Job running for ever: no completion, no next run, a Pod that holds its requests all night. A helper written as a regular container decides when the Pod ends. In this part you watch that happen, then fix it with one move.

## The idea

- A Pod ends when all its regular containers have ended. `tail -F` never ends, so a shipper under `containers` keeps the Pod, and the Job, running.
- A **native sidecar** is a container under `initContainers` with `restartPolicy: Always`. It starts before the app, runs beside it, and does not keep the Pod alive: when the app is done, the kubelet stops the sidecar, after the app has fully stopped, so the shipper still sees the last line.
- The Pod's own `restartPolicy: Never` stays. Only the shipper's container gets `Always`.
- A Job's Pod template cannot be changed in place, so you delete the Job before you apply the fix.

## Before you start

This part uses the same three-node cluster `kc-c15` as part 1, which needs more memory than a one-node part; delete it at the end of part 3. It pulls nothing new: both containers run `daftar-api:1.0.0`, already loaded in part 1. The context must be `kind-kc-c15`.

## Files

| File | What it is |
|---|---|
| `export-job.yaml` | the Job `daily-export` you fix: `export` writes five lines to `/logs/export.log`, two seconds apart, and exits; `log-shipper` runs `tail -F` on the file. Both are regular containers. |
| `control.yaml` | a fixed copy of the starter, `daily-export-control`. `run.mjs` applies it, waits 60 s, reads it and deletes it. Do not edit it. |
| `run.mjs` | the experiment; writes the `c15.p2` facts, and `results.md` with `--record` |
| `test.mjs` | checks your file and your facts |

## Steps

| # | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs` | fails: log-shipper is a regular container |
| 2 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml` | `job.batch/daily-export created` |
| 3 | `kubectl get jobs --watch` | `Running`, `0/1`; press Ctrl+C after about a minute |
| 4 | `kubectl get pods -l job-name=daily-export` | READY `1/2`, STATUS `NotReady` |
| 5 | `kubectl describe pod -l job-name=daily-export` | `export` Terminated (Completed, exit 0), `log-shipper` Running |
| 6 | `kubectl --context kind-kc-c15 delete job daily-export` | the template cannot change in place |
| 7 | edit `export-job.yaml`: move the whole `log-shipper` entry to a new `initContainers` list and add `restartPolicy: Always` to it | |
| 8 | `kubectl --context kind-kc-c15 apply -f challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/export-job.yaml` | `created` |
| 9 | `kubectl wait --for=condition=complete job/daily-export --timeout=120s` | `condition met` |
| 10 | `kubectl get jobs` | `Complete`, `1/1` |
| 11 | `kubectl get pods -l job-name=daily-export` | READY `0/2`, STATUS `Completed` |
| 12 | `kubectl logs job/daily-export -c log-shipper` | ends with `export line 5` |
| 13 | `node challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/run.mjs --record` | the measurements, then `facts written` |
| 14 | `node toolkit/facts.js c15.p2` | your numbers |
| 15 | `node --test challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs` | passes |

Leave `export` as the only regular container, keep its command, resources and mount, and keep the Pod's `restartPolicy: Never`.

## What run.mjs measures

It checks the context, applies `control.yaml`, waits 60 seconds, reads whether that Job has a `Complete` condition and the phase of its Pod, and deletes it with `--cascade=foreground`. Then it reads your `daily-export`: whether it completed, `completionTime` minus `startTime` in seconds, the `restartPolicy` of the init container `log-shipper`, and whether `kubectl logs job/daily-export -c log-shipper` holds `export line 5`. If your Job is missing or not complete, it prints the apply and wait commands and stops.

Facts: `c15.p2.control_complete`, `c15.p2.control_pod_phase`, `c15.p2.yours_complete`, `c15.p2.yours_duration_s`, `c15.p2.yours_sidecar_restart_policy`, `c15.p2.yours_shipper_saw_last_line`. The goal: a control that never completed, and yours complete with the last line seen. Compare `yours_duration_s` with the ten seconds of the export's own sleeps.

Commit `export-job.yaml`, `results.md` and `facts.json`.

## Docker Desktop, WSL2 and Codespaces

| | Docker Desktop | Docker Engine in WSL2 | Codespace |
|---|---|---|---|
| Native sidecars | on in Kubernetes 1.37 everywhere: nothing to switch on | the same | the same |
| `tail -F` | usually fine on three nodes | if the shipper fails with too many open files, raise `fs.inotify.max_user_watches` and `fs.inotify.max_user_instances` as kind's known issues page says | the same as WSL2 |
| Where to run commands | any terminal | the WSL2 terminal, not PowerShell | the codespace terminal; `yours_duration_s` is a little longer on 2 cores |
