# Part 1: read the cluster three ways

Something in `kapra` is unwell, and a list of forty Pods will not tell you what. You will name the Pod that keeps restarting and the Pod that never starts, with the event reason behind each, from evidence, then see the same answers in k9s (read-only) and in Headlamp, installed with a read-only token instead of the chart's default `cluster-admin`.

## The idea

kubectl's own formats shorten the list: `--sort-by` puts the most restarts last, `--field-selector` keeps only Pending Pods, custom-columns print only what you ask, and `kubectl events --types Warning` gives the reasons. A UI shows the same objects as a live view, and can do what its identity can do. The Headlamp chart binds its ServiceAccount to `cluster-admin` by default; bind it to `view`, and log in as `viewer`, which can read Pods but not delete them, and cannot read Secrets.

Given: `answers.json` (four empty answers), `headlamp-values.yaml` (the fault: `clusterRoleName: cluster-admin`), `viewer.yaml` (correct: ServiceAccount `viewer` in `headlamp`, ClusterRoleBinding `headlamp-viewer` to `view`, and the Namespace), `run.mjs`, `test.mjs`.

## Steps

Run `tools/setup.mjs` first (see the challenge README).

| Step | Command | What to look for |
|---|---|---|
| 1 | `node --test challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs` | fails: empty answers, `cluster-admin` |
| 2 | `kubectl get pods -n kapra --sort-by='.status.containerStatuses[0].restartCount'` | the `daftar-report` Pod sorts last |
| 3 | `kubectl get pods -n kapra -l app=daftar-batch` | the `daftar-batch` Pod, Pending. Use this one for your answer. On a node with 2 CPUs a `daftar-api` Pod is Pending too, so name the Pod by its label |
| 4 | `kubectl get pods -n kapra -o custom-columns='POD:.metadata.name,PHASE:.status.phase,RESTARTS:.status.containerStatuses[0].restartCount'` | names, phases, restarts |
| 5 | `kubectl events -n kapra --types Warning` | the two reasons; write the four answers into `answers.json` |
| 6 | `k9s --context kind-kc-c19 --readonly -n kapra` | `:pod`, `/daftar`, then `d`, `l`, `p` on `daftar-report`; leave with `:quit` |
| 7 | edit `headlamp-values.yaml` | `clusterRoleName: view` |
| 8 | `helm repo add headlamp https://kubernetes-sigs.github.io/headlamp/` | |
| 9 | `helm repo update` | |
| 10 | `helm --kube-context kind-kc-c19 install headlamp headlamp/headlamp --version 0.46.0 -n headlamp --create-namespace -f challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml --wait` | |
| 11 | `kubectl --context kind-kc-c19 apply -f challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/viewer.yaml` | |
| 12 | `kubectl auth can-i delete pods -n kapra --as=system:serviceaccount:headlamp:viewer` | `no` |
| 13 | `kubectl --context kind-kc-c19 create token viewer -n headlamp --duration 1h` | a token that expires in an hour; paste it into Headlamp, never into a file |
| 14 | `kubectl -n headlamp port-forward svc/headlamp 8080:80` | open `http://localhost:8080`, Workloads, then Pods in `kapra`; a delete is refused; stop with Ctrl+C |
| 15 | `node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs` | one line per check, `answers correct: 4 of 4` |
| 16 | `node toolkit/facts.js c19.p1` | |
| 17 | `node --test challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs` | passes |

If you installed Headlamp before fixing the values: `helm --kube-context kind-kc-c19 upgrade headlamp headlamp/headlamp --version 0.46.0 -n headlamp -f challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml --wait`.

`run.mjs` checks `k9s version` (v0.51.0 or newer), the Headlamp release (deployed, chart 0.46.0), the ClusterRole the chart's ClusterRoleBinding gives Headlamp's own ServiceAccount, what `viewer` may do (`list pods`, `delete pods`, `get secrets` in `kapra`), the restart count of `daftar-report`, and each answer against the cluster. It writes `results.md` and the facts `c19.p1.k9s_version`, `c19.p1.headlamp_chart_version`, `c19.p1.headlamp_cluster_role`, `c19.p1.viewer_can_list_pods`, `c19.p1.viewer_can_delete_pods`, `c19.p1.viewer_can_get_secrets`, `c19.p1.report_restarts`, `c19.p1.answers_correct` and `c19.p1.answers_total`.

The test checks your files without a cluster (`KC_FILES_ONLY=1`), and with a cluster: every answer matches `kind-kc-c19`, the chart's binding points to `view`, `viewer` can list but not delete Pods, and the facts say 4 of 4.

Pulls: the Headlamp image of chart 0.46.0 (inside the cluster) and k9s on your laptop. Sizes come with the reference run.

Commit `answers.json`, `headlamp-values.yaml`, `results.md` and `facts.json`.

## Docker Desktop, WSL2 and Codespaces

| Where | Headlamp at `http://localhost:8080` |
|---|---|
| Docker Desktop | works as usual |
| WSL2 Docker Engine | usually works from a Windows browser; else add `--address 0.0.0.0` to the port-forward and use the WSL2 address |
| Codespace | open port 8080 from the Ports tab; k9s is in the dev container |
