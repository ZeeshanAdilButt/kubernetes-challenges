# Lab 22.3: right-size and autoscale

The sale rush at 9 pm brings several times more visitors than lunch, and right now no Pod of daftar-api runs at all: a teammate copied the requests from the old server's spec sheet, so every Pod asks for more than any node has and waits in Pending. Requests that are too big waste a cluster; requests that are too small get Pods killed. Chapter 22.3 is the full text.

## The task

Size daftar-api from what it really uses, then let the cluster add copies when the rush comes. Guessing is not allowed: you measure first, and you turn the numbers into requests with a rule you can state. This is a course rule, the same one chapter 19.5 uses, not a Kubernetes default:

- **Memory request and limit:** the highest working set plus 25 percent, rounded up to a whole Mi, the same for both.
- **CPU request:** the 95th percentile of CPU under load, rounded up to the next 10m. **CPU limit:** twice the request.
- Never below 50m of CPU or 128Mi of memory.

You are done when all of this is true:

- Every Pod of daftar-api runs, and none is Pending.
- The requests and limits follow the rule, from numbers you measured, not from the sheet.
- A HorizontalPodAutoscaler for daftar-api keeps a floor and a ceiling that fit the nodes, and aims at 60 percent of the CPU request.
- It waits 600 seconds before it scales down, so a second rush does not start on too few Pods.
- On kind, a rush of load scales daftar-api above its floor with 0 failed requests, 0 restarts and no OOMKilled container.

The ideas come from chapters 7.2 (requests, limits and what happens at a limit), 7.3 (why a Pod is Pending) and 7.4 (the HPA, its formula and its scale-down window), with the Deployment from chapter 3.4.

## What it uses

- Cluster `kc-c22`, one node, context `kind-kc-c22`, deleted and created again at the start. Every script runs the context guard first.
- Image `daftar-api:1.0.0`, loaded into the cluster. metrics-server v0.9.1, from the release manifest kept in `metrics-server/components-v0.9.1.yaml`, pulled inside the node.
- `deployment.yaml` (the starter, you edit its resources), `service.yaml` (given), and `hpa.yaml`, which you write in this folder.
- Every Pod the scripts create sets requests and limits, so your laptop is not filled by accident. Objects carry the label `kc.lab: "22.3"` and live in `default`.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c22
node toolkit/cluster.mjs create kc-c22
kubectl config current-context
kind load docker-image daftar-api:1.0.0 --name kc-c22
```

If `daftar-api:1.0.0` is no longer on your laptop, build it first with `docker build -t daftar-api:1.0.0 apps/daftar-api`. Run the test, apply the starter and read why its Pods do not start:

```bash
node --test challenges/lab-22-3-right-size-and-autoscale/test.mjs
kubectl --context kind-kc-c22 apply -f challenges/lab-22-3-right-size-and-autoscale/deployment.yaml -f challenges/lab-22-3-right-size-and-autoscale/service.yaml
kubectl get pods -l app=daftar-api
kubectl describe pod -l app=daftar-api
```

Install metrics-server (the script adds `--kubelet-insecure-tls`, which kind needs and only for testing) and measure. `measure.mjs` runs one copy of daftar-api with roomy limits under steady load (10 requests a second for 180 s, from a Pod in the cluster), reads `kubectl top` every 15 seconds and prints the highest working set and the 95th percentile of CPU:

```bash
node challenges/lab-22-3-right-size-and-autoscale/install-metrics-server.mjs
kubectl top nodes
node challenges/lab-22-3-right-size-and-autoscale/measure.mjs
node toolkit/facts.js l22.3
```

Apply the rule to your two numbers and write them into `deployment.yaml`. Write `hpa.yaml`: an `autoscaling/v2` HPA named `daftar-api` with a floor of 2, a ceiling of 6, a CPU target of 60 percent and a scale-down window of 600 seconds. One node holds 6 small copies on a laptop. Apply both, watch the HPA in a second terminal, and run the rush:

```bash
kubectl --context kind-kc-c22 apply -f challenges/lab-22-3-right-size-and-autoscale/deployment.yaml -f challenges/lab-22-3-right-size-and-autoscale/hpa.yaml
kubectl get pods -l app=daftar-api
kubectl get hpa daftar-api --watch
node challenges/lab-22-3-right-size-and-autoscale/run.mjs
```

The rush sends two and a half times the measuring load (25 a second for 240 s) to the Service from a Pod inside the cluster, while `run.mjs` samples the HPA every 5 seconds. One minute after the load ends, it reads the replicas once more: with a window of 600 seconds they should still be at the peak. Then:

```bash
node toolkit/facts.js l22.3
node --test challenges/lab-22-3-right-size-and-autoscale/test.mjs
git add challenges/lab-22-3-right-size-and-autoscale facts.json
git commit -m "Lab 22.3: right-size and autoscale"
git push
```

The test checks your file against your own measured numbers, so a value copied from someone else fails it. It also reads the rush facts: replicas above the floor, no failed request, no restart, no OOMKilled container. To check only your files, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-22-3-right-size-and-autoscale/test.mjs` (it still needs your `l22.3.measured_*` facts).

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | The node's memory is the memory you gave Docker Desktop. The load runs inside the cluster, so no load balancer is needed. |
| Linux, or Docker Engine in WSL2 | The same commands. In WSL2, run every command inside WSL2. |
| GitHub Codespace | The same commands. On a 2-core machine the measured CPU is higher; size from your own numbers, which is what the test checks. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` from a script | Run `kubectl config use-context kind-kc-c22`, or create the cluster again. |
| Pods stay `Pending` after your change | Read `kubectl describe pod`. A request is still above the node's allocatable, or the old Pods are still there. |
| `kubectl top` says the Metrics API is not available | metrics-server is not ready yet. Wait a minute after the install script, then try again. |
| The HPA shows `cpu: <unknown>/60%` | Read `kubectl describe hpa daftar-api`. Most often the container has no CPU request, or metrics-server is not ready. |
| The test says your memory does not follow the rule | Compare with `node toolkit/facts.js l22.3` (it prints every fact of this lab, the two `measured_` ones among them). Request and limit must be equal, the peak plus 25 percent. |
| The HPA stays at 2 during the rush | The CPU request is far above the measured use, so the percentage stays low. Size it from your own 95th percentile. |
| A container is `OOMKilled` | The memory limit is below what the Pod needs. Measure again and check the rounding. |
| `ImagePullBackOff` for daftar-api | The image is not in the new cluster. Run the `kind load docker-image` command again. |

## Cleanup

The next lab deletes `kc-c22`. To stop here: `node toolkit/cluster.mjs delete kc-c22`.
