# Challenge 18 part 2: block unpinned images

Somebody runs a quick debug Pod from an image nobody knows (chapter 18.1), and from then on it is part of your system. A scan judges the images you know about; an admission policy decides which images may come in at all. Here you fix a policy so that only images from Kapra's registry, pinned by digest, get into `c18-shop`.

## The idea

- **Digest.** `registry.kapra.example/daftar-api@sha256:...` names the bytes; a tag can be moved.
- **Allowed registry.** Check the start of the image name with `startsWith('registry.kapra.example/')`. With `contains`, `evil.example/registry.kapra.example/daftar-api` passes too.
- **Variables.** A `variables` entry `images` joins the images of `containers` and, when present (`has(object.spec.initContainers)`), `initContainers`, so both rules see every image.
- **Deny, not Warn.** The binding's `validationActions: [Warn]` only prints a warning; `[Deny]` refuses the request.
- **Pods, not Deployments.** The policy matches Pods. A Deployment with a bad image is stored, then its ReplicaSet cannot create a single Pod: 0 ready, and a `FailedCreate` event names the policy.

The binding selects only `kubernetes.io/metadata.name: c18-shop`, so `kube-system` and every other namespace are never affected. Keep the two messages as they are: the test reads them.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `P2=challenges/challenge-18-security-in-depth/part-2-block-unpinned-images` | nothing |
| 2 | `node --test $P2/test.mjs` | fails: `contains`, no `initContainers`, `[Warn]` |
| 3 | `kubectl --context kind-kc-c18 apply -f $P2/policy.yaml` | the policy and binding created |
| 4 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/tagged.yaml -n c18-shop` | created, with a warning |
| 5 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/lookalike.yaml -n c18-shop` | created, no warning |
| 6 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/init-unpinned.yaml -n c18-shop` | created, no warning |
| 7 | fix `policy.yaml` | `startsWith`, the `images` variable with init containers, `[Deny]` |
| 8 | `kubectl --context kind-kc-c18 apply -f $P2/policy.yaml` | configured |
| 9 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/pinned.yaml -n c18-shop` | `pod/pinned created (server dry run)` |
| 10 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/tagged.yaml -n c18-shop` | refused: `... denied request: images must be pinned by digest (@sha256:...)` |
| 11 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/lookalike.yaml -n c18-shop` | refused: `... denied request: images must come from registry.kapra.example` |
| 12 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/other-registry.yaml -n c18-shop` | refused for the registry |
| 13 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/init-unpinned.yaml -n c18-shop` | refused for the digest |
| 14 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P2/pods/tagged.yaml -n c18` | created: the binding selects only `c18-shop` |
| 15 | `kubectl --context kind-kc-c18 apply -f $P2/deployment.yaml -n c18-shop` | `deployment.apps/daftar-api created` |
| 16 | `kubectl get deployment daftar-api -n c18-shop` | `0/1` ready |
| 17 | `kubectl get events -n c18-shop --field-selector reason=FailedCreate` | `FailedCreate` events naming `c18-trusted-images` |
| 18 | `node $P2/run.mjs` | `binding: Deny`, one allowed, four denied with their messages, `tagged in c18: allowed`, the Deployment at 0/1; then it deletes the Deployment |
| 19 | `node toolkit/facts.js c18.p2` | the `c18.p2` facts |
| 20 | `node --test $P2/test.mjs` | passes |
| 21 | `git add $P2/policy.yaml facts.json` | nothing |
| 22 | `git commit -m "Challenge 18 part 2: block unpinned and foreign images"` | one commit |

Refused dry runs print `ValidatingAdmissionPolicy 'c18-trusted-images' with binding 'c18-trusted-images' denied request:` and one of the two messages. The digests in `pods/` are made up, which is fine: a dry run never pulls an image. `run.mjs` deletes the Deployment it applied, also when it stops early.

The facts: `c18.p2.binding_actions`, `c18.p2.denied`, `c18.p2.allowed`, `c18.p2.messages`, `c18.p2.other_namespace_allowed`, `c18.p2.deployment_ready` and `c18.p2.failed_create_names_policy`.

## What this part pulls

Nothing: the Pods are only dry-run, and the Deployment's Pods are refused before any pull.

> **Docker Desktop, WSL2 and Codespaces**
> The commands are the same everywhere. In PowerShell, set `$P2 = "challenges/challenge-18-security-in-depth/part-2-block-unpinned-images"` and write `$P2` as in the table.
