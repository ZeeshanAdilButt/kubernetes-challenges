# Challenge 11 part 2: upgrade by replacement

A Kubernetes minor version gets about fourteen months of patches, and a new one arrives about three times a year, so a cluster left alone for a year falls out of support (chapter 12.3). One safe way up is to build a new cluster on the newer version beside the old one, check every manifest against it, move the traffic, and keep the old cluster as the way back until you trust the new one. Here you move daftar-api from `kc-c11` on 1.36.4 to `kc-c11b` on 1.37.0 under load. The goal is 0 failed requests in the move.

## The idea

kind has no upgrade command, so replacement is the only way here, and many teams move between versions the same way. Three things make it safe: a written plan made before you touch anything, a check that the new API server serves every `apiVersion` your files use (removed APIs fail the apply, not the upgrade), and a smoke test of the new cluster before any traffic goes there. `run.mjs` plays the part of the DNS name or cloud load balancer a real team would switch: a small front on your laptop that forwards each request to the old cluster, then to the new one.

## What you need

- `kc-c11` from part 1, still running, with the fixed app of part 1.
- cloud-provider-kind v0.12.0 still running: one process serves both clusters, because it watches every kind cluster on your machine.
- Memory: two clusters of three nodes run together, six node containers. Multiply your `c0.p2.node_mem_mb` by six. If that does not fit the memory you gave Docker, create `kc-c11b` with `--nodes 1`; nothing in this part depends on its node count. Delete both clusters at the end.
- kubectl 1.37 (from chapter 2.3). A 1.38 client is outside the supported skew of the 1.36 server.

## Files

| File | What it is |
|---|---|
| `app/deployment.yaml` | the fixed Deployment of part 1 (readiness, preStop 5, grace 15, spread, resources) |
| `app/service.yaml` | the LoadBalancer Service of part 1 |
| `app/pdb.yaml` | the budget a teammate wrote with an old header from a runbook on a newer body: fix its `apiVersion` |
| `runbook.md` | your plan: fill in every `____` and commit it before `kc-c11b` exists |
| `check-apis.mjs` | `node check-apis.mjs <context>`: served or NOT SERVED for every document in `app/` |
| `run.mjs` | the versions, the smoke test, the move through the front |
| `test.mjs` | checks your files, your facts and which clusters are left |

## Steps

Every kubectl command in this part names its cluster with `--context`.

| Step | Command | What you should see |
|---|---|---|
| 1 | `P2=challenges/challenge-11-operations/part-2-upgrade-by-replacement` | (PowerShell: `$P2 = "challenges/challenge-11-operations/part-2-upgrade-by-replacement"`) |
| 2 | `kubectl --context kind-kc-c11 get nodes` | three nodes, `v1.36.4` |
| 3 | `kubectl version --context kind-kc-c11` | your client version and the server, 1.36.4 |
| 4 | `node --test $P2/test.mjs` | fails: the plan is empty and `app/pdb.yaml` is wrong |
| 5 | fill in `runbook.md` | support dates from chapter 12.3, your kubectl version, one line per step |
| 6 | `git add $P2/runbook.md` and `git commit -m "Challenge 11 part 2: my upgrade plan"` | the plan is committed first |
| 7 | `node toolkit/cluster.mjs create kc-c11b --nodes 3` | the pinned 1.37.0 image; `--nodes 1` on a small laptop or a Codespace |
| 8 | `kind load docker-image daftar-api:1.0.0 --name kc-c11b` | |
| 9 | `kubectl --context kind-kc-c11b get nodes` | every node `v1.37.0` |
| 10 | `node $P2/check-apis.mjs kind-kc-c11b` | `served` for the Deployment and the Service, `NOT SERVED   policy/v1beta1   PodDisruptionBudget   pdb.yaml`, exit 1 |
| 11 | change `app/pdb.yaml` to `apiVersion: policy/v1`, keep the rest | |
| 12 | `node $P2/check-apis.mjs kind-kc-c11b` | every line `served`, exit 0 |
| 13 | `kubectl --context kind-kc-c11b apply -f $P2/app/` | |
| 14 | `kubectl --context kind-kc-c11b rollout status deployment/daftar-api` | |
| 15 | `kubectl --context kind-kc-c11b get service daftar-api` | an EXTERNAL-IP from cloud-provider-kind |
| 16 | `node $P2/run.mjs` | both versions, `smoke test of the new cluster: 200 requests, failed 0`, the front, the switch, the `move:` line |
| 17 | `kubectl --context kind-kc-c11 get pods -l app=daftar-api` | the old cluster still serves: it is your way back |
| 18 | `node toolkit/cluster.mjs delete kc-c11` | only when you trust the new cluster |
| 19 | `kubectl config get-contexts` | only `kind-kc-c11b` of this challenge is left |
| 20 | `node toolkit/facts.js c11.p2` | |
| 21 | `node --test $P2/test.mjs` | passes (run it while `kc-c11b` still exists) |

Then the closing block of the chapter:

```bash
node --test challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs
node --test challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs
node toolkit/cluster.mjs delete kc-c11b
git add challenges/challenge-11-operations facts.json
git commit -m "Challenge 11: drain safely, upgrade by replacement"
git push
```

## What the scripts measure

`check-apis.mjs` writes `c11.p2.apis_checked_context`, `c11.p2.apis_checked_count`, `c11.p2.apis_not_served_count` and `c11.p2.apis_server_version`. It refuses a context that does not start with `kind-kc-c11` or is not in your kubeconfig.

`run.mjs` needs both contexts and 3 Ready daftar-api Pods in each. It writes `c11.p2.old_server_version`, `new_server_version`, `old_server_minor`, `new_server_minor`, `kubectl_client_version`, `kubectl_client_minor`, `smoke_requests`, `smoke_failed`, and for the move `move_total_requests`, `move_failed_requests`, `move_refused_requests`, `move_reset_requests`, `move_timeout_requests`, `move_http5xx_requests`, `move_requests_old`, `move_requests_new`. The load is the one of part 1, through the front on `127.0.0.1`: 10 s to the old cluster, then 10 s to the new one. A request already on its way finishes on the cluster it started on. If the smoke test fails a request, the script stops before any traffic moves.

The test's live check runs `kind get clusters`: it fails while `kc-c11` exists, passes with only `kc-c11b`, and is skipped when neither is left (`no clusters left: live check skipped, facts checked`).

## What is different on Docker Desktop, WSL2 and Codespaces

- **Docker Desktop (macOS, Windows):** cloud-provider-kind maps a `localhost` port per LoadBalancer Service, per cluster, and the scripts find each. Six node containers share the Docker Desktop memory setting: raise it or use `--nodes 1` for `kc-c11b`.
- **Docker Engine in WSL2:** everything inside WSL2, `sudo cloud-provider-kind` included.
- **Linux:** `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512` for two three-node clusters.
- **Codespaces:** create `kc-c11b` with `--nodes 1`. Stop the codespace when you finish.
- **Containerd image store on Docker Desktop:** if `kind load docker-image` fails, use the `kind load image-archive` fallback of challenge 1 for both clusters.

## Safety

Every script names its context and refuses any context that does not start with `kind-kc-c11`. Cleanup deletes only `kc-c11` and `kc-c11b`; `daftar-api:1.0.0` and both node images stay on your laptop. Never `docker system prune`.
