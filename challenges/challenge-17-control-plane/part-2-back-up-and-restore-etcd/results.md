# Challenge 17, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49294668566 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core (an earlier run, 49280060175, had the same results for parts 1 and 2). Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. `etcdutl` is in the etcd image (version 3.7.0), so the fallback `etcdutl.mjs` was not needed. The guess (`false`, the reference value) was committed before the restore.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: the README's own restore brought back the deleted Deployment and ConfigMap and removed `after-snapshot`; the drill's snapshot was at revision 1000000629 with **408** keys; after the restore a new object's resourceVersion had **10** digits; the four control plane static Pods were gone after **32.2 s**; the API answered nothing for **38.1 s**; daftar-api was ready again. The test passes (13 of 13).

```text
Part 2: back up and restore etcd
============================================================


# Steps 2 to 5: the test fails, the guess (the reference value) is committed before the restore
$ node --test challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs
✖ files: prediction.json holds your guess (2.069512ms)
✔ files: kapra.yaml is the given Deployment, ConfigMap and Secret, labelled for challenge 17 (3.36906ms)
✔ files: the challenge's .gitignore keeps keys and snapshots out of Git (0.258622ms)
✔ git: your guess was committed before the run (13.996348ms)
✔ git: no key, certificate or snapshot file is tracked (3.570275ms)
✔ logic: the member flags from etcd.yaml and the restore arguments (0.813095ms)
✖ facts: your restore brought back the deleted objects (0.39202ms)
✖ facts: your restore removed after-snapshot (0.276896ms)
✖ facts: you swapped the data folder by hand (0.37627ms)
✖ facts: the drill restored drill-before and dropped drill-after (0.431223ms)
✖ facts: the revision was bumped (0.430141ms)
✖ facts: the snapshot and the downtime were measured (0.31124ms)
✖ facts: daftar-api was ready again after the restore (0.200493ms)
ℹ tests 13
ℹ suites 0
ℹ pass 5
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 128.871411

✖ failing tests:

test at challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:37:1
✖ files: prediction.json holds your guess (2.069512ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json: is after-snapshot still there after the restore, true or false? Then commit it before the restore
  + actual - expected
  
  + 'object'
  - 'boolean'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:41:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'object',
    expected: 'boolean',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:101:1
✖ facts: your restore brought back the deleted objects (0.39202ms)
  AssertionError [ERR_ASSERTION]: c17.p2.your_restore_deleted_back is missing: run node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:30:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:102:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:105:1
✖ facts: your restore removed after-snapshot (0.276896ms)
  AssertionError [ERR_ASSERTION]: c17.p2.your_restore_after_snapshot_gone is missing: run node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:30:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:106:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:109:1
✖ facts: you swapped the data folder by hand (0.37627ms)
  AssertionError [ERR_ASSERTION]: c17.p2.your_restore_swap_done is missing: run node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:30:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:110:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:113:1
✖ facts: the drill restored drill-before and dropped drill-after (0.431223ms)
  AssertionError [ERR_ASSERTION]: c17.p2.drill_before_back is missing: run node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:30:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs:114:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
[... 59 more lines of this output left out of this file; the full log is in the artifact ...]
$ cp -R challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/reference/. challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/ && rm -rf challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/prediction.json
{ "after_snapshot_exists_after_restore_guess": false }

$ git add challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/prediction.json && git commit -m "Challenge 17 part 2: my guess"
[main 4b060e8] Challenge 17 part 2: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Steps 6 and 7: Kapra in c17
$ kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/kapra.yaml
deployment.apps/daftar-api created
configmap/kapra-settings created
secret/db-password created

$ kubectl rollout status deployment/daftar-api -n c17 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 2 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 2 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Step 8: the snapshot
$ kubectl --context kind-kc-c17 exec -n kube-system etcd-kc-c17-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /var/lib/etcd/kc-c17-snapshot.db
{"level":"info","ts":"2026-12-14T13:15:44.869062Z","caller":"snapshot/v3_snapshot.go:83","msg":"created temporary db file","path":"/var/lib/etcd/kc-c17-snapshot.db.part"}
{"level":"info","ts":"2026-12-14T13:15:44.877204Z","logger":"client","caller":"v3/maintenance.go:236","msg":"opened snapshot stream; downloading"}
{"level":"info","ts":"2026-12-14T13:15:44.879166Z","caller":"snapshot/v3_snapshot.go:96","msg":"fetching snapshot","endpoint":"https://127.0.0.1:2379"}
{"level":"info","ts":"2026-12-14T13:15:44.896574Z","logger":"client","caller":"v3/maintenance.go:302","msg":"completed snapshot read; closing"}
{"level":"info","ts":"2026-12-14T13:15:44.897814Z","caller":"snapshot/v3_snapshot.go:111","msg":"fetched snapshot","endpoint":"https://127.0.0.1:2379","size":"1.3 MB","took":"28.669145ms","etcd-version":"3.7.0"}
{"level":"info","ts":"2026-12-14T13:15:44.897985Z","caller":"snapshot/v3_snapshot.go:121","msg":"saved","path":"/var/lib/etcd/kc-c17-snapshot.db"}
Snapshot saved at /var/lib/etcd/kc-c17-snapshot.db
Server version 3.7.0

# Steps 9 and 10: etcdutl in the etcd image, or the fallback of the README
$ kubectl --context kind-kc-c17 exec -n kube-system etcd-kc-c17-control-plane -- etcdutl version
etcdutl version: 3.7.0
API version: 3.7

$ kubectl --context kind-kc-c17 exec -n kube-system etcd-kc-c17-control-plane -- etcdutl --write-out=table snapshot status /var/lib/etcd/kc-c17-snapshot.db
┌──────────┬──────────┬────────────┬────────────┬─────────┐
│   HASH   │ REVISION │ TOTAL KEYS │ TOTAL SIZE │ VERSION │
├──────────┼──────────┼────────────┼────────────┼─────────┤
│ 8b4b4594 │      561 │        380 │     1.3 MB │   3.7.0 │
└──────────┴──────────┴────────────┴────────────┴─────────┘

# Steps 11 and 12: the mistake
$ kubectl --context kind-kc-c17 delete deployment daftar-api -n c17
deployment.apps "daftar-api" deleted from c17 namespace

$ kubectl --context kind-kc-c17 delete configmap kapra-settings -n c17
configmap "kapra-settings" deleted from c17 namespace

$ kubectl --context kind-kc-c17 create configmap after-snapshot -n c17 --from-literal=made=after
configmap/after-snapshot created

$ kubectl get deployment,configmap -n c17
NAME                         DATA   AGE
configmap/after-snapshot     1      0s
configmap/kube-root-ca.crt   1      4s

# Step 13: the member name and its peer address
$ docker exec kc-c17-control-plane grep -e "--name=" -e "--initial-cluster=" -e "--initial-advertise-peer-urls=" /etc/kubernetes/manifests/etcd.yaml
    - --initial-advertise-peer-urls=https://172.18.0.2:2380
    - --initial-cluster=kc-c17-control-plane=https://172.18.0.2:2380
    - --name=kc-c17-control-plane

node address read from etcd.yaml: 172.18.0.2

# Step 14: restore into a new data folder
$ kubectl --context kind-kc-c17 exec -n kube-system etcd-kc-c17-control-plane -- etcdutl snapshot restore /var/lib/etcd/kc-c17-snapshot.db --data-dir /var/lib/etcd/restored --name kc-c17-control-plane --initial-cluster kc-c17-control-plane=https://172.18.0.2:2380 --initial-advertise-peer-urls https://172.18.0.2:2380 --bump-revision 1000000000 --mark-compacted
2026-12-14T13:15:45Z	info	snapshot/v3_snapshot.go:306	restoring snapshot	{"path": "/var/lib/etcd/kc-c17-snapshot.db", "wal-dir": "/var/lib/etcd/restored/member/wal", "data-dir": "/var/lib/etcd/restored", "snap-dir": "/var/lib/etcd/restored/member/snap", "initial-memory-map-size": 10737418240}
2026-12-14T13:15:45Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0x3ea55063cb30, NoStatistics: false}
2026-12-14T13:15:45Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T13:15:45Z	info	schema/membership.go:125	Trimming membership information from the backend...
2026-12-14T13:15:45Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0x3ea55063cb68, NoStatistics: false}
2026-12-14T13:15:45Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T13:15:45Z	info	snapshot/v3_snapshot.go:397	bumping latest revision	{"latest-revision": 561, "bump-amount": 1000000000, "new-latest-revision": 1000000561}
2026-12-14T13:15:45Z	info	snapshot/v3_snapshot.go:414	marking revision compacted	{"revision": 1000000561}
2026-12-14T13:15:45Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0x3ea550992070, NoStatistics: false}
2026-12-14T13:15:45Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T13:15:45Z	info	membership/cluster.go:408	added member	{"cluster-id": "c74448475845f0fb", "local-member-id": "0", "added-peer-id": "e58c878e0e01014", "added-peer-peer-urls": ["https://172.18.0.2:2380"], "added-peer-is-learner": false}
2026-12-14T13:15:45Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0x3ea55063c280, NoStatistics: false}
2026-12-14T13:15:45Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T13:15:45Z	info	snapshot/v3_snapshot.go:334	restored snapshot	{"path": "/var/lib/etcd/kc-c17-snapshot.db", "wal-dir": "/var/lib/etcd/restored/member/wal", "data-dir": "/var/lib/etcd/restored", "snap-dir": "/var/lib/etcd/restored/member/snap", "initial-memory-map-size": 10737418240}

# Steps 15 to 19: stop the control plane, swap the folders, start it again
$ docker exec kc-c17-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/*.yaml /etc/kubernetes/manifests-off/"

$ docker exec kc-c17-control-plane crictl ps
CONTAINER           IMAGE               CREATED             STATE               NAME                     ATTEMPT             POD ID              POD                                       NAMESPACE
c239b3a9ade76       520212b8b0fcd       44 seconds ago      Running             coredns                  0                   a111a6be17f4a       coredns-559f6c778d-zg59j                  kube-system
e0d672356f657       520212b8b0fcd       45 seconds ago      Running             coredns                  0                   8ddb15a7f8fda       coredns-559f6c778d-vgkfz                  kube-system
c755fbb65f1a2       c82008e2cd018       45 seconds ago      Running             local-path-provisioner   0                   03cf36a9dd0c9       local-path-provisioner-75f7fc7dc5-bvqn5   local-path-storage
e2e3e80c9ceab       4626fe10df5b9       58 seconds ago      Running             kindnet-cni              0                   6bfee3c809115       kindnet-d8t2z                             kube-system
d7cfbb4f23375       d6a28daf3e6b0       59 seconds ago      Running             kube-proxy               0                   b9fe5750142ab       kube-proxy-xkdx6                          kube-system

$ docker exec kc-c17-control-plane sh -c "mkdir -p /root/etcd-before-restore && mv /var/lib/etcd/member /var/lib/etcd/kc-c17-snapshot.db /root/etcd-before-restore/ && mv /var/lib/etcd/restored/member /var/lib/etcd/member && rmdir /var/lib/etcd/restored"

$ docker exec kc-c17-control-plane sh -c "mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"

$ docker exec kc-c17-control-plane systemctl restart kubelet

# Steps 20 to 23: the API answers again, the Deployment is back, after-snapshot is gone, the revision jumped
$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c17-control-plane   Ready    control-plane   80s   v1.37.0

$ kubectl get deployment,configmap -n c17
NAME                         READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/daftar-api   2/2     2            2           42s

NAME                         DATA   AGE
configmap/kapra-settings     1      42s
configmap/kube-root-ca.crt   1      44s

$ kubectl rollout status deployment/daftar-api -n c17 --timeout=180s
deployment "daftar-api" successfully rolled out

$ kubectl --context kind-kc-c17 create configmap rv-check -n c17 --from-literal=a=1 -o jsonpath="{.metadata.resourceVersion}"
1000000628

# Steps 24 to 28: run.mjs --record (it repeats the drill once and measures the downtime), the facts, the test
$ node challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/run.mjs --record
context guard: ok (kind-kc-c17)
etcdutl in etcd image:  yes
your restore:           deleted objects back: yes   after-snapshot gone: yes   swap done: yes
drill snapshot:         revision 1000000629, 408 keys (kept on the node)
drill restore:          member kc-c17-control-plane, peer https://172.18.0.2:2380, revision bumped by 1000000000
control plane stopped:  4 static Pods gone after 32.2 s
static Pod files are back in /etc/kubernetes/manifests
drill:                  drill-before back: yes   drill-after gone: yes
new resourceVersion:    10 digits (revision bumped)
API down for:           38.1 s
daftar-api ready again: yes
facts written: c17.p2 (node toolkit/facts.js c17.p2)
results.md written

$ node toolkit/facts.js c17.p2
c17.p2.api_down_s                       = 38.1
c17.p2.app_ready_after_restore          = true
c17.p2.drill_after_gone                 = true
c17.p2.drill_before_back                = true
c17.p2.etcdutl_in_etcd_image            = true
c17.p2.rv_after_restore_digits          = 10
c17.p2.snapshot_revision                = 1000000629
c17.p2.snapshot_total_keys              = 408
c17.p2.your_restore_after_snapshot_gone = true
c17.p2.your_restore_deleted_back        = true
c17.p2.your_restore_swap_done           = true

$ node --test challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/test.mjs
✔ files: prediction.json holds your guess (1.463193ms)
✔ files: kapra.yaml is the given Deployment, ConfigMap and Secret, labelled for challenge 17 (3.214954ms)
✔ files: the challenge's .gitignore keeps keys and snapshots out of Git (0.244205ms)
✔ git: your guess was committed before the run (12.765717ms)
✔ git: no key, certificate or snapshot file is tracked (3.670463ms)
✔ logic: the member flags from etcd.yaml and the restore arguments (0.74132ms)
✔ facts: your restore brought back the deleted objects (0.298435ms)
✔ facts: your restore removed after-snapshot (0.265755ms)
✔ facts: you swapped the data folder by hand (0.358006ms)
✔ facts: the drill restored drill-before and dropped drill-after (0.439788ms)
✔ facts: the revision was bumped (0.266837ms)
✔ facts: the snapshot and the downtime were measured (0.1987ms)
✔ facts: daftar-api was ready again after the restore (0.187539ms)
ℹ tests 13
ℹ suites 0
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 116.271283

$ git add challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/results.md facts.json && git commit -m "Challenge 17 part 2: back up and restore etcd"
[main 64d3011] Challenge 17 part 2: back up and restore etcd
 2 files changed, 28 insertions(+), 2 deletions(-)

$ git status --short challenges/challenge-17-control-plane
 D challenges/challenge-17-control-plane/part-1-what-kubeadm-built/reference/findings.md
 D challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/reference/prediction.json
```
