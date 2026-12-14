# Challenge 8 part 2: the restricted Namespace

The shell in chapter 9.1 was not inside a box: it was a process on a node, running as whatever user the image chose, with every capability the runtime gives by default. In this part you make `kapra` refuse any Pod that could do that, watch the refusal happen to your own api, then harden the api until it is admitted and still serves.

About 40 minutes. Cluster `kc-c8`, context `kind-kc-c8`. Part 1 must be done first: the api runs as its ServiceAccount `daftar-api`.

## The idea

- Pod Security has three levels (`privileged`, `baseline`, `restricted`) and three modes, set as Namespace labels: `enforce` refuses a Pod, `warn` prints a warning to the client, `audit` writes an audit annotation. Warn and audit also check workload objects such as Deployments; enforce checks Pods only.
- Enforce runs when a Pod is created. Raising the label does not stop a running Pod, but the next Pod the Deployment asks for is refused.
- The restricted level asks four things of a Pod: a non-root user, no privilege escalation, no extra Linux capabilities and a seccomp profile. The refusal in step 14 lists the failed checks, and chapter 9.3 and the Pod Security Standards page give the exact fields. A read-only root filesystem is not required, but it is the goal here, so the api needs a writable place for the one folder it writes to.
- A server dry run (`--dry-run=server`) runs every check, admission included, and stores nothing.

## Files

| File | What it is | You change it? |
|---|---|---|
| `../namespaces.yaml` | the two Namespaces, shared by all parts | yes: `kapra` enforces `restricted` |
| `secrets.yaml` | Secret `postgres-auth` in `kapra-data` and `daftar-db` in `kapra` | no |
| `postgres.yaml` | Postgres in `kapra-data`, data in an `emptyDir` | no |
| `api.yaml` | the api's Deployment and Service in `kapra`, with no securityContext | yes: chapter 9.3's block |
| `control-pod.yaml` | the starter api as a bare Pod, only ever sent as a server dry run | no |
| `run.mjs` | reads the labels, sends the control, reads your api Pod | no |
| `test.mjs` | checks your files and the facts | no |

> **The passwords in `secrets.yaml` are fake on purpose.** They are throwaway values for a throwaway kind cluster, which is why the file is committed. Never reuse them, and never commit a real password. No command in this part prints either value.

This part pulls `postgres:18.6-alpine` into the node if challenge 7 has not left it there (size measured in the reference run).

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs` | fails: `kapra still enforces baseline`, then one line per missing field of `api.yaml` |
| 2 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/secrets.yaml` | two Secrets created |
| 3 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/postgres.yaml` | Deployment and Service created |
| 4 | `kubectl rollout status deployment/postgres -n kapra-data` | `successfully rolled out` |
| 5 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml` | `Warning: would violate PodSecurity "restricted:latest": ...` naming four checks, then created |
| 6 | `kubectl rollout status deployment/daftar-api -n kapra` | `successfully rolled out`: baseline admits it |
| 7 | `kubectl --context kind-kc-c8 label --dry-run=server --overwrite ns kapra pod-security.kubernetes.io/enforce=restricted` | `existing pods in namespace "kapra" violate ...`, a line with your api Pod's name, then `namespace/kapra labeled (server dry run)` |
| 8 | edit `../namespaces.yaml`: `pod-security.kubernetes.io/enforce: restricted` for `kapra` only | |
| 9 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/namespaces.yaml` | the same warnings, and the label changes |
| 10 | `kubectl get pods -n kapra` | the old api Pod still runs |
| 11 | `kubectl --context kind-kc-c8 rollout restart deployment/daftar-api -n kapra` | `restarted` |
| 12 | `kubectl rollout status deployment/daftar-api -n kapra --timeout=60s` | gives up after 60 s |
| 13 | `kubectl get pods -n kapra` | still only the old Pod |
| 14 | `kubectl describe replicaset -n kapra -l app=daftar-api` | the newest ReplicaSet shows `0 current / 1 desired` and a condition `ReplicaFailure` with reason `FailedCreate` (the reference run did not print the refusal text here; step 20 shows it) |
| 15 | edit `api.yaml`: make the api pass the four checks from step 14, run as user 10001 and keep a read-only root filesystem, with a writable `emptyDir` named `tmp` at `/tmp` | |
| 16 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-2-the-restricted-namespace/api.yaml` | no warning |
| 17 | `kubectl rollout status deployment/daftar-api -n kapra` | `successfully rolled out` |
| 18 | `kubectl exec -n kapra deploy/daftar-api -- node -e "console.log(process.getuid())"` | `10001` |
| 19 | `kubectl exec -n kapra deploy/daftar-api -- node -e "fetch('http://127.0.0.1:8080/items').then(r => console.log(r.status))"` | `200`: the hardened api still reaches Postgres |
| 20 | `kubectl --context kind-kc-c8 apply --dry-run=server -f challenges/challenge-8-security/part-2-the-restricted-namespace/control-pod.yaml` | `Error from server (Forbidden)` with `violates PodSecurity "restricted:latest"` and the four checks |
| 21 | `kubectl get pod daftar-api-check -n kapra` | `NotFound`: never created |
| 22 | `node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record` | one line per fact with its goal, then `facts written: c8.p2` |
| 23 | `node toolkit/facts.js c8.p2` | your thirteen facts |
| 24 | `node --test challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs` | passes |

In PowerShell, step 18 and 19 need the inner double quotes escaped or the code in single quotes; the run script does both checks for you. If `run.mjs` stops with `the api has no ready Pod: read kubectl describe replicaset -n kapra -l app=daftar-api`, the newest Pod was refused: the test names each missing field.

## The facts

`c8.p2.namespace_enforce`, `c8.p2.namespace_warn`, `c8.p2.namespace_audit` (goal `restricted`), `c8.p2.control_admitted` (expected false), `c8.p2.control_failed_checks` (expected 4), `c8.p2.control_created` (expected false), `c8.p2.api_ready_replicas` (1 or more), `c8.p2.api_service_account` (`daftar-api`), `c8.p2.api_token_volume` (false), `c8.p2.api_uid` (10001), `c8.p2.api_root_write` (an error code, not `ok`), `c8.p2.api_tmp_write` (`ok`), `c8.p2.items_status` (200).

## Docker Desktop, WSL2 and Codespaces

> Nothing differs: `kubectl exec` runs inside the Pod and admission runs in the API server, so no published port is needed. Build the image in the same Docker your terminal uses; with Docker Engine inside WSL2, run every command in the WSL2 terminal.

## What to commit

Your `../namespaces.yaml` and `api.yaml`, `results.md` and `facts.json`. Keep the cluster for part 3.
