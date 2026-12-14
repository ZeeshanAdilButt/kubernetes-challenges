# Challenge 14, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0 with three nodes, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, cloud-provider-kind v0.12.0 and Node.js 24, Docker Engine 28.0.4. Run 49305693387 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used, labelled DIAGNOSTIC in the record. (1) The given `Chart.yaml` (and the reference one) has `description: Kapra, the shop: daftar-web, ...` with a colon and a space, which is not valid YAML, so `helm lint` and every helm command fail; the script quoted that one line (challenge-bugs-batch3.md, bug 2). (2) `run.mjs` runs `helm test` while `helm upgrade --wait` is still finishing, which can leave the release in `pending-upgrade`; this run ended with revision 2 deployed, but two earlier runs (49280060175 and 49294668566) ended with it pending (challenge-bugs-batch3.md, bug 3); the script now repairs that if it happens, and did not need to here. The first release of an earlier run also measured 1 failed request of 209 (a flake, bug notes 5); this run measured 0 of 216. The CI link of README step 27 needs a repository and was not done: `kapra.yml` was checked with `ci-local.mjs` only, and its three action SHAs are written from memory and not checked.

Key numbers: images pushed to the local registry and released by digest (`localhost:5001/...@sha256:...`); the release of 1.1.0 under about 20 requests a second: **216** requests, **0** failed, versions seen 1.0.0 **179** and 1.1.0 **37**, rollout **3.9 s**; `helm test` passed; Helm revision **2**; `ci-local.mjs`: every check ok. The test passes (41 of 41).

```text
Part 2: ship it
============================================================


# Step 1: the test fails (part 2 is not written yet)
$ node --test challenges/challenge-14-capstone/part-2-ship-it/test.mjs
▶ static: the chart files, the values and the workflow
  ✔ Chart.yaml: name kapra, apiVersion v2 (0.623831ms)
  ✔ values.yaml keeps the contract keys (0.095101ms)
  ✖ the chart has templates, a hook Job and a chart test (0.436326ms)
  ✖ values/kc-c14.yaml runs both images by digest from the local registry (0.120533ms)
  ✖ values/ci.yaml exists (0.096139ms)
  ✖ .github/workflows/kapra.yml exists (0.07376ms)
✖ static: the chart files, the values and the workflow (2.406477ms)
▶ static: the chart rendered with helm template
  ✖ helm lint --strict passes with both values files (0.212779ms)
  ✖ helm template with values/kc-c14.yaml renders (0.13974ms)
✖ static: the chart rendered with helm template (0.569143ms)
▶ live: the facts of part-2-ship-it/run.mjs and ci-local.mjs
  ✖ c14.p2.failed_requests (0.286036ms)
  ✖ c14.p2.versions_seen_count (0.155416ms)
  ✖ c14.p2.images_by_digest (0.142454ms)
  ✖ c14.p2.helm_test_passed (0.08735ms)
  ✖ c14.p2.helm_revision (0.054113ms)
  ✖ c14.p2.ci_local_ok (0.054164ms)
✖ live: the facts of part-2-ship-it/run.mjs and ci-local.mjs (1.034539ms)
ℹ tests 14
ℹ suites 3
ℹ pass 2
ℹ fail 12
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 173.569542

✖ failing tests:

test at challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:40
✖ the chart has templates, a hook Job and a chart test (0.436326ms)
  AssertionError [ERR_ASSERTION]: kapra/chart has no templates/: write the chart from your part 1 manifests
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:66)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:40
✖ values/kc-c14.yaml runs both images by digest from the local registry (0.120533ms)
  AssertionError [ERR_ASSERTION]: write kapra/values/kc-c14.yaml with web.image and api.image by digest
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:66)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:40
✖ values/ci.yaml exists (0.096139ms)
  AssertionError [ERR_ASSERTION]: write kapra/values/ci.yaml with the tags the CI job builds
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:66)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:40
✖ .github/workflows/kapra.yml exists (0.07376ms)
  AssertionError [ERR_ASSERTION]: write .github/workflows/kapra.yml at the root of your repository
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-2-ship-it/test.mjs:15:66)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-14-capstone/part-2-ship-it/test.mjs:19:38
✖ helm lint --strict passes with both values files (0.212779ms)
  AssertionError [ERR_ASSERTION]: helm lint --strict with ci.yaml fails: Error: open /home/runner/work/_temp/ref/challenges/challenge-14-capstone/kapra/values/ci.yaml: no such file or directory
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-2-ship-it/test.mjs:19:64)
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
[... 138 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 2 to 4: the registry, and the digest of each 1.0.0 image
$ node challenges/challenge-14-capstone/tools/registry.mjs
context guard: ok (kind-kc-c14)
registry: started kc-registry from registry:3.1.2
registry: connected kc-registry to the kind network
registry: localhost:5001 ready for kc-c14 (3 nodes)

$ node challenges/challenge-14-capstone/tools/push.mjs daftar-api:1.0.0 | tee /tmp/tmp.rhcTo1uBNA/api-1.0.0.ref
localhost:5001/daftar-api@sha256:f9a827dd4522b23d054e660b274f6eaf5e96875cbe298286af2b6482e452c478

$ node challenges/challenge-14-capstone/tools/push.mjs daftar-web:1.0.0 | tee /tmp/tmp.rhcTo1uBNA/web-1.0.0.ref
localhost:5001/daftar-web@sha256:91cad9de946f30aadbcc7075178e2323fc4d39a2e36cce039f8755539a7d2139

# Step 5: the chart and values/ci.yaml (the reference files), values/kc-c14.yaml from the digests above
$ cp -R challenges/challenge-14-capstone/reference/kapra/chart/. challenges/challenge-14-capstone/kapra/chart/   (the reference chart, laid over the starter)
# DIAGNOSTIC (challenge bug, see challenge-bugs-batch3.md): Chart.yaml line 3 is 'description: Kapra, the shop: daftar-web ...', a colon and a space in an unquoted value, so Helm cannot load the chart. The line is quoted.
$ helm lint --strict challenges/challenge-14-capstone/kapra/chart
==> Linting challenges/challenge-14-capstone/kapra/chart
[ERROR] Chart.yaml: unable to parse YAML
	error converting YAML to JSON: yaml: line 3: mapping values are not allowed in this context
[ERROR] templates/: cannot load Chart.yaml: error converting YAML to JSON: yaml: line 3: mapping values are not allowed in this context
[ERROR] : unable to load chart
	cannot load Chart.yaml: error converting YAML to JSON: yaml: line 3: mapping values are not allowed in this context

Error: 1 chart(s) linted, 1 chart(s) failed
(exit 1)

$ git diff --no-index --stat challenges/challenge-14-capstone/reference/kapra/chart/Chart.yaml challenges/challenge-14-capstone/kapra/chart/Chart.yaml
 challenges/challenge-14-capstone/{reference => }/kapra/chart/Chart.yaml | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
(exit 1)

$ cp challenges/challenge-14-capstone/reference/kapra/values/ci.yaml challenges/challenge-14-capstone/kapra/values/ci.yaml
$ cat challenges/challenge-14-capstone/kapra/values/kc-c14.yaml
# The laptop release, by digest from the local registry (tools/push.mjs prints each line).
web:
  image: localhost:5001/daftar-web@sha256:91cad9de946f30aadbcc7075178e2323fc4d39a2e36cce039f8755539a7d2139
  version: "1.0.0"
api:
  image: localhost:5001/daftar-api@sha256:f9a827dd4522b23d054e660b274f6eaf5e96875cbe298286af2b6482e452c478
  version: "1.0.0"
postgres:
  image: postgres:18.6-alpine

# Steps 6 and 7: lint and render
$ helm lint --strict challenges/challenge-14-capstone/kapra/chart -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml
==> Linting challenges/challenge-14-capstone/kapra/chart
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

$ helm template kapra challenges/challenge-14-capstone/kapra/chart -n kapra -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml
---
# Source: kapra/templates/network-policies.yaml
# Deny everything, then allow only the arrows of chapter 27.2's picture, and DNS.
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]

---
# Source: kapra/templates/network-policies.yaml
# Every Pod may ask the cluster's DNS, and nothing else in kube-system (trap 5).
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              k8s-app: kube-dns
      ports:
        - port: 53
          protocol: UDP
        - port: 53
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
# The Gateway's proxy runs outside the cluster, so no podSelector can name it (trap 6):
# web takes port 8080 from any source. This is the allow the defence has to justify.
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-ingress-from-anywhere
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: daftar-web
  policyTypes: [Ingress]
  ingress:
    - ports:
        - port: 8080
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-egress-to-api
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: daftar-web
  policyTypes: [Egress]
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: daftar-api
      ports:
        - port: 8080
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-ingress-from-web
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: daftar-api
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: daftar-web
      ports:
        - port: 8080
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-egress-to-postgres
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: daftar-api
  policyTypes: [Egress]
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: postgres
      ports:
        - port: 5432
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: migrate-egress-to-postgres
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: kapra-migrate
  policyTypes: [Egress]
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: postgres
      ports:
        - port: 5432
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: postgres-ingress-from-api-and-migrate
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: postgres
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: daftar-api
        - podSelector:
            matchLabels:
              app: kapra-migrate
      ports:
        - port: 5432
          protocol: TCP

---
# Source: kapra/templates/network-policies.yaml
# The chart test (templates/tests/test-web.yaml) asks web, like a customer would.
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: test-egress-to-web
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  podSelector:
    matchLabels:
      app: kapra-test
  policyTypes: [Egress]
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: daftar-web
      ports:
        - port: 8080
          protocol: TCP

---
# Source: kapra/templates/pdbs.yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: daftar-web
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels:
      app: daftar-web

---
# Source: kapra/templates/pdbs.yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: daftar-api
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels:
      app: daftar-api

---
# Source: kapra/templates/migrate.yaml
# The SQL is a plain object of the release; the Job is a hook, because a Job's template cannot
# change in place (K27.22). It runs after install and after every upgrade (K27.23); before-
# hook-creation removes the last run first, so the same name works every time.
apiVersion: v1
kind: ConfigMap
metadata:
  name: kapra-migrate-sql
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
data:
  migrate.sql: |
    -- Kapra's catalogue: the table of challenge 7 and chapter 8.5. Use this file as it is.
    -- Safe to run twice: IF NOT EXISTS, and ON CONFLICT DO NOTHING, so a second run leaves six rows.
    CREATE TABLE IF NOT EXISTS products (
      sku text PRIMARY KEY,
      name text NOT NULL,
      price integer NOT NULL
    );
    INSERT INTO products (sku, name, price) VALUES
      ('KP-001', 'Eid tote', 2400),
      ('KP-002', 'Ajrak scarf', 1800),
      ('KP-003', 'Block print cushion', 2100),
      ('KP-004', 'Truck art coaster set', 900),
      ('KP-005', 'Hand-loomed khes throw', 4200),
      ('KP-006', 'Multani blue tile tray', 1500)
    ON CONFLICT (sku) DO NOTHING;
    

---
# Source: kapra/templates/web-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: kapra-web-config
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
data:
  API_URL: http://daftar-api

---
# Source: kapra/templates/api.yaml
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  labels:
    app: daftar-api
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  selector:
    app: daftar-api
  ports:
    - port: 80
      targetPort: 8080

---
# Source: kapra/templates/postgres.yaml
apiVersion: v1
kind: Service
metadata:
  name: postgres
  labels:
    app: postgres
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  clusterIP: None
  selector:
    app: postgres
  ports:
    - name: postgres
      port: 5432
      targetPort: 5432

---
# Source: kapra/templates/web.yaml
apiVersion: v1
kind: Service
metadata:
  name: daftar-web
  labels:
    app: daftar-web
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  selector:
    app: daftar-web
  ports:
    - port: 80
      targetPort: 8080

---
# Source: kapra/templates/api.yaml
# No replicas field: the HPA owns it.
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  labels:
    app: daftar-api
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  selector:
    matchLabels:
      app: daftar-api
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: daftar-api
        kc.challenge: "14"
    spec:
      securityContext:
        runAsNonRoot: true
        seccompProfile:
          type: RuntimeDefault
      terminationGracePeriodSeconds: 20
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: DoNotSchedule
          nodeTaintsPolicy: Honor
          labelSelector:
            matchLabels:
              app: daftar-api
      containers:
        - name: daftar-api
          image: localhost:5001/daftar-api@sha256:f9a827dd4522b23d054e660b274f6eaf5e96875cbe298286af2b6482e452c478
          imagePullPolicy: IfNotPresent
          env:
            - name: VERSION
              value: "1.0.0"
            - name: DB_URL
              value: "postgres://kapra@postgres:5432/kapra"
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: kapra-db
                  key: POSTGRES_PASSWORD
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            periodSeconds: 2
            failureThreshold: 2
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 10
            failureThreshold: 3
          lifecycle:
            preStop:
              sleep:
                seconds: 5
          securityContext:
            allowPrivilegeEscalation: false
            capabilities:
              drop: ["ALL"]
          resources:
            requests:
              cpu: 100m
              memory: 64Mi
            limits:
              cpu: 500m
              memory: 128Mi

---
# Source: kapra/templates/web.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-web
  labels:
    app: daftar-web
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  replicas: 2
  selector:
    matchLabels:
      app: daftar-web
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: daftar-web
        kc.challenge: "14"
      annotations:
        # A change to the ConfigMap changes this value, so the Pods roll (K27.19).
        checksum/config: a205ed37808e5723f96150aebad6ccb2f30a1f2d8c5717fb7a462ea48fe9a883
    spec:
      securityContext:
        runAsNonRoot: true
        seccompProfile:
          type: RuntimeDefault
      terminationGracePeriodSeconds: 20
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: DoNotSchedule
          nodeTaintsPolicy: Honor
          labelSelector:
            matchLabels:
              app: daftar-web
      containers:
        - name: daftar-web
          image: localhost:5001/daftar-web@sha256:91cad9de946f30aadbcc7075178e2323fc4d39a2e36cce039f8755539a7d2139
          imagePullPolicy: IfNotPresent
          envFrom:
            - configMapRef:
                name: kapra-web-config
          env:
            - name: VERSION
              value: "1.0.0"
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            periodSeconds: 2
            failureThreshold: 2
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            periodSeconds: 10
            failureThreshold: 3
          lifecycle:
            preStop:
              sleep:
                seconds: 5
          securityContext:
            allowPrivilegeEscalation: false
            capabilities:
              drop: ["ALL"]
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              cpu: 250m
              memory: 128Mi

---
# Source: kapra/templates/api.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: daftar-api
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: daftar-api
  minReplicas: 2
  maxReplicas: 4
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70

---
# Source: kapra/templates/postgres.yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
  labels:
    app: postgres
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  serviceName: postgres
  replicas: 1
  selector:
    matchLabels:
      app: postgres
  template:
    metadata:
      labels:
        app: postgres
        kc.challenge: "14"
    spec:
      # The image's own postgres user (uid 70 in the alpine image).
      securityContext:
        runAsNonRoot: true
        runAsUser: 70
        runAsGroup: 70
        fsGroup: 70
        seccompProfile:
          type: RuntimeDefault
      terminationGracePeriodSeconds: 30
      containers:
        - name: postgres
          image: postgres:18.6-alpine
          imagePullPolicy: IfNotPresent
          env:
            - name: POSTGRES_USER
              value: kapra
            - name: POSTGRES_DB
              value: kapra
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: kapra-db
                  key: POSTGRES_PASSWORD
          ports:
            - containerPort: 5432
          readinessProbe:
            exec:
              command: ["pg_isready", "-U", "kapra", "-d", "kapra"]
            periodSeconds: 5
          securityContext:
            allowPrivilegeEscalation: false
            capabilities:
              drop: ["ALL"]
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql
          resources:
            requests:
              cpu: 100m
              memory: 256Mi
            limits:
              cpu: 500m
              memory: 512Mi
  volumeClaimTemplates:
    - metadata:
        name: data
        labels:
          kc.challenge: "14"
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 1Gi

---
# Source: kapra/templates/gateway.yaml
# cloud-provider-kind must run before this is applied: it installs the Gateway API types (trap 10).
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: kapra-gateway
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  gatewayClassName: cloud-provider-kind
  listeners:
    - name: http
      protocol: HTTP
      port: 80
      allowedRoutes:
        namespaces:
          from: Same

---
# Source: kapra/templates/gateway.yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: kapra-web
  labels:
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
spec:
  parentRefs:
    - name: kapra-gateway
  rules:
    - backendRefs:
        - name: daftar-web
          port: 80
---
# Source: kapra/templates/tests/test-web.yaml
# helm test kapra -n kapra: asks web for its page, as a customer would, and passes only on 200.
apiVersion: v1
kind: Pod
metadata:
  name: kapra-test-web
  labels:
    app: kapra-test
    kc.challenge: "14"
  annotations:
    "helm.sh/hook": test
    "helm.sh/hook-delete-policy": before-hook-creation
spec:
  restartPolicy: Never
  securityContext:
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: get-web
      image: localhost:5001/daftar-web@sha256:91cad9de946f30aadbcc7075178e2323fc4d39a2e36cce039f8755539a7d2139
      imagePullPolicy: IfNotPresent
      command:
        - node
        - -e
        - "fetch('http://daftar-web/').then(r => { console.log('daftar-web', r.status, r.headers.get('x-web-version')); process.exit(r.status === 200 ? 0 : 1) }).catch(e => { console.error(e.message); process.exit(1) })"
      securityContext:
        allowPrivilegeEscalation: false
        capabilities:
          drop: ["ALL"]
      resources:
        requests:
          cpu: 20m
          memory: 32Mi
        limits:
          cpu: 200m
          memory: 64Mi

---
# Source: kapra/templates/migrate.yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: kapra-migrate
  labels:
    app: kapra-migrate
    helm.sh/chart: kapra-0.1.0
    app.kubernetes.io/managed-by: Helm
    app.kubernetes.io/part-of: kapra
    kc.challenge: "14"
  annotations:
    "helm.sh/hook": post-install,post-upgrade
    "helm.sh/hook-weight": "0"
    "helm.sh/hook-delete-policy": before-hook-creation
spec:
  backoffLimit: 4
  activeDeadlineSeconds: 600
  template:
    metadata:
      labels:
        app: kapra-migrate
        kc.challenge: "14"
      annotations:
        checksum/sql: 1e82118404f8ff3aa1ae636a798ffb07bdec45e305d3de7708c23040cb3062e8
    spec:
      restartPolicy: Never
      securityContext:
        runAsNonRoot: true
        runAsUser: 70
        runAsGroup: 70
        seccompProfile:
          type: RuntimeDefault
      initContainers:
        - name: wait-for-postgres
          image: postgres:18.6-alpine
          imagePullPolicy: IfNotPresent
          command: ["sh", "-c", "until pg_isready -h postgres -p 5432 -q; do echo waiting for postgres; sleep 2; done"]
          securityContext:
            allowPrivilegeEscalation: false
            capabilities:
              drop: ["ALL"]
          resources:
            requests:
              cpu: 10m
              memory: 32Mi
            limits:
              cpu: 100m
              memory: 32Mi
      containers:
        - name: migrate
          image: postgres:18.6-alpine
          imagePullPolicy: IfNotPresent
          command: ["psql", "-v", "ON_ERROR_STOP=1", "-h", "postgres", "-U", "kapra", "-d", "kapra", "-f", "/sql/migrate.sql"]
          env:
            - name: PGPASSWORD
              valueFrom:
                secretKeyRef:
                  name: kapra-db
                  key: POSTGRES_PASSWORD
          securityContext:
            allowPrivilegeEscalation: false
            capabilities:
              drop: ["ALL"]
          volumeMounts:
            - name: sql
              mountPath: /sql
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              cpu: 250m
              memory: 64Mi
      volumes:
        - name: sql
          configMap:
            name: kapra-migrate-sql


# Steps 8 to 10: remove part 1's namespace, then the namespace and the Secret again
$ kubectl --context kind-kc-c14 delete namespace kapra --timeout=300s
namespace "kapra" deleted

$ kubectl --context kind-kc-c14 apply -f challenges/challenge-14-capstone/kapra/manifests/namespace.yaml
namespace/kapra created

$ kubectl --context kind-kc-c14 -n kapra create secret generic kapra-db --from-env-file=challenges/challenge-14-capstone/kapra/manifests/db.env
secret/kapra-db created

# Steps 11 and 12: the first release, with --wait, and the chart test
$ helm --kube-context kind-kc-c14 upgrade --install kapra challenges/challenge-14-capstone/kapra/chart -n kapra -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml --wait --timeout 5m
Release "kapra" does not exist. Installing it now.
NAME: kapra
LAST DEPLOYED: Mon Dec 14 14:15:23 2026
NAMESPACE: kapra
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS      RESTARTS   AGE   IP            NODE             NOMINATED NODE   READINESS GATES
daftar-api-6c659c8f66-697pf   1/1     Running     0          16s   10.244.1.11   kc-c14-worker    <none>           <none>
daftar-api-6c659c8f66-g9gkh   1/1     Running     0          16s   10.244.2.10   kc-c14-worker2   <none>           <none>
daftar-web-5b4fdc8777-crq6c   1/1     Running     0          16s   10.244.1.10   kc-c14-worker    <none>           <none>
daftar-web-5b4fdc8777-tv5pn   1/1     Running     0          16s   10.244.2.11   kc-c14-worker2   <none>           <none>
kapra-migrate-6xxtq           0/1     Completed   0          5s    10.244.2.14   kc-c14-worker2   <none>           <none>
postgres-0                    1/1     Running     0          16s   10.244.2.13   kc-c14-worker2   <none>           <none>

$ helm test kapra -n kapra
NAME: kapra
LAST DEPLOYED: Mon Dec 14 14:15:23 2026
NAMESPACE: kapra
STATUS: deployed
REVISION: 1
DESCRIPTION: Install complete
TEST SUITE:     kapra-test-web
Last Started:   Mon Dec 14 14:15:39 2026
Last Completed: Mon Dec 14 14:15:42 2026
Phase:          Succeeded

# Steps 13 to 16: version 1.1.0 of both images, by digest
$ docker build --label org.opencontainers.image.version=1.1.0 -t daftar-api:1.1.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.1s

#3 [internal] load .dockerignore
#3 transferring context: 62B done
#3 DONE 0.0s

#4 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 58B done
#5 DONE 0.0s

#6 [2/3] WORKDIR /app
#6 CACHED

#7 [3/3] COPY server.mjs pg.mjs ./
#7 CACHED

#8 exporting to image
#8 exporting layers done
#8 writing image sha256:a7814a9826c21f16aede6efd4bbed8176b7b0bff65b337c91d1409ae8996b825 done
#8 naming to docker.io/library/daftar-api:1.1.0 done
#8 DONE 0.0s

$ docker build --label org.opencontainers.image.version=1.1.0 -t daftar-web:1.1.0 apps/daftar-web
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 592B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.1s

#3 [internal] load .dockerignore
#3 transferring context: 54B done
#3 DONE 0.0s

#4 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 32B done
#5 DONE 0.0s

#6 [2/3] WORKDIR /app
#6 CACHED

#7 [3/3] COPY server.mjs ./
#7 CACHED

#8 exporting to image
#8 exporting layers done
#8 writing image sha256:9cb18b3abc70d765c9b8ce2268b57368b217187e62c51e6f69f4a78e45bca5a3 done
#8 naming to docker.io/library/daftar-web:1.1.0 done
#8 DONE 0.0s

$ node challenges/challenge-14-capstone/tools/push.mjs daftar-api:1.1.0 | tee /tmp/tmp.rhcTo1uBNA/api-1.1.0.ref
localhost:5001/daftar-api@sha256:94ad742e86614b2b702eba583ada6776a852ee3fb0ae1bbdd3ece6ba6f3dfa54

$ node challenges/challenge-14-capstone/tools/push.mjs daftar-web:1.1.0 | tee /tmp/tmp.rhcTo1uBNA/web-1.1.0.ref
localhost:5001/daftar-web@sha256:cf9b8625b16b424b90bad509a8c3480df609d28e16d64b847f6e172bcfb514f9

# Steps 17 to 19: the new digests and version 1.1.0 in values/kc-c14.yaml, committed
$ git diff -- challenges/challenge-14-capstone/kapra/values/kc-c14.yaml

$ git add challenges/challenge-14-capstone/kapra/values/kc-c14.yaml && git commit -m "Release 1.1.0 by digest"
[main a880f9f] Release 1.1.0 by digest
 1 file changed, 9 insertions(+)
 create mode 100644 challenges/challenge-14-capstone/kapra/values/kc-c14.yaml

# Steps 20 to 23: run.mjs in terminal A, the release in terminal B
$ node challenges/challenge-14-capstone/part-2-ship-it/run.mjs   (terminal A, in the background)
context guard: ok (kind-kc-c14)
release kapra: deployed, revision 1, web 1.0.0, api 1.0.0
load running against http://172.18.0.5:80, 20 requests a second. Release the new version now from a second terminal.
$ helm --kube-context kind-kc-c14 upgrade --install kapra ... --wait --timeout 5m   (terminal B, values with version 1.1.0)
template changed: web and api
Release "kapra" has been upgraded. Happy Helming!
NAME: kapra
LAST DEPLOYED: Mon Dec 14 14:15:44 2026
NAMESPACE: kapra
STATUS: deployed
REVISION: 2
DESCRIPTION: Upgrade complete
(exit 0)
requests 216   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
versions seen: 1.0.0 179, 1.1.0 37
rollout took 3.9 s
helm test: passed   images by digest: yes
facts written: c14.p2

$ helm history kapra -n kapra
REVISION	UPDATED                 	STATUS    	CHART      	APP VERSION	DESCRIPTION     
1       	Mon Dec 14 14:15:23 2026	superseded	kapra-0.1.0	1.0.0      	Install complete
2       	Mon Dec 14 14:15:44 2026	deployed  	kapra-0.1.0	1.0.0      	Upgrade complete

helm history: revision 2 is deployed
$ node toolkit/facts.js c14.p2
c14.p2.api_image           = "localhost:5001/daftar-api@sha256:94ad742e86614b2b702eba583ada6776a852ee3fb0ae1bbdd3ece6ba6f3dfa54"
c14.p2.failed_requests     = 0
c14.p2.helm_revision       = 2
c14.p2.helm_test_passed    = true
c14.p2.http5xx_requests    = 0
c14.p2.images_by_digest    = true
c14.p2.refused_requests    = 0
c14.p2.reset_requests      = 0
c14.p2.rollout_s           = 3.9
c14.p2.timeout_requests    = 0
c14.p2.total_requests      = 216
c14.p2.versions_seen_count = 2
c14.p2.web_image           = "localhost:5001/daftar-web@sha256:cf9b8625b16b424b90bad509a8c3480df609d28e16d64b847f6e172bcfb514f9"

# Step 24: the workflow, at the root of the repository, from the reference
$ cp -R challenges/challenge-14-capstone/reference/.github ./   (the reference kapra.yml; its three action SHAs are from memory and unchecked)

$ cat .github/workflows/kapra.yml
# Kapra CI: lint the chart, then install it on a throwaway kind cluster and run its test.
# Every action is pinned to a full commit SHA. The three SHAs below were written from memory
# on a machine without network access: re-check each with
#   gh api repos/<owner>/<repo>/git/ref/tags/<tag>
# (and the commit it points to) before this repository is published.
name: kapra
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  kapra:
    runs-on: ubuntu-24.04
    timeout-minutes: 30
    env:
      CHALLENGE: challenges/challenge-14-capstone
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: azure/setup-helm@b9e51907a09c216f16ebe8536097933489208112 # v4.3.0
        with:
          version: v4.3.2
      - name: Lint the chart
        run: helm lint --strict $CHALLENGE/kapra/chart -f $CHALLENGE/kapra/values/ci.yaml
      - name: Build the images
        run: |
          docker build -t daftar-api:1.0.0 apps/daftar-api
          docker build -t daftar-web:1.0.0 apps/daftar-web
      - uses: helm/kind-action@a1b0e391336a6ee6713a0583f8c6240d70863de3 # v1.12.0
        with:
          version: v0.33.0
          node_image: kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
          cluster_name: kapra-ci
      - name: Load the images into kind
        run: |
          kind load docker-image daftar-api:1.0.0 --name kapra-ci
          kind load docker-image daftar-web:1.0.0 --name kapra-ci
      - name: Gateway API types (cloud-provider-kind installs these on the laptop)
        run: kubectl apply --server-side -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.6.1/standard-install.yaml
      - name: Wait for the Gateway API types
        run: kubectl wait --for condition=established crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io --timeout=60s
      - name: The namespace and a made-up password
        run: |
          kubectl apply -f $CHALLENGE/kapra/manifests/namespace.yaml
          kubectl -n kapra create secret generic kapra-db --from-literal=POSTGRES_PASSWORD=ci-made-up-value-not-a-secret
      - name: Install with --wait
        run: helm upgrade --install kapra $CHALLENGE/kapra/chart -n kapra -f $CHALLENGE/kapra/values/ci.yaml --wait --timeout 5m
      - name: helm test
        run: helm test kapra -n kapra --logs
      - name: What the cluster saw
        if: failure()
        run: |
          kubectl get pods,jobs,events -n kapra -o wide
          kubectl describe pods -n kapra

# Step 25: ci-local.mjs (nothing is pushed to any repository, so there is no CI run to link in step 27)
$ node challenges/challenge-14-capstone/part-2-ship-it/ci-local.mjs
context guard: ok (kind-kc-c14)
ok       helm lint --strict -f values/ci.yaml
ok       helm template kapra -f values/ci.yaml
ok       helm lint --strict -f values/kc-c14.yaml
ok       helm template kapra -f values/kc-c14.yaml
ok       kapra.yml: .github/workflows/kapra.yml exists
ok       kapra.yml: it runs on pull requests and on pushes to main
ok       kapra.yml: every action is pinned to a full commit SHA
ok       kapra.yml: it creates a kind cluster
ok       kapra.yml: it builds both images and loads them into kind
ok       kapra.yml: it lints, installs with --wait and runs helm test
ok       kapra.yml: it installs the Gateway API CRDs and waits for them
ok       kapra.yml: no line names :latest
ci-local: every check ok; wrote c14.p2.ci_local_ok = true

# Step 26: the test
$ node --test challenges/challenge-14-capstone/part-2-ship-it/test.mjs
▶ static: the chart files, the values and the workflow
  ✔ Chart.yaml: name kapra, apiVersion v2 (0.699223ms)
  ✔ values.yaml keeps the contract keys (0.099406ms)
  ✔ the chart has templates, a hook Job and a chart test (0.065742ms)
  ✔ values/kc-c14.yaml runs both images by digest from the local registry (0.098584ms)
  ✔ values/ci.yaml exists (0.160588ms)
  ✔ .github/workflows/kapra.yml exists (0.057206ms)
  ✔ it runs on pull requests and on pushes to main (0.076025ms)
  ✔ every action is pinned to a full commit SHA (0.129273ms)
  ✔ it creates a kind cluster (0.11634ms)
  ✔ it builds both images and loads them into kind (0.148673ms)
  ✔ it lints, installs with --wait and runs helm test (0.107099ms)
  ✔ it installs the Gateway API CRDs and waits for them (0.068437ms)
  ✔ no line names :latest (0.04781ms)
✔ static: the chart files, the values and the workflow (3.165983ms)
▶ static: the chart rendered with helm template
  ✔ helm lint --strict passes with both values files (0.333766ms)
  ✔ helm template with values/kc-c14.yaml renders (0.065823ms)
  ✔ chart: daftar-web: 2 replicas or more, probes, spread (0.04643ms)
  ✔ chart: daftar-api: no replicas field, probes, spread (0.044863ms)
  ✔ chart: Service daftar-web: port 80 to 8080 (0.040513ms)
  ✔ chart: Service daftar-api: port 80 to 8080 (0.050972ms)
  ✔ chart: HorizontalPodAutoscaler daftar-api (0.087657ms)
  ✔ chart: StatefulSet postgres with a claim template data (0.030144ms)
  ✔ chart: Service postgres is headless (0.029481ms)
  ✔ chart: the migration Job runs migrate.sql from a ConfigMap (0.024042ms)
  ✔ chart: a default deny, and an egress rule for DNS (0.023775ms)
  ✔ chart: a budget for web and one for the api, neither blocking every eviction (0.029898ms)
  ✔ chart: the Gateway and the HTTPRoute (0.030361ms)
  ✔ chart: every container sets CPU and memory requests and limits (0.032866ms)
  ✔ chart: the memory limits fit 1536 MiB with the api at maxReplicas (0.041692ms)
  ✔ chart: every Pod passes the restricted profile's fields (0.023218ms)
  ✔ chart: no image uses :latest or no tag (0.02283ms)
  ✔ chart: no Secret, and no password in the render (0.020402ms)
  ✔ chart: both images by digest (0.020457ms)
  ✔ chart: --set api.version, db.host and db.secretName change what they should (0.021667ms)
  ✔ chart: Pod templates that use a chart ConfigMap carry a checksum annotation (0.023354ms)
  ✔ chart: a test Pod or Job with helm.sh/hook: test (0.019695ms)
✔ static: the chart rendered with helm template (1.610067ms)
▶ live: the facts of part-2-ship-it/run.mjs and ci-local.mjs
  ✔ c14.p2.failed_requests (0.088545ms)
  ✔ c14.p2.versions_seen_count (0.036721ms)
  ✔ c14.p2.images_by_digest (0.031584ms)
  ✔ c14.p2.helm_test_passed (0.056193ms)
  ✔ c14.p2.helm_revision (0.031569ms)
  ✔ c14.p2.ci_local_ok (0.045105ms)
✔ live: the facts of part-2-ship-it/run.mjs and ci-local.mjs (0.429535ms)
ℹ tests 41
ℹ suites 3
ℹ pass 41
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 387.948937

# Step 27 needs a repository on GitHub and is not done here.
# Steps 28 to 31: no db.env, commit (nothing is pushed)
$ git status --short
 M challenges/challenge-14-capstone/kapra/chart/Chart.yaml
 M challenges/challenge-14-capstone/part-1-run-it/results.md
 M challenges/challenge-14-capstone/part-2-ship-it/results.md
 M facts.json
?? .github/
?? challenges/challenge-14-capstone/kapra/chart/.helmignore
?? challenges/challenge-14-capstone/kapra/chart/files/
?? challenges/challenge-14-capstone/kapra/chart/templates/
?? challenges/challenge-14-capstone/kapra/values/ci.yaml

$ git add challenges/challenge-14-capstone .github/workflows/kapra.yml facts.json && git commit -m "Capstone part 2: a chart, a pipeline and a deploy by digest"
[main 50eb8dc] Capstone part 2: a chart, a pipeline and a deploy by digest
 18 files changed, 774 insertions(+), 4 deletions(-)
 create mode 100644 .github/workflows/kapra.yml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/.helmignore
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/files/migrate.sql
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/_helpers.tpl
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/api.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/gateway.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/migrate.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/network-policies.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/pdbs.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/postgres.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/tests/test-web.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/web-config.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/chart/templates/web.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/values/ci.yaml
```
