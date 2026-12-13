# Challenge 16 part 1: a CRD with a schema

A Backup that asks for 9 retries, or names no database at all, should never reach the program that acts on it. The API server can refuse it for you, but only if the CRD says what a good Backup looks like. The starter `crd.yaml` lets both in, and it mixes status into the spec.

## The idea

A CustomResourceDefinition teaches the API server the kind `Backup` (group `kapra.example`, version `v1`, plural `backups`, short name `bk`). Its schema is checked on every create and update: `required` refuses a missing field, `pattern`, `minimum` and `maximum` refuse bad values, `default` fills in a missing one, unknown fields are refused by kubectl's strict check (or pruned with `--validate=false`), and the CEL rule `self == oldSelf` keeps `database` from changing. `subresources: status: {}` keeps status on its own `/status` path, so a status write never raises `metadata.generation`.

`crd.yaml` is the CRD of chapter 16.2 with three faults:

1. no `required: [database]` under `spec`, so `no-database` is accepted;
2. `retries` has no `maximum: 5`, so `too-many` is accepted;
3. the version has no `subresources:` with `status: {}`, so `kubectl patch --subresource=status` fails and a status change counts as a spec change.

`samples/` holds six Backups (no namespace; the commands pass `-n c16`): `nightly`, `too-many`, `no-database`, `bad-name`, `typo` and `nightly-orders` (an update of `nightly` that changes the database).

## Before part 1: the cluster

One node (`toolkit/kind/one-node.yaml`, `kindest/node:v1.37.0`). If `kc-c16` exists from trying chapter 16.2, run `node toolkit/cluster.mjs delete kc-c16` first.

| Step | Command |
|---|---|
| Get the latest files | `cd kubernetes-challenges` then `git pull` |
| Check your setup | `node toolkit/check-setup.mjs` |
| Create the cluster | `node toolkit/cluster.mjs create kc-c16` |
| Check the context and the node | `kubectl config current-context` (must be `kind-kc-c16`) then `kubectl get nodes` |
| Build and load the image the Jobs use (part 3) | `docker build -t daftar-api:1.0.0 apps/daftar-api` then `kind load docker-image daftar-api:1.0.0 --name kc-c16` |
| The namespace | `kubectl --context kind-kc-c16 apply -f challenges/challenge-16-crds-and-operators/namespace.yaml` |

## Steps

Set `P1=challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema` first.

| Step | Command | What you should see |
|---|---|---|
| Run the test | `node --test $P1/test.mjs` | fails: the faults and no facts |
| Install the starter CRD | `kubectl --context kind-kc-c16 apply -f $P1/crd.yaml` | `customresourcedefinition.apiextensions.k8s.io/backups.kapra.example created` |
| Wait for it | `kubectl wait --for=condition=Established crd/backups.kapra.example --timeout=60s` | `condition met` |
| See the new kind | `kubectl api-resources --api-group=kapra.example` | `backups`, short name `bk` |
| A Backup with 9 retries | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/too-many.yaml` | `created (server dry run)`: the problem |
| A Backup with no database | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/no-database.yaml` | `created (server dry run)`: the problem |
| Fix the three faults | edit `$P1/crd.yaml` (chapter 16.2) | |
| Apply the fixed CRD | `kubectl --context kind-kc-c16 apply -f $P1/crd.yaml` | `configured` |
| A good Backup | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/nightly.yaml` | `created (server dry run)` |
| 9 retries | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/too-many.yaml` | `should be less than or equal to 5` |
| No database | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/no-database.yaml` | `spec.database: Required value` |
| Database `Shop_DB` | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/bad-name.yaml` | `spec.database in body should match` |
| An unknown field | `kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f $P1/samples/typo.yaml` | `strict decoding error: unknown field "spec.schedule"` |
| The strict check off | `kubectl --context kind-kc-c16 create --dry-run=server --validate=false -n c16 -f $P1/samples/typo.yaml -o jsonpath="{.spec}"` | `{"database":"shop","retries":2}`: pruned |
| Store nightly | `kubectl --context kind-kc-c16 apply -n c16 -f $P1/samples/nightly.yaml` | |
| Default and generation | `kubectl get backup nightly -n c16 -o jsonpath="{.spec.retries} {.metadata.generation}"` | `2 1` |
| A status write | `kubectl --context kind-kc-c16 patch backup nightly -n c16 --subresource=status --type=merge -p '{"status":{"phase":"Running"}}'` | `patched` |
| The printer columns | `kubectl get backups -n c16` | PHASE `Running`; the generation is still 1 |
| A spec write | `kubectl --context kind-kc-c16 patch backup nightly -n c16 --type=merge -p '{"spec":{"retries":3}}'` | `patched` |
| The generation again | `kubectl get backup nightly -n c16 -o jsonpath="{.metadata.generation}"` | `2` |
| The CEL rule | `kubectl --context kind-kc-c16 apply -n c16 -f $P1/samples/nightly-orders.yaml` | `database cannot change; create a new Backup` |
| Clean up | `kubectl --context kind-kc-c16 delete backup nightly -n c16` | |
| Record it | `node $P1/run.mjs` | the summary, the facts and `results.md` |
| See the facts | `node toolkit/facts.js c16.p1` | |
| Test again | `node --test $P1/test.mjs` | passes |
| Commit | `git add $P1/crd.yaml $P1/results.md facts.json` then `git commit -m "Challenge 16 part 1: a CRD with a schema"` | |

`run.mjs` stops with `apply crd.yaml first` when the CRD is not installed. It applies `crd.yaml` again and times `Established` (`c16.p1.established_ms`; on a CRD that is already established, that is one apply and one read), reads the live CRD, dry-runs the five create samples, then stores `nightly` and checks the default, the status rules, the generation and the CEL rule. It deletes `nightly` when it ends.

The facts: `c16.p1.established_ms`, `crd_requires_database`, `crd_retries_maximum`, `crd_status_subresource`, `crd_scope`, `allowed`, `refused`, `refusal_reasons`, `pruned_without_validation`, `default_retries`, `generation_at_create`, `status_write_ok`, `generation_after_status`, `status_ignored_on_main`, `generation_after_spec` and `database_change_refused`.

## What it pulls

Nothing new: the pinned kind node image `kindest/node:v1.37.0` and the image `daftar-api:1.0.0` you build locally. Sizes are measured in the reference run.

## Docker Desktop, WSL2 and Codespaces

| Where | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Nothing: no load balancer is used. |
| PowerShell on Windows | Write `$P1 = "challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema"`. The `kubectl patch ... -p '{...}'` lines quote JSON differently in PowerShell: run them in Git Bash or WSL2, or skip them, because `run.mjs` makes the same patches. |
| Docker Engine in WSL2 | Run everything inside WSL2. |
| Codespaces | The same commands, on the 2-core machine. Stop the codespace when you finish. |
