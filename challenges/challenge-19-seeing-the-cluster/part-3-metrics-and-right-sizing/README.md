# Part 3: a metrics stack, and requests from your numbers

`daftar-api` asks for 500m of CPU and 512Mi of memory per copy, because somebody guessed. Those requests reserve part of your node whether the api uses it or not. You will measure what it really uses under load, size its requests from your numbers by chapter 19.5's rule, and prove the new sizes hold: no failed requests, no OOMKilled container.

## The idea

metrics-server answers "how much now": `kubectl top` every 15 seconds. A metrics stack answers "how much all evening": Prometheus scrapes the kubelet's cAdvisor and kube-state-metrics, keeps time series, and answers PromQL such as `max_over_time` of the working set; Grafana draws it. The rule: memory request and limit = the highest working set plus 25 percent, rounded up; CPU request = the 95th percentile rounded up to the next 10m; CPU limit = twice the CPU request.

Two paths, the same decision:

- **Full path**: kube-prometheus-stack 93.3.0 with `values-light.yaml`, so Prometheus and Grafana too.
- **Light path** (an 8 GB laptop, a slow one, or a 2-core Codespace): no stack; `run.mjs measure` samples `kubectl top` only.

Given: `values-light.yaml` (the file of chapter 19.4, with the fault: Prometheus has a retention but no `resources`), `deployment.yaml` (the starter sizes), `sizing.md` (headings only), `install-stack.mjs`, `run.mjs`, `test.mjs`.

## Steps

| Step | Command | What to look for |
|---|---|---|
| 1 | `node --test challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs` | fails: no Prometheus resources, empty `sizing.md` |
| 2 | full path: add `resources` under `prometheus.prometheusSpec` in `values-light.yaml` | requests `cpu: 200m, memory: 512Mi`, limits `cpu: "1", memory: 1Gi` (chapter 19.4) |
| 3 | `node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs` | the node container's memory before and after the install |
| 3 (light) | `node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs --light` | the node memory once; installs nothing |
| 4 | `kubectl -n monitoring get pods` | full path: every Pod Running |
| 5 | `node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs measure` | three minutes of load; highest working set, CPU 95th percentile, the sizes the rule gives |
| 6 | `node toolkit/facts.js c19.p3` | your `peak_working_set_mi`, `cpu_p95_m`, `recommended_mem_mi`, `recommended_cpu_m` |
| 7 | full path, during step 5: `kubectl -n monitoring port-forward svc/kps-grafana 3000:80` | open `http://localhost:3000` |
| 8 | `kubectl -n monitoring get secret kps-grafana -o jsonpath='{.data.admin-password}' \| base64 -d` | the password for `admin`; do not write it into any file |
| 9 | Grafana: Kubernetes / Compute Resources / Pod, one `daftar-api` Pod | highest Memory Usage (WSS), highest CPU Usage, the request in Memory Quota: into `sizing.md` |
| 10 | edit `deployment.yaml` and `sizing.md` | the four sizes from the rule; what you measured, the rule, the new values |
| 11 | `kubectl --context kind-kc-c19 apply -f challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/deployment.yaml` | |
| 12 | `kubectl rollout status deployment/daftar-api -n kapra` | |
| 13 | `node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs verify` | failed requests 0, OOMKilled 0, the share of the node reserved before and after |
| 14 | `node toolkit/facts.js c19.p3` | |
| 15 | `node --test challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs` | passes |

In step 8 the `\|` is a plain `|` when you type it. For a quick look at Prometheus itself: `node challenges/challenge-19-seeing-the-cluster/tools/promql.mjs peak` (also `cpu` and `request`).

`install-stack.mjs` records `c19.p3.path` and `c19.p3.node_mem_before_mb`, and on the full path `c19.p3.node_mem_after_mb` and `c19.p3.prometheus_ready`; it stops before installing if Prometheus has no requests and limits. `run.mjs measure` runs the toolkit's `load.js` in a Pod (`c19-load`, from a ConfigMap of the same name) against `http://daftar-api.kapra.svc:8080/burn?ms=20` at 20 requests a second for 180 s, samples `kubectl top` every 15 s, on the full path asks Prometheus for `max_over_time` of the working set over 4 minutes, then deletes the load Pod and its ConfigMap. It writes `c19.p3.samples`, `c19.p3.peak_working_set_mi`, `c19.p3.cpu_p95_m`, `c19.p3.prom_peak_working_set_mi` (full path), `c19.p3.failed_requests_before`, `c19.p3.recommended_mem_mi` and `c19.p3.recommended_cpu_m`. `run.mjs verify` runs the same load against the live sizes and writes `c19.p3.failed_requests_after`, `c19.p3.oomkilled_after` and the four `c19.p3.*_request_share_*_pct` facts. Each mode writes its section of `results.md`.

The test checks: (full path) Prometheus has requests, limits and a retention of 12h or less; `deployment.yaml` has memory request = limit, between `recommended_mem_mi` and `ceil(peak x 1.5)`, a CPU request between `recommended_cpu_m` and `recommended_cpu_m + 50`, and a CPU limit twice the request; the live Deployment matches the file; no failed requests and no OOMKilled container after; `sizing.md` names the new memory value.

If `failed_requests_after` or `oomkilled_after` is not zero, your peak was too low: measure again.

Pulls: the load Pod image `node:24.11.1-alpine3.22`, and on the full path the kube-prometheus-stack 93.3.0 images. Sizes come with the reference run, and the node memory figures this part records are the real cost of the stack on your machine.

Commit `values-light.yaml`, `deployment.yaml`, `sizing.md`, `results.md` and `facts.json`. Then delete the cluster: `node toolkit/cluster.mjs delete kc-c19`.

## Docker Desktop, WSL2 and Codespaces

| Where | What is different |
|---|---|
| Docker Desktop | `docker stats` measures the node container inside Docker Desktop's virtual machine; Grafana at `http://localhost:3000` as usual |
| WSL2 Docker Engine | `docker stats` measures inside WSL2. In PowerShell, read the password with `[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl -n monitoring get secret kps-grafana -o jsonpath='{.data.admin-password}')))` |
| Codespace | take the light path unless your figures say the full one fits; open port 3000 from the Ports tab |
