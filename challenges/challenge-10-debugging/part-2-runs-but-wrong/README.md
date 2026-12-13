# Challenge 10 part 2: five that run but are wrong

Why you care: the Pods that look nearly fine cost the most time. The STATUS column says `Running`, sometimes `Running 1/1`, and customers still get errors. The cause is in places `get pods` does not show: the container's last state, the probe events, the Service's list of Pods, and the network. These five workloads each run and each is wrong in exactly one line.

The idea: when STATUS looks good, read further down the ladder. `kubectl describe pod` shows Last State, the reason and exit code of the container before this one. The events show each probe failure. A Service sends traffic only to Pods its selector matches and whose readiness passes, and its EndpointSlice shows which ones those are. A network policy can block a Pod's own lookups; an ephemeral debug container in the same Pod shares its network, so it fails the same way and lets you ask the question yourself.

About 55 minutes. Cluster `kc-c10`, context `kind-kc-c10`, the same cluster as part 1. Every script calls `guard(10)` first.

## The tickets

| Case | File | Namespace | Ticket |
|---|---|---|---|
| 06 | `cases/case-06.yaml` | `c10-06` | The cache warmer in `c10-06` loads a 96 MB cache at start and never stays up. |
| 07 | `cases/case-07.yaml` | `c10-07` | The api in `c10-07` serves for a few seconds, then restarts, about every half minute. |
| 08 | `cases/case-08.yaml` | `c10-08` | The api in `c10-08` is Running and never restarts, and the Service sends it nothing. |
| 09 | `cases/case-09.yaml` | `c10-09` | Both api Pods in `c10-09` are Running and Ready, and calls to the Service fail. |
| 10 | `cases/case-10.yaml` | `c10-10` | A new egress deny with a DNS allow went into `c10-10`. Now the stock worker finds no name. |

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs` | Fails, with symptom messages. |
| 2 | `kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/` | Five namespaces and their objects. |
| 3 | `node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs` | It waits until each Pod is 90 s old, counts restarts for 60 s more, then prints one line per case. First statuses go to `facts.json` once. |
| 4 | `kubectl get pods -n <namespace>` | Repeat for each case. |
| 5 | `kubectl describe pod -n <namespace>` | Read Last State. |
| 6 | `kubectl events -n <namespace>` | The events, including any probe failures. |
| 7 | `kubectl get endpointslices -n <namespace> -l kubernetes.io/service-name=<service>` | When the case has a Service: which Pods it sends to. |
| 8 | `kubectl get service -n <namespace> <service> -o wide` | The SELECTOR column. |
| 9 | `kubectl get pods -n <namespace> --show-labels` | The labels the Pods carry. |
| 10 | `kubectl logs -n <namespace> deploy/<name> --tail 6` | What the workload prints. |
| 11 | `POD=$(kubectl get pods -n <namespace> -l app=<app> -o name)` | Optional: the Pod you want to look inside. |
| 12 | `kubectl --context kind-kc-c10 debug -it -n <namespace> $POD --image busybox:1.37.0 -- nslookup kubernetes.default.svc.cluster.local` | When a Pod cannot find a name: the same lookup from a debug container in the same Pod. |
| 13 | `kubectl get networkpolicy -n <namespace> -o yaml` | The network rules that apply in a namespace. |
| 14 | Write Symptom, Evidence and Fix in `notes.md`; fix the one line. | Keep both policies in case 10: removing the default deny is not a fix, and the test fails if you do. For case 06 pick a limit with room above what the process holds; the test accepts 160Mi to 512Mi. |
| 15 | `kubectl --context kind-kc-c10 apply -f challenges/challenge-10-debugging/part-2-runs-but-wrong/cases/case-06.yaml` | Apply only the file you fixed (here case 06). |
| 16 | `kubectl --context kind-kc-c10 debug node/kc-c10-control-plane -it --image busybox:1.37.0` | Optional: a Pod in the node's namespaces, with the node's files at `/host`. |
| 17 | `ls /host/var/log/pods` | Optional, inside: one folder per Pod. Then `exit`. |
| 18 | `kubectl get pods` | Optional: find the Pod whose name starts with `node-debugger-`. |
| 19 | `kubectl --context kind-kc-c10 delete pod <node-debugger-name>` | Optional cleanup; the test checks that none is left. |
| 20 | `node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs --record` | `fixed: 5 of 5`; writes `results.md`. |
| 21 | `node toolkit/facts.js c10.p2` | Your facts. |
| 22 | `node --test challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs` | Passes. |

The debug containers you add in step 12 stay in their Pod until it is replaced, which is harmless on a throwaway cluster; the node debug Pod of step 16 you delete yourself.

Commit from part 2: the five case files, `notes.md`, `results.md` and `facts.json`.

## The notes format

The same as part 1: under each heading, `Symptom:`, `Evidence:` and `Fix:` lines of at least 15 characters, no `TODO`, and an Evidence line that quotes the words your own command printed. The test names the case and the words it looked for when one is missing.

## Facts

| Fact | Goal |
|---|---|
| `c10.p2.c06_first_status` to `c10.p2.c10_first_status` | recorded before any fix |
| `c10.p2.c06_status` to `c10.p2.c10_status` | for your log |
| `c10.p2.c06_new_restarts`, `c10.p2.c07_new_restarts` | 0 (restarts during the 60 s wait) |
| `c10.p2.c09_endpoints_count` | 2 |
| `c10.p2.c10_dns_ok` | true |
| `c10.p2.debug_pods_left` | 0 |
| `c10.p2.fixed_count` | 5 |

A case counts as fixed when: 06 and 07 are `Running 1/1` with no new restarts; 08 is `Running 1/1`; 09 has 2 ready endpoints; 10's lookup answers.

## What is different on Docker Desktop, WSL2 and Codespaces

- **Memory kills happen in the VM.** On Docker Desktop and WSL2, case 06's kill happens inside the virtual machine that runs Docker. The cluster's record reads the same on all three paths.
- **Network policy is built in.** kind enforces NetworkPolicy without an extra plugin, so case 10 behaves the same everywhere.
- **The node is a container.** `/host` in the node step is the files of the `kc-c10-control-plane` container, not your laptop's.
- **`$(...)` needs a Linux shell.** In WSL2, run step 11 in the WSL2 terminal, not in PowerShell. A Codespace terminal is already Linux.
- **A 2-core Codespace is slower.** Give `run.mjs` its full wait.

## If it does not work

| You see | Do this |
|---|---|
| `kubectl debug` says the Pod is not found | Use the name with the `pod/` prefix, as `kubectl get pods -o name` prints it, and the right namespace. |
| `debug_pods_left` is not 0 | `kubectl get pods` in `default`, delete the Pod whose name starts with `node-debugger-`, run `run.mjs --record` again. |
| A fixed case still shows the old status | `kubectl rollout status deployment -n <namespace>`, then run `run.mjs` again. |
| The notes test says an evidence word is missing | Quote the line your own command printed. |

## Save and clean up (both parts)

```bash
node --test challenges/challenge-10-debugging/part-1-wont-run/test.mjs
node --test challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs
git add challenges/challenge-10-debugging facts.json
git commit -m "Challenge 10: ten broken workloads fixed, with evidence"
git push
node toolkit/cluster.mjs delete kc-c10
```

The tests read your files, your notes and `facts.json`, so they still pass after the cluster is gone. `cluster.mjs delete` deletes `kc-c10` and nothing else; the images stay on your laptop.
