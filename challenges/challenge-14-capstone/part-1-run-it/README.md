# Capstone part 1: run it

Why you care: this is the day the shop runs on a cluster you built from nothing, on three nodes, the way chapter 27.1 tells it: copies on both workers, a database whose data survives its Pod, a namespace that refuses root, and a network where every connection is one you allowed. A file can say most of that. The rest only a running cluster can prove, and the script proves it.

The idea: one contract (the table in this challenge's `README.md`), your own manifests in `kapra/manifests/`, applied with `kubectl --context kind-kc-c14 apply -k`. Kustomize gives every object the namespace `kapra`, makes the migration's ConfigMap from `migrate.sql`, and makes the Secret from `db.env` with a hash suffix, so the password lives in one ignored file.

About 3 hours: one for the files, one for the first apply and its errors, one for the run and the commit.

## The starter's faults

- `kustomization.yaml` lists only `namespace.yaml` and `postgres.yaml`, with TODO comments of what is missing, and no generators (F1).
- `namespace.yaml` has no labels (F2).
- `postgres.yaml` is challenge 3's Postgres as it was left: a Deployment, the password in plain text, no volume, no security context, no requests or limits (F3).
- `.gitignore` holds only a TODO (F4).

You write everything else of the contract, `db.env` (from `db.env.example`, never committed) and the `.gitignore` line. Use `migrate.sql` as it is: it makes `products (sku, name, price)` and adds six rows, safe to run twice.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node toolkit/check-setup.mjs` | No `FAIL`. |
| 2 | `node toolkit/cluster.mjs create kc-c14` | Three nodes, Ready. |
| 3 | `kubectl config current-context` | `kind-kc-c14` |
| 4 | `kubectl get nodes` | `kc-c14-control-plane`, `kc-c14-worker`, `kc-c14-worker2` |
| 5 | `docker build -t daftar-api:1.0.0 apps/daftar-api` | |
| 6 | `docker build -t daftar-web:1.0.0 apps/daftar-web` | |
| 7 | `kind load docker-image daftar-api:1.0.0 --name kc-c14` | |
| 8 | `kind load docker-image daftar-web:1.0.0 --name kc-c14` | |
| 9 | Second terminal: `sudo cloud-provider-kind` (Windows: `cloud-provider-kind` in an administrator terminal) | Leave it running. |
| 10 | `node challenges/challenge-14-capstone/tools/install-metrics-server.mjs` | `kubectl top nodes` answers. |
| 11 | `cp challenges/challenge-14-capstone/kapra/manifests/db.env.example challenges/challenge-14-capstone/kapra/manifests/db.env` | Then put a made-up password of your own in it. |
| 12 | `node --test challenges/challenge-14-capstone/part-1-run-it/test.mjs` | Fails, with one message per missing piece: your task list. |
| 13 | Write the manifests. | |
| 14 | `kubectl kustomize challenges/challenge-14-capstone/kapra/manifests` | Read what you rendered. |
| 15 | `git status --short challenges/challenge-14-capstone/kapra` | Must not list `db.env`. |
| 16 | `kubectl --context kind-kc-c14 apply -k challenges/challenge-14-capstone/kapra/manifests` | Expect it to fail somewhere at first. |
| 17 | `kubectl get pods -n kapra -o wide` | |
| 18 | `kubectl get events -n kapra --sort-by=.lastTimestamp` | Read from the bottom up. |
| 19 | `kubectl get job kapra-migrate -n kapra` | Complete. |
| 20 | `kubectl get gateway -n kapra` | |
| 21 | `node challenges/challenge-14-capstone/part-1-run-it/run.mjs` | About 5 minutes; the summary below. |
| 22 | `node toolkit/facts.js c14.p1` | Write down `c14.p1.postgres_node`: part 3 needs it. |
| 23 | `node --test challenges/challenge-14-capstone/part-1-run-it/test.mjs` | Passes. |
| 24 | `git status --short challenges/challenge-14-capstone/kapra` | Still no `db.env`. |
| 25 | `git add challenges/challenge-14-capstone/kapra facts.json` | |
| 26 | `git commit -m "Capstone part 1: Kapra runs on three nodes"` | |
| 27 | `git push` | |

The cluster stays up for parts 2 and 3 and the recording of part 4.

## The traps (where to read, not the fix)

T1: the Postgres image starts as root, and the restricted namespace refuses it; the image has its own `postgres` user: `docker run --rm --entrypoint id postgres:18.6-alpine postgres` (it pulls the image once), and `initdb` needs that user to exist in the image. T2: a user name instead of a number cannot be checked by `runAsNonRoot`: `docker image inspect --format '{{.Config.User}}' daftar-api:1.0.0` (and daftar-web). T3: Postgres 18 keeps its data under `/var/lib/postgresql/18/docker` and declares its volume at `/var/lib/postgresql`. T4: the Job may start before Postgres is ready, and gives up after `backoffLimit` (6 by default). T5: a default deny for egress also blocks DNS: `kubectl get pods -n kube-system --show-labels`. T6: the Gateway's proxy is a container outside the cluster, so no `podSelector` matches it, and an ingress rule with no `from` matches all sources. T7: a spread rule that counts a tainted node (challenge 6 part 2). T8: `spec.replicas` on a Deployment an HPA owns. T9: a liveness probe on `/ready` (challenge 5 part 2). T10: cloud-provider-kind must run before the apply, because it installs the Gateway API types. Kubelet probes still work under a default deny: traffic from a Pod's own node is allowed.

## What run.mjs measures

It counts Ready nodes; sends `kubectl run psa-check -n kapra --image=busybox:1.37.0 --restart=Never --dry-run=server -- true` and records the refusal; waits up to 300 s for web, api and postgres to be ready and `kapra-migrate` Complete (it names what is missing); counts the nodes of ready web and api Pods; records the node of `postgres-0` and the node its volume is tied to; counts containers without requests or limits and sums the memory limits with the api at the HPA's maximum; checks the default deny. Then two throwaway busybox Pods (restricted-compliant, deleted at the end): one labelled `app: kc-probe` tries `postgres:5432` and `http://daftar-api/items` (both must fail), one wearing web's label counts the items. It sends `GET /` through `kapra-gateway`, copies your Job to `kapra-migrate-rerun` and counts again, deletes `postgres-0` and counts again after it is back, and reads the HPA's CPU value.

```text
context guard: ok (kind-kc-c14)
nodes ready: 3
namespace kapra: enforce restricted, root Pod refused yes
web ready on 2 nodes, api ready on 2 nodes, postgres-0 on <node>, its volume on <node>
containers without requests or limits: 0   memory limits at HPA max: <m> MiB
probe kc-probe: postgres blocked yes, api blocked yes
GET / through kapra-gateway: 200
items: <n>, after a second migration: <a>, after postgres-0 was deleted: <b>
hpa daftar-api reports cpu: yes
wrote 19 facts to facts.json
```

## The test

Static half (no cluster): it renders `kapra/manifests` with `kubectl kustomize` in a temporary copy (when `db.env` is missing, as in a fresh clone, the copy uses `db.env.example`, so the render never needs your password) and checks every contract object, the security fields, the probes, the spread rules, the HPA, the budgets, the policies, the images, the memory sum, the generated Secret, the `.gitignore` line, and that `git ls-files` lists no `db.env` and no `POSTGRES_PASSWORD=` line outside `db.env.example`. When kubectl is not installed, the test renders with a small built-in Kustomize (resources, namespace, the two generators) and says so in the group's name; with kubectl, the real one is always used. Live half: every `c14.p1` fact has its goal, the three item counts are equal and above 0, and the volume is on the node of `postgres-0`.

## What is different on Docker Desktop, WSL2 and Codespaces

- **Docker Desktop.** The three nodes share Docker's VM, so its memory setting is the limit. The Gateway address is not reachable from the laptop; cloud-provider-kind maps a `localhost` port and the script finds it.
- **WSL2 Docker Engine.** Run everything inside WSL2, `sudo cloud-provider-kind` and the builds included.
- **Codespaces.** A 2-core codespace may not fit three nodes and Kapra; check the memory sum first.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c14`. |
| `kubectl apply -k` stops at the Gateway with no match for its kind | Start cloud-provider-kind, wait a few seconds, apply again. |
| No Pods, and the events say the Pods violate PodSecurity | Read which fields it names; add them to every container, the Job's too. |
| `CreateContainerConfigError`: the image will run as root, or has a non-numeric user | T1 and T2. |
| `postgres-0` restarts, its logs mention permissions or a user | T1 and T3. |
| The Job shows `BackoffLimitExceeded` | T4: read its Pod's logs. |
| Web answers 502, or a name cannot be resolved | DNS or an allow is missing (T5). |
| A web or api Pod is Pending with a spread rule in its event | T7. |
| `ErrImagePull` for daftar-web | Run its `kind load docker-image` line again. |
