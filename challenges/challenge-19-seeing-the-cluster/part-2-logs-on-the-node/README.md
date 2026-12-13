# Part 2: logs on the node, and an agent that keeps them

When a Pod is deleted, its log files go with it, and `kubectl logs` has nothing left to show. You will find those files on your kind node, fix a Fluent Bit agent that reads nothing, and prove that a line copied by the agent outlives its Pod.

## The idea

The kubelet writes each container's output to `/var/log/pods/<namespace>_<pod>_<uid>/<container>/<restart>.log`, and links each current file from `/var/log/containers/<pod>_<namespace>_<container>-<id>.log`. A node agent, run as a DaemonSet, tails those files and ships the lines before a delete removes them. Here Fluent Bit prints every record as one JSON line to its own stdout, so no log store is needed.

Given: `prediction.json` (`null`), `fluent-bit-values.yaml` (the fault: the tail input's `Path /var/log/pods/*.log` matches nothing, because the files are two folders deeper), `run.mjs`, `test.mjs`.

## Steps

| Step | Command | What to look for |
|---|---|---|
| 1 | write `true` or `false` in `prediction.json` | after the delete, will the marker still be in the agent's output? |
| 2 | `git add challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/prediction.json` | |
| 3 | `git commit -m "Challenge 19 part 2: my guess"` | `run.mjs` refuses to run until the guess is committed |
| 4 | `docker exec kc-c19-control-plane ls /var/log/pods` | one folder per Pod: Namespace, Pod name, UID |
| 5 | `docker exec kc-c19-control-plane sh -c 'ls -l /var/log/containers \| grep kapra'` | links into those folders |
| 6 | `docker exec kc-c19-control-plane sh -c 'ls /var/log/pods/kapra_daftar-report-*/daftar-report'` | the current run and the one before, such as `3.log 4.log` |
| 7 | `helm repo add fluent https://fluent.github.io/helm-charts` | |
| 8 | `helm repo update` | |
| 9 | `helm --kube-context kind-kc-c19 install fluent-bit fluent/fluent-bit --version 0.58.3 -n logging --create-namespace -f challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml --wait` | |
| 10 | `kubectl -n logging get daemonset fluent-bit` | one ready Pod per node |
| 11 | `kubectl -n logging logs daemonset/fluent-bit --tail 5` | the agent starts, and prints no records |
| 12 | edit `fluent-bit-values.yaml` | `Path /var/log/containers/*_kapra_*.log` |
| 13 | `helm --kube-context kind-kc-c19 upgrade fluent-bit fluent/fluent-bit --version 0.58.3 -n logging -f challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml --wait` | |
| 14 | `kubectl -n logging logs daemonset/fluent-bit --tail 5` | records with a `kubernetes` block: Pod, Namespace, container, labels |
| 15 | `node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs` | the marker seen, the Pod deleted, its folder gone, `kubectl logs` NotFound, the marker still in the agent |
| 16 | `node toolkit/facts.js c19.p2` | |
| 17 | `node --test challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs` | passes |

In step 5 the `\|` is a plain `|` when you type it: the backslash only keeps this table in shape.

Why `*_kapra_*`: a Path of `/var/log/containers/*.log` would also match Fluent Bit's own log file, and an agent that prints what it reads would read what it prints, without end. The test refuses that.

`run.mjs` checks your guess is committed, counts the `kapra_*` folders in `/var/log/pods`, lists `daftar-report`'s files, checks one `daftar-api` link points into `/var/log/pods`, checks the agent has one ready Pod per node, sends `GET /?marker=c19-<random>` from inside one `daftar-api` Pod, waits up to 60 s for the marker in the agent's output, deletes that Pod (the Deployment makes a new one), waits up to 90 s for its folder to go (the kubelet cleans up once a minute), runs `kubectl logs` on the deleted Pod, and reads the agent's output again. It writes `results.md` and the facts `c19.p2.pod_log_dirs_kapra`, `c19.p2.report_log_files`, `c19.p2.report_restarts`, `c19.p2.agent_pods`, `c19.p2.agent_saw_marker`, `c19.p2.pod_folder_gone_after_delete`, `c19.p2.kubectl_logs_after_delete_ok`, `c19.p2.marker_in_agent_after_delete` and `c19.p2.prediction_marker_survives`.

Expect `kubectl_logs_after_delete_ok` false and `marker_in_agent_after_delete` true: the file went with the Pod, the copy did not.

Pulls: the Fluent Bit 5.1.3 image of chart 0.58.3. Sizes come with the reference run.

Commit `fluent-bit-values.yaml`, `results.md` and `facts.json`.

## Docker Desktop, WSL2 and Codespaces

`docker exec kc-c19-control-plane ...` works the same on all three, because the kind node is a container on the Docker you use. The `sh -c '...'` lines run the glob and the pipe inside the node, so they work the same from PowerShell, WSL2 and a Codespace terminal.
