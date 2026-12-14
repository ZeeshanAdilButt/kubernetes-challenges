# Challenge 14, part 4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0 with three nodes, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, cloud-provider-kind v0.12.0 and Node.js 24, Docker Engine 28.0.4. Run 49316736647 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core, with the challenge files from main after PR 298 (Chart.yaml quoted, helm test waits, README steps 10b and 10c). Times are the measurements of a shared runner, not of a laptop.

Needs a person, and was skipped: the five-minute recording, the link to it, and the link to a green CI run of `kapra.yml` (a repository of the learner's own, README steps 2, 9 and 10: the tag `capstone-v1` and its push). Also checked only by hand on GitHub (the four points `run.mjs` lists): the repository is public, the recording opens without a login, the CI run is green on the tagged commit, the tag is pushed. Nothing was pushed to any other repository. The two lines in `DEFENCE.md` say so in plain words instead of holding a link.

The six answers are the reference text with this run's own numbers put in (ci/ref-runs-b3/fill-docs.mjs), so the answers are not a person's own words.

Key numbers: `run.mjs` prints run 24 of 24, secure 16 of 16, ship 33 of 33, rollout 4 of 4, break 6 of 6, defend 2 of 4 (the missing Recording line, then the CI run line), and **10** numbers in DEFENCE.md that match the facts (6 needed). The checklist is 85 of 87. The test passes 85 of 87: the only two failures are `Recording line holds one https link` and `CI run line holds a link to a GitHub Actions run`, both of which check what only a person can supply.

```text
Part 4: defend it
============================================================


# Step 1: the test, with DEFENCE.md written from this run's numbers (recording and CI links empty)
$ cat challenges/challenge-14-capstone/DEFENCE.md
# Kapra defence

Recording: none, a person has to record this (the reference run had nobody at the keyboard)
CI run: none, kapra.yml was not pushed to any repository (the reference run ran ci-local.mjs only)

Answer each question in your own words, 40 words or more, with your own numbers from facts.json. Keep the six headings exactly as they are.

Answers written for the reference run: every number is this run's own, from facts.json. The recording and CI links are empty because they need a person and a repository of their own.

## How does a rolling update avoid downtime?

A rolling update replaces Pods a few at a time, and a Pod gets traffic only after its readiness probe passes. In Kapra, maxUnavailable 0 keeps every old copy until a new one is ready, the preStop sleep of 5 s lets the endpoints drop a Pod before it stops, and the grace period lets it finish. My release from 1.0.0 to 1.1.0 took 6.3 s with 0 failed requests.

## Should the database run in the cluster?

On this laptop it does, as a StatefulSet with a claim, and the data survived: 6 items before, 6 after a second migration and 6 after postgres-0 was deleted. But the volume is tied to one node, so stopping that node stops the database, and there are no backups. For a real shop I would use a managed database with a standby and tested restores, and keep the cluster for the stateless parts.

## How do you limit what a Pod can do?

The namespace enforces the restricted profile, so every container runs as a non-root user with no privilege escalation, all capabilities dropped and the RuntimeDefault seccomp profile; a root Pod was refused. A default deny NetworkPolicy blocks all traffic, then I allow only web from outside, web to api, api and the Job to Postgres, and DNS. The probe Pod could reach neither Postgres nor the api. Requests and limits cap memory at 1344 MiB.

## Describe a safe deploy pipeline for Kubernetes.

Every change goes through a pull request. CI lints the chart, builds both images, creates a throwaway kind cluster, installs the chart with --wait and runs helm test, with every action pinned to a commit SHA. The laptop release then uses the same chart with images by digest from the registry, and the values file with the digests is committed first. CI tests tags, not those digests, which is its limit.

## How do you patch every node without downtime?

One node at a time: cordon, drain, patch, uncordon. Each PodDisruptionBudget allows 1 copy down, so the drain waits until a replacement is ready, and the spread rules with nodeTaintsPolicy Honor keep copies on both workers. My drain took 11.7 s with 0 failed requests and never fewer than 1 ready copy of web or the api. The Postgres node cannot be drained without downtime here, because its volume cannot move.

## Defend your platform: what breaks, how do you know, how do you recover?

A stopped worker cost 96 failed requests before the node was marked NotReady at 44 s, a bad release cost 380 until I rolled back, and a drain cost 0. I know from the load counts and the events, and I recover with the runbook. What it cannot protect against: one laptop, node-local storage, no backups, and a Gateway proxy outside the cluster, which is why web accepts traffic from any source.

$ node --test challenges/challenge-14-capstone/part-4-defend-it/test.mjs
▶ DEFENCE.md
  ✖ Recording line holds one https link (1.266344ms)
  ✖ CI run line holds a link to a GitHub Actions run (0.214374ms)
  ✔ each of the six answers has 40 words or more (0.181867ms)
  ✔ at least six numbers in DEFENCE.md match your facts (found 10) (0.091915ms)
✖ DEFENCE.md (2.996357ms)
▶ parts 1 to 3 still pass
  ✔ part 1: kapra/manifests renders (kubectl kustomize) (1.177124ms)
  ✔ part 1: the Namespace kapra enforces the restricted profile (0.097403ms)
  ✔ part 1: daftar-web: 2 replicas or more, probes, spread (0.15743ms)
  ✔ part 1: daftar-api: no replicas field, probes, spread (0.135459ms)
  ✔ part 1: Service daftar-web: port 80 to 8080 (0.113646ms)
  ✔ part 1: Service daftar-api: port 80 to 8080 (0.171711ms)
  ✔ part 1: HorizontalPodAutoscaler daftar-api (0.068941ms)
  ✔ part 1: StatefulSet postgres with a claim template data (0.036714ms)
  ✔ part 1: Service postgres is headless (0.02727ms)
  ✔ part 1: the migration Job runs migrate.sql from a ConfigMap (0.030845ms)
  ✔ part 1: a default deny, and an egress rule for DNS (0.046087ms)
  ✔ part 1: a budget for web and one for the api, neither blocking every eviction (0.052587ms)
  ✔ part 1: the Gateway and the HTTPRoute (0.030285ms)
  ✔ part 1: every container sets CPU and memory requests and limits (0.022073ms)
  ✔ part 1: the memory limits fit 1536 MiB with the api at maxReplicas (0.019659ms)
  ✔ part 1: every Pod passes the restricted profile's fields (0.019899ms)
  ✔ part 1: no image uses :latest or no tag (0.04784ms)
  ✔ part 1: the Secret comes from a generator (0.024996ms)
  ✔ part 1: kapra/manifests/.gitignore ignores db.env (0.02069ms)
  ✔ part 1: Git tracks no db.env and no password line (0.02045ms)
  ✔ part 1: c14.p1.nodes_ready_count (0.02075ms)
  ✔ part 1: c14.p1.psa_enforce_level (0.019839ms)
  ✔ part 1: c14.p1.psa_root_pod_rejected (0.019038ms)
  ✔ part 1: c14.p1.workloads_ready (0.019588ms)
  ✔ part 1: c14.p1.migrate_complete (0.03421ms)
  ✔ part 1: c14.p1.web_nodes_count (0.02783ms)
  ✔ part 1: c14.p1.api_nodes_count (0.020029ms)
  ✔ part 1: c14.p1.containers_without_limits_count (0.019078ms)
  ✔ part 1: c14.p1.memory_limits_at_max_mb (0.019549ms)
  ✔ part 1: c14.p1.default_deny_present (0.01999ms)
  ✔ part 1: c14.p1.probe_to_postgres_blocked (0.018667ms)
  ✔ part 1: c14.p1.probe_to_api_blocked (0.019068ms)
  ✔ part 1: c14.p1.gateway_status_code (0.018777ms)
  ✔ part 1: c14.p1.hpa_cpu_reported (0.019188ms)
  ✔ part 1: the three item counts are equal and above 0 (0.071164ms)
  ✔ part 1: the volume of postgres-0 is on its node (0.058636ms)
  ✔ part 2: Chart.yaml: name kapra, apiVersion v2 (0.056042ms)
  ✔ part 2: values.yaml keeps the contract keys (0.025678ms)
  ✔ part 2: the chart has templates, a hook Job and a chart test (0.020389ms)
  ✔ part 2: values/kc-c14.yaml runs both images by digest from the local registry (0.023565ms)
  ✔ part 2: values/ci.yaml exists (0.03449ms)
  ✔ part 2: .github/workflows/kapra.yml exists (0.04781ms)
  ✔ part 2: it runs on pull requests and on pushes to main (0.063723ms)
  ✔ part 2: every action is pinned to a full commit SHA (0.0682ms)
  ✔ part 2: it creates a kind cluster (0.049422ms)
  ✔ part 2: it builds both images and loads them into kind (0.062281ms)
  ✔ part 2: it lints, installs with --wait and runs helm test (0.047229ms)
  ✔ part 2: it installs the Gateway API CRDs and waits for them (0.052597ms)
  ✔ part 2: no line names :latest (0.045296ms)
  ✔ part 2: helm lint --strict passes with both values files (0.052367ms)
  ✔ part 2: helm template with values/kc-c14.yaml renders (0.064224ms)
  ✔ part 2: chart: daftar-web: 2 replicas or more, probes, spread (0.061611ms)
  ✔ part 2: chart: daftar-api: no replicas field, probes, spread (0.074068ms)
  ✔ part 2: chart: Service daftar-web: port 80 to 8080 (0.061019ms)
  ✔ part 2: chart: Service daftar-api: port 80 to 8080 (0.051045ms)
  ✔ part 2: chart: HorizontalPodAutoscaler daftar-api (0.055561ms)
  ✔ part 2: chart: StatefulSet postgres with a claim template data (0.051295ms)
  ✔ part 2: chart: Service postgres is headless (0.045397ms)
  ✔ part 2: chart: the migration Job runs migrate.sql from a ConfigMap (0.030244ms)
  ✔ part 2: chart: a default deny, and an egress rule for DNS (0.027781ms)
  ✔ part 2: chart: a budget for web and one for the api, neither blocking every eviction (0.023204ms)
  ✔ part 2: chart: the Gateway and the HTTPRoute (0.025878ms)
  ✔ part 2: chart: every container sets CPU and memory requests and limits (0.023635ms)
  ✔ part 2: chart: the memory limits fit 1536 MiB with the api at maxReplicas (0.023895ms)
  ✔ part 2: chart: every Pod passes the restricted profile's fields (0.039568ms)
  ✔ part 2: chart: no image uses :latest or no tag (0.046308ms)
  ✔ part 2: chart: no Secret, and no password in the render (0.040209ms)
  ✔ part 2: chart: both images by digest (0.041461ms)
  ✔ part 2: chart: --set api.version, db.host and db.secretName change what they should (0.034721ms)
  ✔ part 2: chart: Pod templates that use a chart ConfigMap carry a checksum annotation (0.035482ms)
  ✔ part 2: chart: a test Pod or Job with helm.sh/hook: test (0.034891ms)
  ✔ part 2: c14.p2.failed_requests (0.034661ms)
  ✔ part 2: c14.p2.versions_seen_count (0.034251ms)
  ✔ part 2: c14.p2.images_by_digest (0.022733ms)
  ✔ part 2: c14.p2.helm_test_passed (0.024957ms)
  ✔ part 2: c14.p2.helm_revision (0.038667ms)
  ✔ part 2: c14.p2.ci_local_ok (0.025778ms)
  ✔ part 3: prediction.json holds three whole numbers (0.023744ms)
  ✔ part 3: RUNBOOK.md keeps its four entries, five lines each, no TODO (0.02737ms)
  ✔ part 3: each drill's entry holds that drill's failed requests (0.024286ms)
  ✔ part 3: drill 1: the shop served again, and the node was not the Postgres node (0.024586ms)
  ✔ part 3: drill 2: rolled back to a newer revision with the good api version (0.03402ms)
  ✔ part 3: drill 3: a drain with no failed request (0.023234ms)
✔ parts 1 to 3 still pass (6.67286ms)
ℹ tests 87
ℹ suites 2
ℹ pass 85
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 680.660151

✖ failing tests:

test at challenges/challenge-14-capstone/part-4-defend-it/test.mjs:17:39
✖ Recording line holds one https link (1.266344ms)
  AssertionError [ERR_ASSERTION]: the Recording: line must hold exactly one https link to your recording
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-4-defend-it/test.mjs:17:65)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9
      at Array.map (<anonymous>) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
[... 24 more lines of this output left out of this file; the full log is in the artifact ...]
# Step 2 needs a person: recording five minutes in one take, and a link to a green CI run. Neither exists here.
# Steps 3 and 4: run.mjs, the facts
$ node challenges/challenge-14-capstone/part-4-defend-it/run.mjs
context guard: ok (kind-kc-c14)
run      24 of 24 ok
secure   16 of 16 ok
ship     33 of 33 ok
rollout  4 of 4 ok
break    6 of 6 ok
defend   2 of 4 ok   first missing: the Recording: line must hold exactly one https link to your recording
numbers in DEFENCE.md that match your facts: 10 (6 needed)

only GitHub can show these, so check them yourself before the gate:
  1. the repository is public
  2. the recording opens without a login
  3. the CI run of kapra.yml on the commit you tag is green
  4. the tag capstone-v1 is pushed (git push origin capstone-v1)

checklist: 85 of 87 ok; facts written: c14.p4

$ node toolkit/facts.js c14.p4
c14.p4.checklist_passed_count        = 85
c14.p4.checklist_total_count         = 87
c14.p4.defence_failing_count         = 2
c14.p4.defence_numbers_matched_count = 10
c14.p4.runbook_failing_count         = 0

# Steps 5 to 8: the test, commit (nothing is pushed)
$ node --test challenges/challenge-14-capstone/part-4-defend-it/test.mjs
▶ DEFENCE.md
  ✖ Recording line holds one https link (1.27704ms)
  ✖ CI run line holds a link to a GitHub Actions run (0.214694ms)
  ✔ each of the six answers has 40 words or more (0.170359ms)
  ✔ at least six numbers in DEFENCE.md match your facts (found 10) (0.091274ms)
✖ DEFENCE.md (2.967245ms)
▶ parts 1 to 3 still pass
  ✔ part 1: kapra/manifests renders (kubectl kustomize) (1.3317ms)
  ✔ part 1: the Namespace kapra enforces the restricted profile (0.113877ms)
  ✔ part 1: daftar-web: 2 replicas or more, probes, spread (0.120407ms)
  ✔ part 1: daftar-api: no replicas field, probes, spread (0.19158ms)
  ✔ part 1: Service daftar-web: port 80 to 8080 (0.123701ms)
  ✔ part 1: Service daftar-api: port 80 to 8080 (0.178301ms)
  ✔ part 1: HorizontalPodAutoscaler daftar-api (0.077674ms)
  ✔ part 1: StatefulSet postgres with a claim template data (0.049172ms)
  ✔ part 1: Service postgres is headless (0.031957ms)
  ✔ part 1: the migration Job runs migrate.sql from a ConfigMap (0.025607ms)
  ✔ part 1: a default deny, and an egress rule for DNS (0.051075ms)
  ✔ part 1: a budget for web and one for the api, neither blocking every eviction (0.054811ms)
  ✔ part 1: the Gateway and the HTTPRoute (0.028231ms)
  ✔ part 1: every container sets CPU and memory requests and limits (0.048461ms)
  ✔ part 1: the memory limits fit 1536 MiB with the api at maxReplicas (0.030214ms)
  ✔ part 1: every Pod passes the restricted profile's fields (0.022073ms)
  ✔ part 1: no image uses :latest or no tag (0.022573ms)
  ✔ part 1: the Secret comes from a generator (0.023885ms)
  ✔ part 1: kapra/manifests/.gitignore ignores db.env (0.02061ms)
  ✔ part 1: Git tracks no db.env and no password line (0.035853ms)
  ✔ part 1: c14.p1.nodes_ready_count (0.032037ms)
  ✔ part 1: c14.p1.psa_enforce_level (0.024276ms)
  ✔ part 1: c14.p1.psa_root_pod_rejected (0.022353ms)
  ✔ part 1: c14.p1.workloads_ready (0.020109ms)
  ✔ part 1: c14.p1.migrate_complete (0.040339ms)
  ✔ part 1: c14.p1.web_nodes_count (0.02054ms)
  ✔ part 1: c14.p1.api_nodes_count (0.02081ms)
  ✔ part 1: c14.p1.containers_without_limits_count (0.019619ms)
  ✔ part 1: c14.p1.memory_limits_at_max_mb (0.02042ms)
  ✔ part 1: c14.p1.default_deny_present (0.019809ms)
  ✔ part 1: c14.p1.probe_to_postgres_blocked (0.0201ms)
  ✔ part 1: c14.p1.probe_to_api_blocked (0.021461ms)
  ✔ part 1: c14.p1.gateway_status_code (0.019659ms)
  ✔ part 1: c14.p1.hpa_cpu_reported (0.025607ms)
  ✔ part 1: the three item counts are equal and above 0 (0.082301ms)
  ✔ part 1: the volume of postgres-0 is on its node (0.062091ms)
  ✔ part 2: Chart.yaml: name kapra, apiVersion v2 (0.066267ms)
  ✔ part 2: values.yaml keeps the contract keys (0.04063ms)
  ✔ part 2: the chart has templates, a hook Job and a chart test (0.031115ms)
  ✔ part 2: values/kc-c14.yaml runs both images by digest from the local registry (0.037545ms)
  ✔ part 2: values/ci.yaml exists (0.02724ms)
  ✔ part 2: .github/workflows/kapra.yml exists (0.059817ms)
  ✔ part 2: it runs on pull requests and on pushes to main (0.070283ms)
  ✔ part 2: every action is pinned to a full commit SHA (0.077013ms)
  ✔ part 2: it creates a kind cluster (0.0548ms)
  ✔ part 2: it builds both images and loads them into kind (0.064564ms)
  ✔ part 2: it lints, installs with --wait and runs helm test (0.046067ms)
  ✔ part 2: it installs the Gateway API CRDs and waits for them (0.056863ms)
  ✔ part 2: no line names :latest (0.06868ms)
  ✔ part 2: helm lint --strict passes with both values files (0.049733ms)
  ✔ part 2: helm template with values/kc-c14.yaml renders (0.056233ms)
  ✔ part 2: chart: daftar-web: 2 replicas or more, probes, spread (0.059908ms)
  ✔ part 2: chart: daftar-api: no replicas field, probes, spread (0.070964ms)
  ✔ part 2: chart: Service daftar-web: port 80 to 8080 (0.055201ms)
  ✔ part 2: chart: Service daftar-api: port 80 to 8080 (0.053298ms)
  ✔ part 2: chart: HorizontalPodAutoscaler daftar-api (0.061901ms)
  ✔ part 2: chart: StatefulSet postgres with a claim template data (0.059768ms)
  ✔ part 2: chart: Service postgres is headless (0.060629ms)
  ✔ part 2: chart: the migration Job runs migrate.sql from a ConfigMap (0.033339ms)
  ✔ part 2: chart: a default deny, and an egress rule for DNS (0.026909ms)
  ✔ part 2: chart: a budget for web and one for the api, neither blocking every eviction (0.023474ms)
  ✔ part 2: chart: the Gateway and the HTTPRoute (0.033489ms)
  ✔ part 2: chart: every container sets CPU and memory requests and limits (0.043393ms)
  ✔ part 2: chart: the memory limits fit 1536 MiB with the api at maxReplicas (0.02708ms)
  ✔ part 2: chart: every Pod passes the restricted profile's fields (0.025638ms)
  ✔ part 2: chart: no image uses :latest or no tag (0.024706ms)
  ✔ part 2: chart: no Secret, and no password in the render (0.024005ms)
  ✔ part 2: chart: both images by digest (0.023525ms)
  ✔ part 2: chart: --set api.version, db.host and db.secretName change what they should (0.024335ms)
  ✔ part 2: chart: Pod templates that use a chart ConfigMap carry a checksum annotation (0.023284ms)
  ✔ part 2: chart: a test Pod or Job with helm.sh/hook: test (0.025086ms)
  ✔ part 2: c14.p2.failed_requests (0.022993ms)
  ✔ part 2: c14.p2.versions_seen_count (0.023324ms)
  ✔ part 2: c14.p2.images_by_digest (0.023244ms)
  ✔ part 2: c14.p2.helm_test_passed (0.024056ms)
  ✔ part 2: c14.p2.helm_revision (0.026068ms)
  ✔ part 2: c14.p2.ci_local_ok (0.024436ms)
  ✔ part 3: prediction.json holds three whole numbers (0.038246ms)
  ✔ part 3: RUNBOOK.md keeps its four entries, five lines each, no TODO (0.033148ms)
  ✔ part 3: each drill's entry holds that drill's failed requests (0.031756ms)
  ✔ part 3: drill 1: the shop served again, and the node was not the Postgres node (0.039988ms)
  ✔ part 3: drill 2: rolled back to a newer revision with the good api version (0.069532ms)
  ✔ part 3: drill 3: a drain with no failed request (0.043754ms)
✔ parts 1 to 3 still pass (7.073988ms)
ℹ tests 87
ℹ suites 2
ℹ pass 85
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 636.857187

✖ failing tests:

test at challenges/challenge-14-capstone/part-4-defend-it/test.mjs:17:39
✖ Recording line holds one https link (1.27704ms)
  AssertionError [ERR_ASSERTION]: the Recording: line must hold exactly one https link to your recording
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-4-defend-it/test.mjs:17:65)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9
      at Array.map (<anonymous>) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
[... 24 more lines of this output left out of this file; the full log is in the artifact ...]
$ git add challenges/challenge-14-capstone facts.json && git commit -m "Capstone part 4: the defence"
[main eb1871a] Capstone part 4: the defence
 1 file changed, 6 insertions(+), 1 deletion(-)

# Steps 9 and 10 (the tag and its push) need a green kapra.yml on GitHub and are not done here.
```
