# Challenge 4, part 1: a ConfigMap as a variable and as a file

The mistakes with settings are quiet: a Pod runs with an old setting and nothing warns you. This part fixes a Deployment that ignores its ConfigMap and mounts its config file in a way that never updates, then a script edits the ConfigMap under the running Pod and measures what the Pod sees.

## The idea

`daftar-api` reads `LOG_LEVEL` from its environment and its config file from `/etc/daftar/config.json`, read again on every `GET /config`. That route returns `{ "logLevel", "configFile", "config", "dbPasswordSet" }` and never a password.

- An environment variable is set when the container starts. A ConfigMap edit reaches it only in a new Pod.
- A ConfigMap mounted as a folder is updated in the running Pod, after a delay of up to the kubelet's sync period plus a cache delay. A file mounted with `subPath` never receives an update.

Compare what the env var and the file show in the running Pod with what the ConfigMap says. The test names what is wrong, and the section after the steps explains the fixes.

## Before part 1: the cluster

From the root of your repository:

```bash
node toolkit/cluster.mjs create kc-c4
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c4
```

The second command must print `kind-kc-c4`.

## Steps

| Step | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs` | Fails: names both faults and their lines, and the missing facts. |
| 2 | `kubectl --context kind-kc-c4 apply -f challenges/challenge-4-configuration/part-1-configmap-env-and-files/namespace.yaml` | The namespace and its LimitRange. |
| 3 | `kubectl --context kind-kc-c4 apply -f challenges/challenge-4-configuration/part-1-configmap-env-and-files/configmap.yaml` | `daftar-config`. |
| 4 | `kubectl -n c4-p1 get configmap daftar-config -o yaml` | `LOG_LEVEL` and `config.json` under `data`. |
| 5 | Fix `deployment.yaml` | |
| 6 | `node challenges/challenge-4-configuration/part-1-configmap-env-and-files/run.mjs` | Applies, edits the ConfigMap, times the file change, restarts, restores the ConfigMap. |
| 7 | `node --test challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs` | Passes. |

`run.mjs` prints:

```text
applied namespace, configmap, deployment in c4-p1
initial: LOG_LEVEL=info, greeting=Welcome to Kapra
patched daftar-config: LOG_LEVEL=warn, greeting=Updated by run.mjs
file changed after <n> s
LOG_LEVEL in the running Pod: info
rollout restart done
LOG_LEVEL after the restart: warn
restored daftar-config
```

A second and third run give you a median if the first number looks odd.

## After you have the evidence

The starter `deployment.yaml` has two faults: `LOG_LEVEL` is a literal `value: debug`, so the ConfigMap's `info` is ignored; and `config.json` is mounted with `subPath`. Fix both: read `LOG_LEVEL` with `valueFrom` and `configMapKeyRef` (ConfigMap `daftar-config`, key `LOG_LEVEL`), and mount the volume at the folder `/etc/daftar`, `readOnly: true`, with `items` picking the key `config.json` and no `subPath`. `configmap.yaml` and `namespace.yaml` (the namespace `c4-p1` and the toolkit's LimitRange `kc-defaults`) are correct: leave them.

## Facts

| Name | Goal |
|---|---|
| `c4.p1.env_from_configmap` | `true` (read from your file) |
| `c4.p1.subpath_used` | `false` (read from your file) |
| `c4.p1.initial_log_level` | `info` |
| `c4.p1.file_update_s` | above 0, at most 180; -1 if the file never changed |
| `c4.p1.env_log_level_before_restart` | `info` |
| `c4.p1.env_log_level_after_restart` | `warn` |

## Safety

Every script starts with the context guard for `kind-kc-c4`. The only passwords in this challenge are fakes made up for it. Cleanup at the end deletes only this cluster: `node toolkit/cluster.mjs delete kc-c4`. Never use `docker system prune`.

## What is different on Docker Desktop, WSL2 and Codespaces

`run.mjs` reaches the Pod through `kubectl port-forward`, which connects through `localhost` on every setup, so the unreachable node addresses of Docker Desktop do not matter. On WSL2 run everything inside WSL2; in a Codespace the commands are the same.
