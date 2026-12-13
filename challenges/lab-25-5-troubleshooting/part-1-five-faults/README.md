# Lab 25.5 part 1: five faults

Pixel Bakery's `shop` namespace is red after a maintenance night. You have **30 minutes** for five faults, in any order, though one of them hides the others. For each fault, fix the cause without deleting what you should keep, and write one line in `evidence.md`: the symptom, the words that proved the cause, and the fix. An interviewer will ask for exactly that line.

## The faults, as the users report them

1. **Every new Pod is Pending** (chapters 7.3, 12.2).
2. **`cart` has endpoints, but calls to it are refused** (chapters 4.2, 4.6).
3. **`orders` shows 0/2 and has no Pods at all** (chapters 3.4, 15.6).
4. **`payments` shows 0/1 and has no Pods** (chapter 9.2).
5. **The `reports` Pod is Pending** (chapters 8.2, 11.3).

| Role in the task | Desktop app | Your kind cluster |
|---|---|---|
| The cordoned node | `node-000000` | `kc-c25-worker` |
| The tainted node | `node-000001` | `kc-c25-worker2` |
| The control plane | not a node in kwok | `kc-c25-control-plane`, whose own taint is correct and stays |

**Done when** every check is green:

- Both workers take new Pods, and `cart` runs with no toleration added.
- Service `cart` keeps port 80 and targets the container's port 80, by number or by the name `http`.
- `shop-quota` is unchanged, and `orders` sets memory requests 64Mi and limits 128Mi and shows `2/2`.
- `payments` still names its own ServiceAccount `payments-sa` and shows `1/1`.
- Claim `reports-data` keeps its name and 1Gi, is Bound to `reports-pv`, and `reports` shows `1/1`.
- `evidence.md` has a line `fault 1:` to `fault 5:` (and `fault 6:` after part 2), each naming its cause.

Work in the order of chapter 11.2: read the status, then the events of the object that failed, then the object one level up. When a Deployment has no Pods, the ReplicaSet's events hold the answer. Write each evidence line the moment you have the proof.

## What it uses

- `break.mjs` pulls `nginx:1.27` and `busybox:1.36` into all three nodes (not counted in your time), applies `demo.yaml` (a healthy app `menu` in `demo`, to compare with), cordons `kc-c25-worker`, taints `kc-c25-worker2`, applies `faults.yaml` and starts the clock. Do not edit `faults.yaml`: fix the cluster.
- `test.mjs` checks each fault on the cluster (fault 2 with a real call from a busybox Pod in `shop`) and its evidence line. `finish.mjs` records the time.

## Commands

```bash
node challenges/lab-25-5-troubleshooting/part-1-five-faults/break.mjs
node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs
node challenges/lab-25-5-troubleshooting/part-1-five-faults/finish.mjs
```

To check only `evidence.md`, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-25-5-troubleshooting/part-1-five-faults/test.mjs`.

## If it does not work

| What you see | Likely cause | What to do |
|---|---|---|
| Only some Pods leave Pending after fault 1 | One node is open and the other is still blocked | Read the event again: it names one reason per node |
| `cart` works only after you changed the Deployment | The container port was changed, which only describes the process | Set it back to 80 and change the Service's `targetPort` |
| The quota error is gone, but the quota is too | The quota was deleted instead of the Pods being fixed | Create it again as `pods=12,requests.memory=2Gi,limits.memory=4Gi` |
| `payments-sa` exists, but no Pod appears | The ReplicaSet waits longer after each failed try | `kubectl --context kind-kc-c25 rollout restart deployment/payments -n shop` |
| Editing the claim's class is refused | The claim's spec cannot change after creation | Save it with `-o yaml`, delete `resourceVersion`, `uid`, `creationTimestamp` and `status` from the file, change the class, delete the claim and apply the file |
| On kind, the event lists a control-plane taint | kind keeps app Pods off its control plane, on purpose | Leave that taint; fix the two worker nodes |
