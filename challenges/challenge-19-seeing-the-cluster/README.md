# Challenge 19: seeing the cluster

A cluster with forty Pods and one terminal hides the two that matter. This challenge gives you a small copy of that evening on your own one-node kind cluster, and three ways to see it: the objects (kubectl, k9s, Headlamp), the log files on the node (and an agent that keeps them), and the numbers over time (metrics-server, Prometheus, Grafana). You end with answers a test checks against your live cluster, a Headlamp you can share safely, a log agent that reads the right files, and a `deployment.yaml` sized from your own numbers.

Chapter 19.6 walks through it. Plan about 100 minutes: part 1 about 30, part 2 about 25, part 3 about 45. The parts share one cluster, so do them in order.

## What you need

- The setup of challenge 0 (`node toolkit/check-setup.mjs` prints no `FAIL`) and Helm v4.3.2 from challenge 9.
- **k9s v0.51.0 or newer**: `brew install derailed/k9s/k9s` (macOS), `winget install k9s`, `scoop install k9s` or `choco install k9s` (Windows), or the archive from `https://github.com/derailed/k9s/releases/tag/v0.51.0` on your PATH. In a Codespace the dev container has it. Check with `k9s version` and `helm version`.

What it pulls: the k9s archive on your laptop; inside the cluster the metrics-server v0.9.1 image, the Headlamp chart 0.46.0 images, the Fluent Bit chart 0.58.3 image (Fluent Bit 5.1.3), the load Pod image `node:24.11.1-alpine3.22`, and on the full path of part 3 the kube-prometheus-stack 93.3.0 images (Prometheus, the operator, kube-state-metrics, Grafana). Sizes are measured in the reference run and added then.

## Start

```bash
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c19
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c19
node challenges/challenge-19-seeing-the-cluster/tools/setup.mjs
```

The context line must print `kind-kc-c19`. `tools/setup.mjs` checks the context, installs metrics-server v0.9.1 with `--kubelet-insecure-tls` (kind's kubelet has a self-signed certificate: for testing only), applies `apps.yaml` and waits for daftar-api and for `kubectl top nodes`.

`apps.yaml` makes the Namespace `kapra` with three Deployments: `daftar-api` (two healthy copies behind a Service on port 8080), `daftar-report` (keeps restarting) and `daftar-batch` (never starts). Every object carries the label `kc.challenge: "19"`, and every container sets requests and limits.

| Part | Folder | You fix |
|---|---|---|
| 1 | `part-1-read-the-cluster-three-ways/` | `answers.json`, and `clusterRoleName: view` in `headlamp-values.yaml` |
| 2 | `part-2-logs-on-the-node/` | `prediction.json` (committed first), and the tail `Path` in `fluent-bit-values.yaml` |
| 3 | `part-3-metrics-and-right-sizing/` | Prometheus `resources` in `values-light.yaml` (full path), the sizes in `deployment.yaml`, and `sizing.md` |

Shared tools: `tools/setup.mjs` (above) and `tools/promql.mjs peak|cpu|request`, which port-forwards `svc/kps-prometheus` and prints Prometheus's JSON reply to one of the three queries of chapter 19.4 (full path of part 3 only).

## Safety

- Every script calls the context guard first and stops unless the context is `kind-kc-c19`. k9s, Helm and Headlamp's desktop app read the same kubeconfig: pass `--context kind-kc-c19` to k9s and check the context before you run Helm by hand.
- k9s starts with `--readonly`. Headlamp's chart is bound to `view`, never `cluster-admin`, and you log in with a token for the read-only ServiceAccount `viewer`.
- The only objects a script deletes are one `daftar-api` Pod in part 2 (the Deployment replaces it) and the load Pod `c19-load` and its ConfigMap in part 3. Nothing is deleted across all Namespaces, and nothing runs `docker system prune`.
- No LoadBalancer and no cloud-provider-kind: every browser view goes through `kubectl port-forward`.

## Docker Desktop, WSL2 and Codespaces

| Where | What is different |
|---|---|
| Docker Desktop | Open `http://localhost:8080` (Headlamp) and `http://localhost:3000` (Grafana) as usual. `docker stats` measures the node container inside Docker Desktop's virtual machine. |
| WSL2 Docker Engine | A Windows browser reaches WSL2's `localhost` in most setups; if not, add `--address 0.0.0.0` to the port-forward and use the WSL2 address. In PowerShell, read the Grafana password with `[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl -n monitoring get secret kps-grafana -o jsonpath='{.data.admin-password}')))`. |
| Codespace | Open forwarded ports from the Ports tab. A 2-core Codespace is too small for the full lab. The lab needs 3 or more CPUs for `tools/setup.mjs` to finish cleanly, and 4 CPUs for the full path of part 3 (the Prometheus stack). On 2 CPUs the second `daftar-api` copy stays Pending, because the two copies ask for 1 CPU between them and the node has little left. That is not a mistake of yours. `tools/setup.mjs` still ends well (one ready copy is enough), and you take the light path of part 3. |

`docker exec kc-c19-control-plane ...` works on every path, because the node is a container on the same Docker.

## Clean up

Run the three tests once more (parts 1 and 2 read the live cluster), commit, then delete the cluster:

```bash
git add challenges/challenge-19-seeing-the-cluster facts.json
git commit -m "Challenge 19: seeing the cluster"
node toolkit/cluster.mjs delete kc-c19
```

To remove the image too: `docker image rm daftar-api:1.0.0` (only if no later challenge needs it yet).
