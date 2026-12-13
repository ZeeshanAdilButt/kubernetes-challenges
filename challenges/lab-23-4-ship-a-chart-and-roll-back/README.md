# Lab 23.4: ship a chart and roll back a bad release

The buyer's auditor asks how a release reaches the shop and how fast a bad one is undone. On the first night, the old pipeline shipped without waiting, Helm said `deployed` in a second, and nobody noticed that the new Pods never started. This lab makes you ship, read the evidence, roll back and fix forward, with a record a reviewer can follow. Chapter 23.4 is the full text.

## The task

Kapra's api ships as the chart `daftar-api`, version 0.3.0, and prod passes `values/prod.yaml` on every command. Release 1.1 comes in `values/release-1.1.yaml`. It sets the new `VERSION`, and it also carries one line someone copied from a cloud team's template. Install, ship, diagnose, roll back and fix it forward.

You are done when all of these are true:

- The release `daftar-api` in `kapra` has four revisions: the install, the bad upgrade, a rollback to revision 1, and the fixed upgrade.
- You wrote down which value of revision 2 kept the new Pod from being placed, as a values path such as `image.tag`, and the evidence for it.
- The rollback was done with `helm rollback`, so revision 3 says `Rollback to 1`.
- The newest revision is deployed with three ready Pods of `VERSION` 1.1.0, and it was shipped with `--wait`.
- The fix is in `release-1.1.yaml` itself, not only on the command line.

Reread chapter 10.2 (releases, `upgrade --install` and `rollback`), 14.3 (revisions and where Helm keeps them), 14.4 (the order of values files, and seeing a change before you apply it) and 14.1 (what deployed means). The reading of a Pending Pod is the one you practised in lab 23.3.

## What it uses

- Cluster `kc-c23`, one node, context `kind-kc-c23`. Every script runs the context guard first and checks that `helm version --short` starts with `v4`.
- Helm v4.3.2 (from challenge 9) and the image `daftar-api:1.0.0`, built and loaded. Nothing new is downloaded.
- `chart/daftar-api/` (correct, do not change it), `values/prod.yaml` (do not change it), `values/release-1.1.yaml` (you fix it) and `diagnosis.md` (you write it: four sections and the line `Bad value (values path): ...`).
- `watch.mjs` watches the Pods for a minute after the bad release and records what it sees. `run.mjs` reads the release history, the Deployment and your two files, and changes nothing.

## Commands

```bash
cd kubernetes-challenges
git pull
helm version
node toolkit/cluster.mjs delete kc-c23
node toolkit/cluster.mjs create kc-c23
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c23
L=challenges/lab-23-4-ship-a-chart-and-roll-back
node --test $L/test.mjs
```

Install release 1.0 with the prod values, look before you ship 1.1, then ship it the way the old pipeline did, with no wait:

```bash
helm lint $L/chart/daftar-api
helm --kube-context kind-kc-c23 upgrade --install daftar-api $L/chart/daftar-api -n kapra --create-namespace -f $L/values/prod.yaml
kubectl rollout status deployment/daftar-api -n kapra
helm template daftar-api $L/chart/daftar-api -n kapra -f $L/values/prod.yaml -f $L/values/release-1.1.yaml | kubectl diff -n kapra -f -
helm --kube-context kind-kc-c23 upgrade daftar-api $L/chart/daftar-api -n kapra -f $L/values/prod.yaml -f $L/values/release-1.1.yaml
node $L/watch.mjs
```

While `watch.mjs` runs, read the evidence in a second terminal. Then write `diagnosis.md`, roll back, fix the file, and ship again with a wait:

```bash
kubectl get pods -n kapra
kubectl describe pod -n kapra -l app.kubernetes.io/instance=daftar-api
helm history daftar-api -n kapra
helm get values daftar-api -n kapra --revision 1
helm get values daftar-api -n kapra --revision 2
helm --kube-context kind-kc-c23 rollback daftar-api 1 -n kapra
kubectl rollout status deployment/daftar-api -n kapra
helm --kube-context kind-kc-c23 upgrade daftar-api $L/chart/daftar-api -n kapra -f $L/values/prod.yaml -f $L/values/release-1.1.yaml --wait --timeout 90s
helm history daftar-api -n kapra
```

Record the run and check it:

```bash
node $L/run.mjs --record
node toolkit/facts.js l23.4
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 23.4: a bad release rolled back and fixed forward"
git push
```

One experiment is worth a few extra minutes: before you fix the file, ship the bad release once more with `--wait --timeout 60s`, note what Helm prints and its exit code, then roll back again. The history then has six revisions, and the test accepts that.

The test reads your files and `facts.json`, so it needs no cluster once the facts exist. With Helm 4 on the PATH it also lints and renders the chart. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Nothing: no port is published and no load balancer is used. |
| Linux, or Docker Engine in WSL2 | The same. In WSL2, install Helm inside WSL2 and run every command there. |
| GitHub Codespace | The dev container has Helm v4.3.2. The same commands. |

## If it does not work

| You see | Do this |
|---|---|
| A script says `context guard: stopped` | Run `kubectl config use-context kind-kc-c23`. |
| `helm version` prints v3 | This lab uses Helm 4. Install v4.3.2 as in challenge 9. |
| The release went to `default` | You left out `-n kapra`. Run `helm --kube-context kind-kc-c23 uninstall daftar-api -n default`, then install again with `-n kapra`. |
| The Deployment has 1 Pod, not 3 | A command left out `-f values/prod.yaml`, so the chart's default of one applied. Pass both files on every upgrade. |
| `kubectl diff` exits with code 1 | That is its way of saying there is a difference, not an error. |
| The upgrade with `--wait` fails with a timeout | The fix is not in the file yet. Roll back, remove the node selector from the file, and ship again. |
| `helm rollback` says the revision does not exist | Read `helm history` and use a number from the REVISION column. |
| `ErrImagePull` for `daftar-api:1.0.0` | Load the image with `kind load docker-image daftar-api:1.0.0 --name kc-c23`. |

## Cleanup

The next lab deletes `kc-c23`. To stop here: `node toolkit/cluster.mjs delete kc-c23`, which also removes the release and its revisions.
