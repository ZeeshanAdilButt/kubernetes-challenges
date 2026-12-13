# Lab 25.3: timed CKAD style tasks

In a hands-on interview or exam round, you know the ideas already; what fails people is the clock. This lab gives you six application tasks and 40 minutes, records your time, and tells you which task cost the most, so you know what to practise. The tasks are built from the CKAD curriculum lines; they do not reproduce any real exam question. Chapter 25.3 is the full text.

## The task

Pixel Bakery is moving its web front end into the namespace `ckad`. You have **40 minutes** for six tasks, in any order. Use imperative commands where a flag exists, and generate a file with `--dry-run=client -o yaml` where no flag sets the field you need. Each task combines chapters you have done, named in brackets.

1. **A Deployment and its Service** (chapters 3.4, 4.2, 4.3). Deployment `web` with `nginx:1.27`, 3 replicas and container port 80; a ClusterIP Service `web` on port 80 to target port 80.
2. **Settings and a token** (chapters 5.2, 5.3). ConfigMap `web-config` with `MODE=shop`, Secret `web-secret` with `API_TOKEN=lab-token-123`, both read by `web` as environment variables without editing YAML.
3. **Size and version** (chapters 7.2, 6.3). Requests `cpu=100m,memory=64Mi` and limits `cpu=200m,memory=128Mi` on `web`, then the image `nginx:1.28`, keeping the same Deployment.
4. **A CronJob that never overlaps** (chapter 8.4). CronJob `cleanup` with `busybox:1.36`, schedule `*/15 * * * *`, command `date`, and a concurrency policy that skips a run while one is running, kept as a file.
5. **A Pod from a generated file** (chapters 6.2, 9.2, 9.3). ServiceAccount `checker`, and Pod `checker` with `nginx:1.27` that runs as it, has an HTTP readiness probe on `/` port 80 and forbids privilege escalation.
6. **A fence** (chapter 9.4). NetworkPolicy `web-from-frontend` that lets only Pods labelled `role=frontend` reach the `app=web` Pods, on TCP port 80.

**Done when** every check of the six tasks is green:

- `web` shows `3/3`, its Service lists 3 endpoints, and the Pods read `MODE` and `API_TOKEN` from the ConfigMap and the Secret.
- `web` runs `nginx:1.28` with the requests and limits above, and its revision number is above 1.
- `cleanup` runs every 15 minutes and forbids overlapping runs.
- `checker` is Ready, runs as `checker`, with the probe and the securityContext.
- `web-from-frontend` selects `app=web` and allows one source, `role=frontend`, on 80/TCP.

Before you start the clock, set up your shell the way the exam environment already is: `alias k=kubectl` with completion. Read all six tasks once, do the quick ones first, and check each with one `kubectl get` before you move on. The token value is a made-up lab value.

## What it uses

- Cluster `kc-c25`, one node, context `kind-kc-c25`, deleted and created again at the start. Every script runs the context guard first.
- Images `nginx:1.27`, `nginx:1.28` and `busybox:1.36`, pulled by the node from Docker Hub. `start.mjs` pulls them before it starts the clock, so the download is not counted.
- Namespaces `demo` (a sample Deployment `menu` to try commands on) and `ckad` (empty: the tasks go here), both with the toolkit's LimitRange `kc-defaults`, from `demo.yaml`. The traffic test of task 6 makes and deletes two busybox Pods in `ckad`.
- You write `answers/cleanup.yaml`, `answers/checker.yaml` and `answers/netpol.yaml`, and fill in `notes.md`. Everything else lives only in the cluster.

## Commands

```bash
node toolkit/cluster.mjs delete kc-c25
node toolkit/cluster.mjs create kc-c25
kubectl config use-context kind-kc-c25
node challenges/lab-25-3-ckad-tasks/start.mjs
```

Do the six tasks with `kubectl`, in any order. Run the test as often as you like; each test names its task and the first condition that is not met:

```bash
node --test challenges/lab-25-3-ckad-tasks/test.mjs
```

When all six pass, stop the clock. `finish.mjs` runs the test, then writes `l25.3.minutes` (whole minutes since `start.mjs`, rounded up), `l25.3.tasks_passed` and `l25.3.limit_minutes`. A time over 40 minutes is recorded, not failed: it is the number to beat next time. `node challenges/lab-25-3-ckad-tasks/run.mjs` shows the clock and the tasks passed so far without recording anything.

```bash
node challenges/lab-25-3-ckad-tasks/finish.mjs
node toolkit/facts.js l25.3
git add challenges/lab-25-3-ckad-tasks/answers challenges/lab-25-3-ckad-tasks/notes.md facts.json
git commit -m "Lab 25.3: CKAD style tasks"
node toolkit/cluster.mjs delete kc-c25
```

In `notes.md`, write for each task the minutes it took and the command that saved you the most time. That list is what you practise before the next attempt. To check only your three files, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-25-3-ckad-tasks/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Nothing: no port is published. The node pulls the images through Docker Desktop's network. |
| Linux, or Docker Engine in WSL2 | The same. In WSL2, run every command inside WSL2. |
| GitHub Codespace | The same commands. Time yourself the same way; a slower machine adds a little to the rollouts. |

## If it does not work

| What you see | Likely cause | What to do |
|---|---|---|
| The object exists but the test says it is missing | It went to `default` because `-n ckad` was left out | Delete it there and create it again with `-n ckad` |
| `set image` says it cannot find a container named `web` | `kubectl create deployment` names the container after the image | Read the name with `kubectl get deployment web -n ckad -o jsonpath='{.spec.template.spec.containers[*].name}'`, then use `nginx=nginx:1.28` |
| The cpu request is 200m after `set resources` | Only limits were set, so the limit was copied as the request | Set `--requests` and `--limits` in the same command |
| The CronJob schedule expands into file names | The schedule was not quoted, so the shell read the stars | Put the schedule in single quotes |
| The Pod change is refused with a message about immutable fields | Most Pod fields cannot change after creation | Delete the Pod and apply the file again |
| The traffic test from `role=frontend` fails on kind | The `from` list has a `namespaceSelector` item, or the selectors are swapped | Keep one `podSelector` in `from` and `app=web` at the top |
| `start.mjs` stops before the clock starts | The context is not `kind-kc-c25` | Run `kubectl config use-context kind-kc-c25` |

## Cleanup

`node toolkit/cluster.mjs delete kc-c25`. The three images stay in Docker's cache on your machine.
