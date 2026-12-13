# Challenge 4, part 2: one base, two overlays

A second copy of every manifest per environment drifts: one copy gets a fix, the other does not. And a plain ConfigMap that changes does not roll the Pods, so they keep the old setting. This part replaces copies with one base and two overlays, and proves that a changed setting rolls the Pods by itself.

## The idea

Kustomize builds each environment from one base. A `configMapGenerator` makes the ConfigMap and adds a hash of its contents to the name (`daftar-config-` and 10 characters), and rewrites every reference to it. A changed setting gives a new name, so the Pod template changes and the Deployment rolls out. An overlay's generator with `behavior: merge` changes keys of the base's generated ConfigMap.

The folder has three faults:

- the base lists a plain `configmap.yaml` under `resources`, so nothing is generated and a change rolls nothing;
- the dev overlay has no generator, so dev runs with the base's `info`;
- the prod overlay copied `LOG_LEVEL=debug` from dev and has no replicas patch.

| File | What it must do |
|---|---|
| `base/kustomization.yaml` | Drop `configmap.yaml` from `resources`. Add `generatorOptions` with the label `app: daftar-api`, and a `configMapGenerator` named `daftar-config` with `LOG_LEVEL=info` and the file `config.json`. |
| `base/configmap.yaml` | Delete it with `git rm`. |
| `overlays/dev/kustomization.yaml` | A `configMapGenerator` named `daftar-config` with `behavior: merge`, `LOG_LEVEL=debug` and the dev `config.json`. |
| `overlays/prod/kustomization.yaml` | The same with `LOG_LEVEL=warn`, plus `patches` with `replicas.yaml`. |
| `overlays/prod/replicas.yaml` | A new patch for the Deployment `daftar-api` that sets `replicas: 3`. |

No copy of `deployment.yaml` anywhere under `overlays/`. Each overlay also has a `namespace.yaml` (its namespace and the toolkit's LimitRange `kc-defaults`); leave it.

## Steps

Keep the cluster from part 1.

| Step | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-4-configuration/part-2-two-overlays/test.mjs` | Fails: unhashed `daftar-config`, dev at `info`, prod at `debug` with 1 replica. |
| 2 | `kubectl kustomize challenges/challenge-4-configuration/part-2-two-overlays/overlays/dev` | `name: daftar-config` with no suffix. |
| 3 | `kubectl kustomize challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod` | The same. |
| 4 | Fix the files in the table | |
| 5 | `git rm challenges/challenge-4-configuration/part-2-two-overlays/base/configmap.yaml` | |
| 6 | `kubectl kustomize challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod` | A hashed name and `replicas: 3`. |
| 7 | `kubectl --context kind-kc-c4 apply -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/dev` | |
| 8 | `kubectl --context kind-kc-c4 apply -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod` | |
| 9 | `kubectl -n daftar-prod get deployment daftar-api` | `3/3`. |
| 10 | `kubectl -n daftar-prod get configmap -l app=daftar-api` | One ConfigMap with a 10 character suffix. |
| 11 | `kubectl diff -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod` | Nothing when the build matches the cluster. Change `pageSize` in `overlays/prod/config.json`, run it again to see the new name, then put the value back. |
| 12 | `node challenges/challenge-4-configuration/part-2-two-overlays/run.mjs` | Writes the `c4.p2` facts. |
| 13 | `node --test challenges/challenge-4-configuration/part-2-two-overlays/test.mjs` | Passes. |

`run.mjs` builds both overlays into `work/` (in this part's `.gitignore`), applies them, reads each environment's replicas, `LOG_LEVEL` and greeting, then copies your base and dev overlay to `work/roll/`, changes `LOG_LEVEL=debug` to `LOG_LEVEL=error` in the copy, applies it and times the rollout. Then it applies your own dev overlay again. It never edits your files. It prints:

```text
dev: 1 ready, LOG_LEVEL=debug, greeting=Kapra dev
prod: 3 ready, LOG_LEVEL=warn, greeting=Welcome to Kapra
dev template uses daftar-config-<hash>
copy with LOG_LEVEL=error applied: template uses daftar-config-<another hash>
new ReplicaSet: yes, rollout took <n> s
ConfigMaps with app=daftar-api in daftar-dev: 2
restored dev overlay
```

## Facts

| Name | Goal |
|---|---|
| `c4.p2.dev_ready_replicas` | 1 |
| `c4.p2.prod_ready_replicas` | 3 |
| `c4.p2.dev_log_level` | `debug` |
| `c4.p2.prod_log_level` | `warn` |
| `c4.p2.dev_greeting` | `Kapra dev` |
| `c4.p2.configmap_hashed` | `true` |
| `c4.p2.rollout_on_change` | `true` |
| `c4.p2.rollout_s` | measured |
| `c4.p2.generated_configmaps_count` | at least 2: the old ConfigMap is left behind |

The test builds both overlays with `kubectl kustomize`, which runs locally and needs no cluster, and checks the builds, the base's generator and that no overlay holds a `deployment.yaml`. Then the facts.

## What is different on Docker Desktop, WSL2 and Codespaces

Everything goes through `kubectl` and `kubectl port-forward`, so it is the same on every setup. On WSL2 keep the repository inside WSL2, so `kubectl kustomize` and Git see the same files.
