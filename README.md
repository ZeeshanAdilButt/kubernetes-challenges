# kubernetes-challenges

The hands-on half of **Kubernetes in Practice**. Each challenge gives you a small kind cluster on your own machine, a broken or missing piece of a real setup, and a script that measures what happens. You fix the files, run the experiment, and the numbers land in `facts.json`, which the tests check. Nothing here talks to a cloud account or to any cluster you did not create for the challenge.

You meet one service the whole way through: `daftar-api`, the small Node.js service from Docker in Practice, and in the capstone its web front `daftar-web` and a Postgres database.

## Start here

```bash
git clone https://github.com/your-github-name/kubernetes-challenges.git
cd kubernetes-challenges
node toolkit/check-setup.mjs
```

`check-setup.mjs` prints one line per tool (`ok`, `FAIL` or `info`) and writes the `c0.p1` facts. Fix every `FAIL` before challenge 0. The chapter for challenge 0 has the install commands.

What you need: Node.js 24, Docker with cgroup version 2, kind v0.33.0, kubectl 1.36 to 1.38 (the course uses v1.37.2), and from challenge 9 on Helm v4. Challenges with a LoadBalancer Service or a Gateway also use cloud-provider-kind v0.12.0 in a second terminal. No npm install: the toolkit has no dependencies.

## Three ways to run it

Pick one and stay with it for a whole challenge: every command, `docker stop` and `docker start` included, must run in the same place as the cluster.

| Path | Who it is for | What is different |
|---|---|---|
| **Laptop with Docker Desktop** (macOS or Windows) | the usual setup | kind runs inside Docker Desktop's hidden Linux machine, so every node shares the memory you give Docker; `check-setup.mjs` prints it, and the three-node challenges say what they need. A LoadBalancer address is not reachable from your laptop directly; cloud-provider-kind publishes a `localhost` port instead, and the toolkit's `serviceAddress()` finds it. On Windows, run cloud-provider-kind in an administrator terminal. |
| **Linux, or Docker Engine inside WSL2** | Linux machines, and Windows users who run Docker Engine in WSL2 | Load balancer addresses are reachable directly. Run `sudo cloud-provider-kind`. For three nodes you may need `sudo sysctl fs.inotify.max_user_watches=524288` and `sudo sysctl fs.inotify.max_user_instances=512`. In WSL2, run everything inside WSL2. |
| **GitHub Codespace** | no local Docker, cgroup version 1, or a locked laptop | Open the repository in a Codespace: `.devcontainer/` installs Docker in Docker, kubectl, kind and Helm at the pinned versions on the 2-core machine. The commands are the same. Open a second terminal from the terminal panel when a challenge asks for one. |

## Safety rules (the toolkit enforces them)

1. **The context guard.** Every script calls `guard(N)` from `toolkit/kube.js` first. It reads `kubectl config current-context` from your kubeconfig, sends nothing to any cluster, and stops unless the context is exactly `kind-kc-c<N>` for that challenge. After it passes, every kubectl call the script makes is pinned to that context. A work or school cluster in your kubeconfig can never be touched.
2. **One cluster per challenge**, named `kc-c<N>`, created by `node toolkit/cluster.mjs create kc-c<N>` and deleted by `node toolkit/cluster.mjs delete kc-c<N>`. Delete removes that cluster and its context only. The toolkit never runs `docker system prune` and never deletes anything across all namespaces. Remove the images a challenge loaded by their full names, as its README says.
3. **Memory is capped.** Challenges 0 to 5 get the toolkit's LimitRange (`toolkit/limitrange.yaml`), which gives any container without its own numbers a 256Mi limit. From challenge 6 on, every Pod sets its own requests and limits.
4. **Pinned versions.** The kind node image is pinned by digest in `toolkit/kind/`. Images use version tags, never `:latest`.
5. **No real secrets.** Every password in this repository is a made-up value for a throwaway kind cluster, and says so. Never put a real password or token in a file here: `facts.json` and your commits are meant to be pushed.
6. **Scripts in node containers stay in their cluster.** `dockerExec()` refuses any container that is not a node of the guarded cluster (`kc-c<N>-...`).

## How a challenge works

```
challenges/challenge-N-name/part-M-name/
  README.md       why it matters, the idea, then a table of exact commands
  *.yaml          the manifests you fix or write
  run.mjs         the experiment: applies, measures, writes facts
  test.mjs        node:test checks of your files and your facts
  results.md      what the reference run printed
  prediction.json your guess, committed before you measure (some parts)
```

A part takes 30 to 60 minutes. The usual loop:

```bash
node --test challenges/challenge-N-name/part-M-name/test.mjs   # fails on the starter, and says why
# fix the files
node challenges/challenge-N-name/part-M-name/run.mjs            # measures, writes facts
node --test challenges/challenge-N-name/part-M-name/test.mjs   # passes
node toolkit/facts.js cN.pM                                     # shows your numbers
git add facts.json challenges/challenge-N-name && git commit -m "Challenge N part M"
```

Facts are named `c<N>.p<M>.<what>` with the unit in the name, for example `c1.p2.recover_s` or `c5.p3.failed_requests`. Times are measured, never estimated; where timing matters the script keeps the median of three runs.

## The toolkit

| File | What it gives you |
|---|---|
| `toolkit/check-setup.mjs` | versions, cgroup version, Docker memory and disk, current context; writes the `c0.p1` facts |
| `toolkit/cluster.mjs` | `create kc-c<N> [--nodes 1\|3] [--image <ref>] [--config <file>]` and `delete kc-c<N>` |
| `toolkit/kube.js` | `guard(N)`, `guardContexts(names)`, `kubectl()`, `kubectlRun()`, async versions, `waitFor()`, `serviceAddress()`, `portForward()`, `dockerExec()`, `moveManifestsOut()`, `moveManifestsBack()`, `waitForApi()`, `requestedCpuMillis()`, `compareResourceVersions()` |
| `toolkit/facts.js` | `writeFacts()`, `readFacts()`; `node toolkit/facts.js c5.p1` prints facts by prefix |
| `toolkit/load.js` | `node toolkit/load.js <url> --rate <per second> --seconds <n>` prints sent, ok, failed and failures by kind; `startLoad()` for scripts |
| `toolkit/yaml.js` | a small YAML reader the tests use to check your manifests without a cluster |
| `toolkit/kind/` | `one-node.yaml` and `three-node.yaml` |
| `toolkit/limitrange.yaml` | the LimitRange of the early challenges |
| `apps/daftar-api/` | the service, its Dockerfile (user 10001), every route the challenges use |
| `apps/daftar-web/` | the capstone's web front |

Build the service once per challenge that needs it, and load it into that challenge's cluster:

```bash
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c<N>
```

No registry is needed until the capstone.

## Checking the toolkit itself

```bash
node --test toolkit/*.test.mjs
```

These tests need no Docker and no cluster.
