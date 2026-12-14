# Challenge 3, part 1: a Service for each, and DNS

The api held the address of one database Pod, the Pod was replaced at night, and the shop showed no products. Nothing crashed and nothing warned anyone. This part gives `daftar-api` and Postgres a Service each, so the api finds the database by a name whose address stays, and measures what happens when Pods are replaced under it.

## The idea

A Service gives a set of Pods one name and one cluster IP, and finds them with a selector. The cluster keeps the matching Pods in EndpointSlices, and only ready ones get traffic. DNS names each Service: `name` inside its namespace, `name.namespace` (or `name.namespace.svc.cluster.local`) from elsewhere.

You get `namespace.yaml` (the namespace `kapra` and the toolkit's LimitRange `kc-defaults`), `postgres.yaml` (one Postgres Pod), `api-deployment.yaml` (two `daftar-api` Pods whose `DB_URL` names the host `postgres`) and two starter Service files with an empty `spec`. Those two are yours to write:

- `api-service.yaml`: selector `app: daftar-api`, one port 80 with `targetPort: http`.
- `postgres-service.yaml`: called `postgres`, because that is the host in `DB_URL`; read the Pod template labels and the container port's name in `postgres.yaml`; port 5432.

The password `kapra-dev-only` in `postgres.yaml` and `DB_URL` is a made-up value for a throwaway cluster, in plain text on purpose: module 5 is about exactly that.

## Before part 1: the cluster

From the root of your repository:

```bash
node toolkit/cluster.mjs create kc-c3
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c3
```

The second command must print `kind-kc-c3`. The cluster pulls `postgres:18.6-alpine` and `busybox:1.37.0` the first time; their sizes are measured in the reference run.

## Steps

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs` | Fails on purpose: the Service files are empty. |
| 2 | `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/namespace.yaml` | The namespace `kapra` and its LimitRange. |
| 3 | `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/postgres.yaml` and `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/api-deployment.yaml` | One database Pod and two api Pods. |
| 4 | Write both Service files, then `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml -f challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml` | Two Services. |
| 5 | `kubectl get service -n kapra` | Each with a cluster IP starting `10.96`. |
| 6 | `kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api` | Two Pod addresses on port 8080. |
| 7 | The three lookups below | Two names found, one not. |
| 8 | `kubectl get pods -n kapra -o wide` | The Pod addresses are not the Service addresses. |
| 9 | `node challenges/challenge-3-services/part-1-service-and-dns/run.mjs` | Measures and writes the `c3.p1` facts. About three minutes. |
| 10 | `node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs` | Passes. |

```bash
kubectl --context kind-kc-c3 run dns-test -n kapra --rm -it --restart=Never --image=busybox:1.37.0 -- nslookup postgres
kubectl --context kind-kc-c3 run dns-test --rm -it --restart=Never --image=busybox:1.37.0 -- nslookup postgres
kubectl --context kind-kc-c3 run dns-test --rm -it --restart=Never --image=busybox:1.37.0 -- nslookup postgres.kapra.svc.cluster.local
```

The throwaway Pod may end in `Error` even when the answer is right. busybox's `nslookup` tries every search domain, prints the answer for the one that exists and `NXDOMAIN` for the others, and exits 1 if any of them failed. Read the `Address:` line, not the exit status.

`run.mjs` applies the five files again (no change if you already did), waits for both Deployments, counts the ready endpoints, deletes one api Pod three times and times how long the EndpointSlice takes to show 2 ready endpoints without the old address, repeats the three lookups from throwaway Pods it deletes, and calls `GET /items` through `kubectl port-forward service/daftar-api`. It prints:

```text
api endpoints: 2   postgres endpoints: 1
deleted an api Pod 3 times: cluster IP kept yes, Pod IP changed yes
endpoint update (median of 3): <n> s
dns: same namespace short yes, other namespace short no, other namespace full yes
GET /items through port-forward: 200
```

## Facts

| Name | Goal |
|---|---|
| `c3.p1.api_endpoints_count` | 2 |
| `c3.p1.postgres_endpoints_count` | 1 |
| `c3.p1.api_cluster_ip` | recorded |
| `c3.p1.cluster_ip_kept_after_pod_delete` | `true` |
| `c3.p1.pod_ip_changed_after_delete` | `true` |
| `c3.p1.endpoint_update_s` | above 0, the median of three: only a run can give it |
| `c3.p1.dns_same_ns_short_ok` | `true` |
| `c3.p1.dns_other_ns_short_ok` | `false` |
| `c3.p1.dns_other_ns_qualified_ok` | `true` |
| `c3.p1.items_status_code` | 200 |

The test checks your files without a cluster (each Service's name, namespace, a selector that the Pod template labels hold, the ports, and that `DB_URL` still names `postgres`), then the facts.

## Safety

Every script starts with the context guard for `kind-kc-c3`. Cleanup at the end of part 3 deletes only this cluster. Never run `docker system prune`, and never delete across all namespaces.

## What is different on Docker Desktop, WSL2 and Codespaces

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | Node and Pod addresses are inside Docker's virtual machine; this part needs none of them. `run.mjs` reaches the api through `kubectl port-forward`, which works on every setup. |
| WSL2 | Run every command in the WSL2 shell. |
| Codespace | The same as Linux. |
| Git Bash on Windows | A `kubectl run -it` lookup can fail with a message about a TTY: run it from PowerShell, or drop `-t` and keep `-i`. |
