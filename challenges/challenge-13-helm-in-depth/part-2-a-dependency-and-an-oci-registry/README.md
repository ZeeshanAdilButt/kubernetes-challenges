# Challenge 13 part 2: a dependency through a registry on your laptop

Why you care: a chart that needs a database should say so in `Chart.yaml`, pull it from a registry by a version range, and record the exact version it used, so the next build gets the same thing. And a release you can install by digest is one nobody can change under you. You run a registry on your laptop and ship both charts through it.

The idea (chapter 14.5): a **dependency** names a chart, a version range and a repository; for OCI the repository is the folder, and Helm adds the chart's name itself. `helm dependency update` resolves the range and writes `Chart.lock`; `helm dependency build` uses the lock, even when a newer patch exists. A `condition` lets a value turn the dependency off. A chart pushed to an OCI registry has a digest, and `oci://...@sha256:...` installs exactly that.

About 35 minutes. A teammate left `dependency-draft.yaml` with two faults: the repository holds the chart's name, and there is no condition.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node challenges/challenge-13-helm-in-depth/tools/registry.mjs` | `registry: localhost:5001 ready for kc-c13 (1 node)` |
| 2 | `kubectl --context kind-kc-c13 apply -n daftar -f challenges/challenge-13-helm-in-depth/secret.yaml` | |
| 3 | `helm lint challenges/challenge-13-helm-in-depth/charts/postgres --strict` | |
| 4 | `helm package challenges/challenge-13-helm-in-depth/charts/postgres -d challenges/challenge-13-helm-in-depth/dist` | |
| 5 | `helm push challenges/challenge-13-helm-in-depth/dist/postgres-0.1.0.tgz oci://localhost:5001/charts --plain-http` | `Pushed: localhost:5001/charts/postgres:0.1.0` and a `Digest:` line. |
| 6 | Paste `dependency-draft.yaml` at the end of `charts/daftar-api/Chart.yaml`. | |
| 7 | `helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http` | Fails, naming `charts/postgres/postgres`. |
| 8 | Remove `/postgres` from the repository. | |
| 9 | `helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http` | `Saving 1 charts`, a `Chart.lock`, and `charts/postgres-0.1.0.tgz`. |
| 10 | `node --test challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs` | Names the missing condition, and the facts. |
| 11 | `helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/prod.yaml` | A StatefulSet, although prod sets `postgres.enabled: false`. Add `condition: postgres.enabled` and render again. Then run step 9 again: the lock records the dependency list, and you changed it. |
| 12 | `node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs` | Pushes 0.1.0 and 0.1.1, builds from the lock, pushes daftar-api 0.2.0, installs by version, by digest, and by an unknown digest. |
| 13 | `node toolkit/facts.js c13.p2` | |
| 14 | `helm history daftar-api -n daftar` | |
| 15 | `kubectl get pods -n daftar` | `daftar-api-postgres-0` next to the api. |
| 16 | `node --test challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs` | Passes. |

Commit `Chart.yaml`, `Chart.lock`, `results.md` and `facts.json`; the archives stay out of Git (`.gitignore`). At the end of this part `/items` answers 200 with an empty list: Postgres answers, and no migration has made the table yet. Part 3 adds it.

## Facts

`c13.p2.postgres_pushed`, `c13.p2.registry_postgres_tags`, `c13.p2.built_dependency_version`, `c13.p2.build_keeps_locked_version` (true), `c13.p2.prod_renders_postgres` (false), `c13.p2.chart_digest` (`sha256:` and 64 hex), `c13.p2.install_by_version_ok`, `c13.p2.install_by_version_s`, `c13.p2.install_by_digest_ok`, `c13.p2.revision`, `c13.p2.unknown_digest_refused` (true), `c13.p2.postgres_ready_replicas` (1).

## If it does not work

| You see | Do this |
|---|---|
| `registry not running` | `node challenges/challenge-13-helm-in-depth/tools/registry.mjs`. If port 5001 is taken, stop what uses it. |
| An HTTPS or TLS error from `helm push` or `dependency update` | Add `--plain-http`: the local registry has no certificate. |
| `the lock file (Chart.lock) is out of sync with the dependencies file (Chart.yaml)` | You changed the dependencies after the lock was written, for example by adding the condition. Run `helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http`, then `run.mjs` again. |
| `found in Chart.yaml, but missing in charts/ directory: postgres` | `helm dependency build challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http`. |
| `the repository must not hold the chart name: Helm adds postgres itself` | Use `oci://localhost:5001/charts`. |
