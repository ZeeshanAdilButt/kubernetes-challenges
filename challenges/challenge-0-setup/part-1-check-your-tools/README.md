# Challenge 0, part 1: check your tools

On a new laptop, `kind` can be missing, `kubectl` can be three versions too old, or Docker can use cgroup v1 and refuse every cluster. Any of these fails a challenge before it teaches you anything. This part finds them in one command, before you create a cluster.

## The idea

`toolkit/check-setup.mjs` runs read-only checks and prints one line per check: the check, its status (`ok`, `FAIL` or `info`) and a detail. It writes what it found to `facts.json` as the `c0.p1` facts. The test reads only those facts, so it needs no cluster. You edit no file in this part. The test fails first on purpose, because `facts.json` has no `c0.p1` facts yet.

| Check | Fails when |
|---|---|
| `Node.js 24` | the major version is not 24 |
| `Docker engine reachable` | `docker version` gets no answer from the engine |
| `Docker cgroup version 2` | Docker reports cgroup v1 (take the Codespace path) |
| `kind v0.33.0` | kind is missing or another version |
| `kubectl 1.36 to 1.38` | kubectl is missing or its minor version is outside 36 to 38 |
| `Memory Docker can use` | never (`info`) |
| `Free disk for Docker` | never; `info` below 10 GB, the toolkit's own margin |
| `Current kubectl context` | never (`info`) |

## Steps

Run every command from the root of your repository.

| Step | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-0-setup/part-1-check-your-tools/test.mjs` | Fails, names the missing facts and ends with "run node toolkit/check-setup.mjs". |
| 2 | `node toolkit/check-setup.mjs` | One line per check; writes eight `c0.p1` facts. Exit 1 if any line says `FAIL`. |
| 3 | `node --test challenges/challenge-0-setup/part-1-check-your-tools/test.mjs` | Passes when no line said `FAIL`. |

Install commands for kind v0.33.0 and kubectl v1.37.2 are in chapter 2.3. Check them with `kind version` and `kubectl version --client`.

## Facts

`c0.p1.node_major`, `c0.p1.docker_engine_version`, `c0.p1.cgroup_version`, `c0.p1.kind_version`, `c0.p1.kubectl_client_version`, `c0.p1.docker_mem_total_mb`, `c0.p1.disk_free_gb`, `c0.p1.failed_checks`.

The test passes when `c0.p1.failed_checks` is 0, `c0.p1.kind_version` is `v0.33.0`, the minor of `c0.p1.kubectl_client_version` is 36, 37 or 38 and `c0.p1.cgroup_version` is 2.

## What is different on Docker Desktop, WSL2 and Codespaces

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | `Memory Docker can use` is the size of Docker Desktop's virtual machine, not your laptop. Docker's data folder is inside that machine, so the disk line measures the disk of this repository instead and says so. |
| Docker Engine in WSL2 | The same two points, for WSL2's virtual machine. cgroup v1 shows up most often here: if that check fails, take the Codespace path. |
| Codespace | The dev container brings Docker in Docker, kind v0.33.0, kubectl v1.37.2 and Node 24, so every check should say `ok`. |

Nothing in this part changes Docker or any cluster: the checks only read.
