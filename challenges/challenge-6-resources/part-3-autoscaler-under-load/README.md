# Challenge 6 part 3: the autoscaler under load

In chapter 7.4 Bilal scaled the api by hand at lunch, too late. An HorizontalPodAutoscaler does it for you, but only when it can see: it needs metrics from metrics-server and a CPU request to take a percentage of. Here you meet both failures on your own cluster, fix them, load the api from inside the cluster, and measure how fast the HPA adds Pods and how slowly it removes them.

## The idea

The HPA reads each Pod's CPU use from the Metrics API, which metrics-server provides and a fresh kind cluster does not run. It divides that use by the container's CPU request, so with no request the percentage is not defined and the HPA does nothing. With both, it works out `desiredReplicas = ceil(currentReplicas * current / target)`, stays within `minReplicas` and `maxReplicas`, adds Pods within seconds and removes them only after the default 300 second scale-down window.

## Files

| File | What it is |
|---|---|
| `deployment.yaml` | you edit it: Deployment `daftar-api`, 1 replica, memory request and limit 256Mi. Starter: no CPU request and no CPU limit |
| `service.yaml` | ClusterIP Service `daftar-api`, port 8080 |
| `hpa.yaml` | do not edit: `autoscaling/v2`, `minReplicas: 1`, `maxReplicas: 5`, CPU `averageUtilization: 50`, no `behavior` |
| `metrics-server/components-v0.9.1.yaml` | the metrics-server v0.9.1 release manifest, in a subfolder so `kubectl apply -f <this folder>/` does not apply it |
| `install-metrics-server.mjs` | applies that manifest, adds `--kubelet-insecure-tls`, waits until `kubectl top nodes` answers |
| `run.mjs` | loads the api from a Pod inside the cluster and samples the HPA every 5 s; writes the `c6.p3` facts; `--record` also writes `results.md` and `chart.svg` |
| `test.mjs` | checks your file and `hpa.yaml` (no cluster needed) and your facts |

This part pulls one new image inside the cluster, `registry.k8s.io/metrics-server/metrics-server:v0.9.1` (size measured in the reference run). The load Pod uses `daftar-api:1.0.0` and the toolkit's `load.js` from a ConfigMap, so nothing else is downloaded.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node toolkit/cluster.mjs delete kc-c6` | the three-node cluster of part 2 is deleted |
| 2 | `node toolkit/cluster.mjs create kc-c6` | one node, `is Ready` |
| 3 | `kind load docker-image daftar-api:1.0.0 --name kc-c6` | the image is loaded |
| 4 | `node --test challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs` | fails: the container has no CPU request, so the HPA has nothing to take a percentage of |
| 5 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-3-autoscaler-under-load/` | the Deployment, the Service and the HPA are created |
| 6 | `kubectl get hpa daftar-api` | TARGETS `cpu: <unknown>/50%` |
| 7 | `kubectl top pods` | `error: Metrics API not available` |
| 8 | `node challenges/challenge-6-resources/part-3-autoscaler-under-load/install-metrics-server.mjs` | `added --kubelet-insecure-tls`, then `kubectl top nodes answered after <n> s` |
| 9 | `kubectl top pods` | a CPU and memory line for the api (give it a minute) |
| 10 | `kubectl describe hpa daftar-api` | `FailedGetResourceMetric`: `failed to get cpu utilization: missing request for cpu in container daftar-api ...` |
| 11 | edit `deployment.yaml` | give the container a CPU request and a CPU limit, with the shape of chapter 7.2; keep the memory values; do not change `hpa.yaml`. Stuck? Open the hint in chapter 7.7 part 3 |
| 12 | `kubectl --context kind-kc-c6 apply -f challenges/challenge-6-resources/part-3-autoscaler-under-load/deployment.yaml`, then `kubectl rollout status deployment/daftar-api`, then repeat `kubectl top pods` until it shows a CPU number for the new Pod (about a minute) | `deployment.apps/daftar-api configured`, then a CPU and memory line for the new Pod |
| 13 | second terminal: `kubectl get hpa daftar-api --watch` | one line each time the HPA changes |
| 14 | `node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record` | one sample line every 5 s for about 3 minutes of load and up to 7 minutes after |
| 15 | `node toolkit/facts.js c6.p3` | your `c6.p3` facts |
| 16 | `node --test challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs` | passes |

Check one round by hand with your `desiredReplicas` function from chapter 7.6: take a line from the watch, with its replicas and percentage, a target of 50, a minimum of 1 and a maximum of 5. The two may differ by a round, because the HPA sees a value a few seconds older than your watch line.

## What run.mjs does and records

It stops first if metrics-server is not ready (`error: Metrics API not available`) or the container has no CPU request (`missing request for cpu`), the two failures of chapter 7.4. Then it makes the ConfigMap `load-script` from `toolkit/load.js` and the Pod `load` (requests cpu 100m memory 64Mi, limits cpu 500m memory 128Mi), which runs `node /load/load.js http://daftar-api:8080/burn?ms=50 --rate 10 --seconds 180`. Every 5 s it reads the HPA's current replicas and CPU percent. When the load Pod ends it deletes it and keeps reading until the replicas are back at 1, or for at most 420 s.

Facts: `c6.p3.cpu_request_m`, `c6.p3.target_percent` (50), `c6.p3.first_scale_up_s` (seconds from the load start to the first sample above 1 replica, or null), `c6.p3.max_replicas`, `c6.p3.peak_cpu_percent`, `c6.p3.scale_down_s` (seconds from the load end to the first sample back at 1, or null when 420 s passed) and `c6.p3.samples` (`{ t_s, replicas, cpu_percent }` every 5 s).

The test does not require `scale_down_s`: the documented scale-down window is 300 s, and a few more samples and the HPA's own sync period add to it, so a run whose wait ended first still passes. Record what your cluster really did.

## Docker Desktop, WSL2 and Codespaces

> metrics-server needs `--kubelet-insecure-tls` on every path, because kind's kubelets have no certificate signed by the cluster. The install script adds it. Never copy that flag to a real cluster. The load runs inside the cluster, so no port is published on any path. CPU percentages depend on the cores Docker gives the node: on a 2-core Codespace the api may reach its CPU limit sooner.

## If it does not work

| You see | Do this |
|---|---|
| `error: Metrics API not available` two minutes after the install | `kubectl -n kube-system get pods`; if the metrics-server logs mention x509, run the install script again |
| The HPA still shows `<unknown>` with metrics-server running | the container has no CPU request: read `kubectl describe hpa daftar-api` and fix `deployment.yaml` |
| The HPA never goes above 1 Pod | check the load Pod runs with `kubectl get pods`, and that `hpa.yaml` still targets 50 percent |

Commit your `deployment.yaml`, `results.md`, `chart.svg` and `facts.json`. Then delete the cluster: `node toolkit/cluster.mjs delete kc-c6`.
