# Lab 23.2: lock down a namespace

Before launch, the buyer's auditor asks one question (chapter 23.1): if one Pod in `kapra` is taken over, what does the attacker get? Today the answer is "every Secret in the cluster". This lab makes the answer "almost nothing", and proves it while the shop keeps working. Chapter 23.2 is the full text.

**Defensive only.** This lab removes access; it never uses one. No script, file or command reads, extracts or prints a ServiceAccount token or the value of a Secret. Rights are checked only with `kubectl auth can-i ... --as=system:serviceaccount:<namespace>:<name>` on your own kind cluster, and token mounts only from the Pod spec.

## The task

Kapra's namespace `kapra` runs two apps: `daftar-api` with two copies and `daftar-web` with one, and the database runs in `kapra-data`. Over the year, three shortcuts piled up. A support engineer bound every ServiceAccount in `kapra` to a ClusterRole that reads Secrets in every namespace. The pipeline's ServiceAccount `kapra-deployer` holds the built-in `edit` role, which can read Secrets and delete network policies. And the apps run as `default`, with a token mounted they never use.

Lock the namespace down so that a taken-over Pod gets as little as possible, and the shop still works. You are done when all of these are true:

- `kubectl auth can-i list secrets --all-namespaces` as `system:serviceaccount:kapra:default` says `no`, and no ClusterRoleBinding names a subject in `kapra`.
- `daftar-api` and `daftar-web` run as their own ServiceAccounts, with `automountServiceAccountToken: false`, and no Pod of theirs has a token volume.
- `kapra-deployer` may patch Deployments in `kapra` and list Pods there, and may not read Secrets, change network policies, bind roles, or touch any other namespace.
- `kapra` enforces the `restricted` Pod Security level, both apps have all their copies ready, and a plain Pod with no securityContext is refused.
- `kapra` has a default deny for both directions, a DNS allow for every Pod, and exactly the allows the shop needs: web to api on 8080, and api to Postgres in `kapra-data` on 5432, with both selectors in one entry.

Reread chapter 9.2 (ServiceAccounts, Roles and `can-i`), 9.3 (Pod Security levels and the securityContext) and 9.4 (default deny, DNS and the AND or OR of selectors). Chapter 9.6 did a smaller version; its faults are different, so its files will not answer this lab.

## What it uses

- Cluster `kc-c23`, one node, context `kind-kc-c23`. Every lab of module 23 deletes and creates it again. kind enforces NetworkPolicy out of the box. Every script runs the context guard first and stops on any other context.
- Images `daftar-api:1.0.0` (built and loaded; `daftar-web` uses it too, as a stand-in for the web page) and `postgres:18.6-alpine` (pulled by the node).
- The files: `namespaces.yaml`, `support.yaml`, `deployer.yaml`, `apps.yaml`, `data.yaml` (given, with fake passwords for a throwaway cluster), `policies/` (applied with `-n kapra`).
- `probe.mjs` starts a short-lived Pod with a label you choose (`--from <namespace>/<app-label>`) and reports `allowed` or `blocked`: `--to <host>:<port>`, `--lookup <host>` or `--http <host>:<port><path>`. Run probes one at a time. The probe Pod meets restricted as written.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
node toolkit/cluster.mjs delete kc-c23
node toolkit/cluster.mjs create kc-c23
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c23
```

Apply the starting state and watch the test fail:

```bash
L=challenges/lab-23-2-lock-down-a-namespace
kubectl --context kind-kc-c23 apply -f $L/namespaces.yaml
kubectl --context kind-kc-c23 apply -f $L/data.yaml -f $L/support.yaml -f $L/deployer.yaml -f $L/apps.yaml
kubectl rollout status deployment/daftar-api -n kapra
kubectl rollout status deployment/postgres -n kapra-data
node --test $L/test.mjs
```

Look at the starting state:

```bash
kubectl auth can-i list secrets --all-namespaces --as=system:serviceaccount:kapra:default
kubectl get clusterrolebindings -o wide | grep kapra
kubectl get rolebinding kapra-deployer -n kapra -o wide
kubectl get serviceaccounts -n kapra
kubectl get namespace kapra --show-labels
node $L/probe.mjs --from kapra/intruder --to daftar-api.kapra.svc.cluster.local:8080
```

Find the file in the folder that gives the wide right. Remove it from the cluster and from Git, then fix the other files and apply them again. In the block below, `$W` stands for the file you found:

```bash
W=$L/<the file you found>
kubectl --context kind-kc-c23 delete -f $W
git rm $W
kubectl --context kind-kc-c23 apply -f $L/deployer.yaml -f $L/apps.yaml
kubectl --context kind-kc-c23 apply -f $L/namespaces.yaml
kubectl --context kind-kc-c23 apply -n kapra -f $L/policies/
kubectl auth can-i patch deployments.apps -n kapra --as=system:serviceaccount:kapra:kapra-deployer
kubectl auth can-i get secrets -n kapra --as=system:serviceaccount:kapra:kapra-deployer
kubectl --context kind-kc-c23 run plain --image=daftar-api:1.0.0 -n kapra --dry-run=server
node $L/probe.mjs --from kapra/daftar-web --http daftar-api.kapra.svc.cluster.local:8080/items
node $L/probe.mjs --from kapra/intruder --to postgres.kapra-data.svc.cluster.local:5432
```

Record the run and check it. `run.mjs --record` asks every `can-i` question, reads the Pod specs, restarts daftar-api and runs nine probes one after another, so it takes a few minutes:

```bash
node $L/run.mjs --record
node toolkit/facts.js l23.2
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 23.2: lock down a namespace"
git push
```

The test reads your files and your `facts.json`, so it still passes after the next lab deletes `kc-c23`. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`. Write down how long the lab took you; the checklist in chapter 23.6 asks for it.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Nothing: every check runs inside the cluster, and no port is published. |
| Linux, or Docker Engine in WSL2 | The same. In WSL2, run every command inside WSL2. |
| GitHub Codespace | The same commands. The nine probes take longer on a 2-core machine. |

## If it does not work

| You see | Do this |
|---|---|
| A script says `context guard: stopped` | Run `kubectl config use-context kind-kc-c23`. The scripts never switch it for you. |
| `can-i` as the ServiceAccount still says `yes` after you deleted the binding | Run `kubectl get clusterrolebindings -o wide \| grep kapra`. A binding to the group, not only to `default`, gives the right to every ServiceAccount there. |
| `cannot change roleRef` when you apply `deployer.yaml` | A RoleBinding's role is fixed. Run `kubectl --context kind-kc-c23 delete rolebinding kapra-deployer -n kapra`, then apply the file again. |
| `can-i patch deployments.apps` says `no` for the deployer | The rule names the core group `""`. Deployments are in the group `apps`. |
| A rollout never finishes after you set `enforce: restricted` | Run `kubectl describe replicaset -n kapra -l app=daftar-api`. Its events name the missing fields. |
| Every probe says `blocked: name lookup failed` | The DNS allow must select every Pod and reach `k8s-app: kube-dns` in `kube-system`, in one entry. |
| `probe.mjs` from `daftar-web` is still blocked, and DNS works | A connection needs egress at the sender and ingress at the api. Check which label the api's ingress rule admits. |
| `probe.mjs` prints the API server's refusal of the probe Pod | You changed the probe's labels or a namespace label. The probe Pod meets restricted as written. |

## Cleanup

The next lab deletes `kc-c23`. To stop here: `node toolkit/cluster.mjs delete kc-c23`. The passwords in `data.yaml` are made up for a throwaway kind cluster; never reuse them.
