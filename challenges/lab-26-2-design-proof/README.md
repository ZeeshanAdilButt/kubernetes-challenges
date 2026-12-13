# Lab 26.2: design a platform and prove it on a cluster

In a design round, anyone can draw boxes. What stands out is a candidate who says which claims the design makes, and then proves two of them on a real cluster, with numbers. This lab gives you the question, a cluster, and the tools to prove two claims; chapter 26.3 then uses the same folder for a recorded mock interview. Chapter 26.2 is the full text.

## The question

Stallbook is a made-up product. One cluster hosts the online shops of many small sellers, Kapra among them. A public storefront serves every shop's pages, and each seller is a tenant with its own api and its own Postgres. These are the brief's numbers, given to you, not measured:

| The brief | Value |
|---|---|
| Sellers today, and next year | 200, then 1,000 |
| Peak at the storefront during a sale | 300 requests a second |
| Maintenance | one node may be drained at a time |
| The rule that must never break | no seller may read or reach another seller's data |

Write your answer in `DESIGN.md`, in six short sections: the requirements and numbers, the design, the two claims, what you did not prove, and the costs at 1,000 sellers. Then prove the two claims on the cluster `kc-c26`.

- **Claim 1:** the storefront survives a drain of one worker node with zero failed requests. Chapters 6.2 (readiness), 6.4 (a preStop sleep and the grace period), 15.4 (a spread rule) and 12.2 (a PodDisruptionBudget) hold the pieces.
- **Claim 2:** the api of shop-a cannot open a connection to shop-b's database on port 5432, and its ServiceAccount cannot read shop-b's secrets through the API. Chapters 9.4 (default deny, then allow), 9.2 (RBAC and `kubectl auth can-i`) and 18.4 (how far a namespace goes) hold the pieces.

This claim is narrow on purpose. Two probes and a few `can-i` checks prove one source, one port and a few permissions. They do not prove that no tenant can ever reach another tenant's data. A Pod that can be created in shop-b, an exec into a Pod, another binding, another identity, a node and a plugin that does not enforce NetworkPolicy are paths you did not test. Name some of them under "What I did not prove".

You are done when:

- `DESIGN.md` has all six sections, uses the brief's numbers, and names at least two cases you did not prove, one of them the loss of the node that holds the databases.
- During a drain of `kc-c26-worker2` under load, `l26.2.drain.failed_requests` is 0 and at least two storefront copies stay ready.
- A probe from `shop-a` to shop-b's database prints `blocked`, and one from shop-b's api prints `allowed`.
- `kubectl auth can-i`, asked as each ServiceAccount, says no to shop-a's api reading secrets in `shop-b`, and yes to shop-b's api reading its own `db-password`.
- `node --test` passes for the lab.

Write your two guesses in `prediction.json` before you run anything: the failed requests you expect during the drain, and `blocked` or `allowed` for the probe from shop-a.

## What it uses

- Cluster `kc-c26` with **three nodes** (`--nodes 3`), context `kind-kc-c26`. Three nodes need more memory than one: if `kc-c26` does not fit, list your clusters with `kind get clusters` and delete the ones you do not need with `node toolkit/cluster.mjs delete <name>`. A 2-core Codespace may not fit three nodes. Keep the cluster after this lab: chapter 26.3 uses it and deletes it at the end.
- Images `daftar-api:1.0.0` (loaded) and `postgres:18.6-alpine` (pulled by the node). No cloud-provider-kind and no `sudo`: every Service is ClusterIP, and the load runs inside the cluster.
- `manifests/`: `namespaces.yaml` and `tenants.yaml` are given; you fix `storefront.yaml`, `pdb.yaml`, `fence.yaml` and `rbac.yaml`. The starter faults are what a rushed team leaves behind, and this README lists none of them.
- Every script runs the context guard first. `run.mjs setup` makes each tenant's password from random bytes and never writes it to a file or prints it. Both tenant databases sit on `kc-c26-worker`, because a kind volume lives on one node (chapter 8.2), so the drain takes `kc-c26-worker2`. `run.mjs drain` starts load (`load-pod.yaml`) from a Pod on the control-plane node, so the drain cannot evict the thing that measures it, and drains nothing itself. `probe.mjs` is challenge 8's probe.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c26 --nodes 3
kubectl config current-context
kind load docker-image daftar-api:1.0.0 --name kc-c26
L=challenges/lab-26-2-design-proof
node --test $L/test.mjs
node $L/run.mjs setup
kubectl get pods -A -o wide
```

Write `DESIGN.md` and `prediction.json`, then fix the files in `manifests/`. One trap before you apply: `kubectl apply` creates and changes objects, and it never deletes one. If your fix removes an object from a file, delete it from the cluster by name as well. Then apply and prove:

```bash
kubectl --context kind-kc-c26 apply -f $L/manifests/
kubectl rollout status deployment/storefront -n stallbook
kubectl get pdb -n stallbook
node $L/run.mjs drain
```

When `run.mjs drain` says so, open a second terminal, and run the uncordon only when `run.mjs` asks for it:

```bash
kubectl --context kind-kc-c26 drain kc-c26-worker2 --ignore-daemonsets
kubectl --context kind-kc-c26 uncordon kc-c26-worker2
```

Then prove the second claim from both sides, and read your facts:

```bash
node $L/run.mjs fence
kubectl auth can-i get secrets -n shop-b --as=system:serviceaccount:shop-a:api
kubectl auth can-i get secret/db-password -n shop-b --as=system:serviceaccount:shop-b:api
node toolkit/facts.js l26.2
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 26.2: design a platform and prove two claims"
```

`run.mjs drain` prints `drain: requests <total>   failed <failed>   fewest ready <n>   Pending seen <yes|no>` and writes `l26.2.drain.drained_node`, `total_requests`, `failed_requests`, `failures_by_kind`, `min_ready`, `pending_seen`, `drain_s`, `uncordoned` and `prediction_failed_requests`. `run.mjs fence` writes `l26.2.fence.cross_tenant`, `same_tenant`, `intruder`, `cross_tenant_secret`, `own_secret`, `own_list` and `prediction_cross_tenant`. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Chapter 26.3: the mock interview on the same folder

Fill in `MOCK.md` (five rubric lines, your level from 0 to 3 and the minute of the evidence, the recording line, three changes), then:

```bash
node --test $L/test-mock.mjs
git add $L/MOCK.md
git commit -m "Lab 26.2: mock interview and self-score"
git push
node toolkit/cluster.mjs delete kc-c26
```

`test-mock.mjs` reads no cluster. Put the recording where a mentor can open it without signing in, never public; if you cannot share it, write `not recorded` and the reason.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Three nodes share the memory you gave Docker Desktop; give it at least 6 GB. Nothing is published. |
| Windows PowerShell | Set the folder with `$L = "challenges/lab-26-2-design-proof"` and use `$L` the same way; run terminal B in a second PowerShell window. |
| Linux, or Docker Engine in WSL2 | For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | A 2-core Codespace may not fit three nodes; the reference run records whether it does. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | Run `kubectl config use-context kind-kc-c26`. |
| `a node is still cordoned: run kubectl --context kind-kc-c26 uncordon <name> first` | An earlier try left a node cordoned. Uncordon it, then run `drain` again. |
| `storefront has 1 ready copies: the claim needs at least two` | The Deployment still has one replica, or its Pods are not Ready. Read `kubectl get pods -n stallbook`. |
| The drain prints `Cannot evict pod as it would violate the pod's disruption budget.` again and again | Your budget allows no eviction. Read `kubectl get pdb -n stallbook`; ALLOWED DISRUPTIONS must be 1 or more. |
| Failed requests above zero, kind `refused` or `reset` | A copy stopped before it left the endpoints. Check the preStop sleep and the grace period (chapter 6.4). |
| A storefront Pod stays Pending during the drain | Read its event. A spread rule with `DoNotSchedule` can refuse the only open node; chapter 15.4 says why. |
| The probe from shop-a prints `allowed` | Look for a `namespaceSelector` in `db-from-api`, or a missing `default-deny-ingress` in `shop-b`. |
| The probe from shop-b's api prints `blocked` | The allow selects the wrong label or port. The api Pods carry `app: api`, and Postgres listens on 5432. |
| `can-i` still says yes for shop-a | Something you removed from a file is still in the cluster. Find it and delete it by name. |
| Pods refused with `violates PodSecurity` | The Namespaces enforce restricted. Your changes must keep the securityContext from the starter. |

## Cleanup

In chapter 26.3: `node toolkit/cluster.mjs delete kc-c26`. It deletes the cluster, the tenant passwords and the volumes with it. Never `docker system prune`.
