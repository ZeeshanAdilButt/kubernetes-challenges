# Lab 21.4: services that cannot find each other

Every Pod of Kapra says Running, no object shows an error, and the shop page does not load. That is the most common shape of a connection fault in Kubernetes: everything looks healthy on its own, and the link between two healthy things is wrong. This lab trains the habit that finds such faults fast: read the evidence at each hop before you change anything. Chapter 21.4 is the full text.

## The task

Kapra runs in two namespaces now. `daftar-web` and `daftar-api` are in `kapra`, and Postgres moved to `kapra-data` last week. After a busy week in which four people each made one small change, four links are broken somewhere on the path of a request: from a visitor to the door, from the door to the web page, from the web page to the api and from the api to the database.

Find each fault from evidence, before you change anything. For each one, write three lines in `evidence.md`: the symptom, the command whose output showed the cause, and the fix. Then fix it in the manifests under `kapra/` and apply them. You are done when:

- a LoadBalancer Service `daftar-web` in `kapra` reaches the 2 web Pods, and no stray copy is left anywhere else;
- the web Pods call the api on the port its Service offers, and the Service `daftar-api` itself is unchanged;
- the Service `daftar-api` reaches the 2 api Pods, and will still reach them after the next release;
- the api calls Postgres by a name that works from `kapra`, and no new Service was added to fake it;
- `evidence.md` has four entries, each with a kubectl command, `kubectl diff -f` on `kapra/` prints nothing, and on your own cluster the page answers 200 through the door.

The ideas come from chapters 3.3 (a selector must match every label it names), 4.2 (a Service selects Pods only in its own namespace, and a short name is looked up in the caller's namespace), 4.3 (callers use the Service `port`, not the `targetPort`) and 11.2 (the method, written down in full). Read the EndpointSlice first at every hop. Change one thing, then read again.

## What it uses

- Cluster `kc-c21`, one node, context `kind-kc-c21`. Every lab of module 21 deletes and creates it again. Every script runs the context guard first and stops on any other context.
- Images `daftar-api:1.1.0` (this morning's release) and `daftar-web:1.0.0`, built from `apps/` and loaded into the cluster; `postgres:18.6-alpine` and `busybox:1.37.0`, pulled by the node.
- cloud-provider-kind v0.12.0 in a second terminal, for the door.
- `kapra/` holds the team's manifests as they are after the busy week, faults included. `evidence.md` has one heading per hop for you to fill in. The headings name hops, not causes.

## Commands

| Step | Command |
|---|---|
| Is an old cluster there? | `kind get clusters` |
| Delete it (only if the list shows `kc-c21`) | `node toolkit/cluster.mjs delete kc-c21` |
| Create a clean cluster | `node toolkit/cluster.mjs create kc-c21` |
| Check the context | `kubectl config current-context` (must print `kind-kc-c21`) |
| Build the images | `docker build -t daftar-api:1.1.0 apps/daftar-api` and `docker build -t daftar-web:1.0.0 apps/daftar-web` |
| Load them | `kind load docker-image daftar-api:1.1.0 --name kc-c21` and `kind load docker-image daftar-web:1.0.0 --name kc-c21` |
| Let the node carry a load balancer | `kubectl --context kind-kc-c21 label node kc-c21-control-plane node.kubernetes.io/exclude-from-external-load-balancers-` |
| Start the clock, apply the broken state | `node challenges/lab-21-4-services-cannot-connect/start.mjs` |
| Build the door (second terminal, leave it running) | `sudo cloud-provider-kind` |
| Where do the Pods run? | `kubectl get pods -A -l 'app in (daftar-web,daftar-api,postgres)'` |
| Where do the Services live? | `kubectl get services -A` |
| What does each Service reach? | `kubectl get endpointslices -n kapra` |
| Which labels do the Pods carry? | `kubectl get pods -n kapra --show-labels` |
| What does the web page call? | `kubectl --context kind-kc-c21 set env deployment/daftar-web -n kapra --list` |
| Ask DNS from inside `kapra` | `kubectl --context kind-kc-c21 run probe -n kapra --rm -it --restart=Never --image=busybox:1.37.0 -- nslookup postgres` |
| Call the api from inside `kapra` | `kubectl --context kind-kc-c21 run probe -n kapra --rm -it --restart=Never --image=busybox:1.37.0 -- wget -q -O - -T 3 http://daftar-api/` |
| Apply your fixes | `kubectl --context kind-kc-c21 apply -f challenges/lab-21-4-services-cannot-connect/kapra/` |
| Check | `node --test challenges/lab-21-4-services-cannot-connect/test.mjs` |
| Commit | `git add challenges/lab-21-4-services-cannot-connect facts.json`, `git commit -m "Lab 21.4: four connection faults, found from evidence"`, `git push` |
| Delete the cluster | `node toolkit/cluster.mjs delete kc-c21` |
| Any load balancer container left? | `docker ps --filter name=kindccm` |

These are the kinds of commands that find the faults; which output shows which fault is your part. Fix each fault in the files under `kapra/`, apply them, and delete any object that should not exist by its name and namespace.

`start.mjs` writes the time you started (`l21.4.started_at`) to `facts.json`; `start.mjs --again` starts the clock again. It applies the namespaces, creates the Secret `kapra-db` in `kapra` and in `kapra-data` by command with a made-up value, applies the manifests as the team left them (the door with `-n default`, as the team did) and waits for the three rollouts. It ends with `the shop is running, and the page does not load`.

The test checks your files first, then the objects as the desktop lab does, from the door inward, then sends real traffic: a throwaway Pod in `kapra` (`busybox:1.37.0`, deleted by the test) calls the api by its Service name and looks up the database name, a port-forward calls `GET /items` on the api, and a request through the door must load the page. It reads `evidence.md` last, and fails if a hop has no kubectl command, then runs `kubectl diff -f kapra/`. Its messages name what is broken, never the fix. When every check passes, it writes `l21.4.minutes` (on the first full pass only), `l21.4.web_status_code`, `l21.4.items_status_code`, `l21.4.evidence_entries` and `l21.4.passed`. `node toolkit/facts.js l21.4` shows them. `node challenges/lab-21-4-services-cannot-connect/run.mjs` reads every hop again at any time, without the checks and without changing anything.

To check only your files, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-21-4-services-cannot-connect/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | The door's address is inside Docker Desktop's virtual machine. cloud-provider-kind maps a `localhost` port instead, and the test finds it (as in chapter 4.6). On Windows, run cloud-provider-kind in an administrator shell. |
| Linux, or Docker Engine in WSL2 | The door's address answers directly. Run `sudo cloud-provider-kind`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | The same commands. Open a second terminal from the terminal panel for cloud-provider-kind. |

## If it does not work

| You see | Do this |
|---|---|
| `kubectl apply` puts a Service into `default` again | The file has no `namespace:` in its metadata. Add it, apply, and delete the copy in `default`. |
| The selector is right, and the EndpointSlice is still empty | Check the namespace of the Service against the namespace of the Pods. |
| `wget` from the probe Pod times out on `http://daftar-api:8080/` | That is the Pod port. Callers use the Service port, 80. |
| It works now, and it broke after a redeploy | The selector held a version. Keep only `app: daftar-api` in it. |
| `nslookup postgres` from `kapra` says NXDOMAIN | The short name is looked up in `kapra`. Use `postgres.kapra-data`. |
| `nslookup postgres.kapra-data` says NXDOMAIN, and the Service exists | The `nslookup` in busybox does not try the search domains for a name that has a dot. Ask for the full name, `postgres.kapra-data.svc.cluster.local`. The test does the same. `wget` and your api use the C library, which does try the search domains, so `postgres.kapra-data` still works in `DB_URL`. |
| The test says an evidence entry has no command | Write the kubectl command whose output showed the cause, not only the fix. |
| `kubectl run -it` fails on Git Bash for Windows | Run it from PowerShell, or drop `-t` and keep `-i`. |

## Cleanup

Stop cloud-provider-kind with Ctrl+C, then delete the cluster: `node toolkit/cluster.mjs delete kc-c21`. It deletes that cluster and its context only. Then run `docker ps --filter name=kindccm`: a container left from this lab can be removed by its full name with `docker rm -f <full name>`. Never remove containers by a pattern.

The password in this lab is a made-up value for a throwaway kind cluster. Never put a real password in a file here.
