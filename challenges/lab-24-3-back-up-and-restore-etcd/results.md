# Lab 24.3: back up and restore etcd, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

The reference commands of reference/restore-commands.md, in their order, with the reference findings.md laid over the starter. etcdutl was in the node's etcd image (3.7.0), so the fallback etcdutl.mjs was not needed. The README steps were followed with --context where the README has it; the copy of the snapshot lives in ~/kc-c24-backup, which the script deletes at the end (as the README says to do after the pass). Nothing needed a person.

Key numbers: the snapshot was revision 576 with 383 keys (1.2 MB, version 3.7.0); the namespace kapra and its ConfigMap, Secret and SaleDay came back with the same UIDs; daftar-api was ready again; `note-after-backup` was gone; the old data folder sat in /root/etcd-before-restore; a new object got a resourceVersion of 10 digits; the copy had mode 600 and a matching checksum; no snapshot is tracked by Git. The test passes (3 of 3). run.mjs measured 0.9 minutes since setup.mjs.

```text
==================================================================
Before the lab: the cluster, the image, setup.mjs
==================================================================

$ node toolkit/cluster.mjs delete kc-c24
cluster.mjs: no cluster kc-c24, nothing to delete

$ node toolkit/cluster.mjs create kc-c24
cluster.mjs: creating kc-c24 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c24-control-plane is Ready
cluster.mjs: current context is now kind-kc-c24
cluster.mjs: done in 46 s

$ kubectl config current-context
kind-kc-c24

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.5s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.0s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 3.15MB / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 17.83MB / 50.91MB 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.33MB / 50.91MB 0.4s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 2.2s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.6s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.9s done
#9 writing image sha256:4a3a5cd6b4b6937a077a6445f71e0cf4ce7f36b6c1250275a7b8db2198f4d5cf done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.9s

$ kind load docker-image daftar-api:1.0.0 --name kc-c24
Image: "daftar-api:1.0.0" with ID "sha256:4a3a5cd6b4b6937a077a6445f71e0cf4ce7f36b6c1250275a7b8db2198f4d5cf" not yet present on node "kc-c24-control-plane", loading...

$ node challenges/lab-24-3-back-up-and-restore-etcd/setup.mjs
context guard: ok (kind-kc-c24)
CRD saledays.kapra.example.com is Established
applied kapra.yaml; daftar-api is ready
namespace  uid da6650a3-0980-47de-b297-4620a88f45ac
configmap  uid 71329c70-85c9-4de8-b1b2-f4c03d63e475
secret     uid 54b1de3a-6ffe-4135-ae88-9065806ffd6e
saleday    uid 42957140-cab7-4ce3-b8cd-752429d49966
SaleDay eid-sale resourceVersion 556
recorded in .lab-state.json; next: read etcd's flags and save a snapshot

# the starter test fails on purpose
$ node --test challenges/lab-24-3-back-up-and-restore-etcd/test.mjs
✖ findings.md: five answers, with your numbers and both flags (1.44818ms)
✔ no snapshot is tracked by Git (4.840533ms)
✖ facts: the restore brought kapra back, and the backup is kept safely (2.190814ms)
ℹ tests 3
ℹ suites 0
ℹ pass 1
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 119.888767

✖ failing tests:

test at challenges/lab-24-3-back-up-and-restore-etcd/test.mjs:26:1
✖ findings.md: five answers, with your numbers and both flags (1.44818ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-3-back-up-and-restore-etcd/test.mjs:28:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-24-3-back-up-and-restore-etcd/test.mjs:39:1
✖ facts: the restore brought kapra back, and the backup is kept safely (2.190814ms)
  AssertionError [ERR_ASSERTION]: l24.3.namespace_uid_match is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.cleanup_ran is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.objects_uid_match is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.app_ready is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.after_snapshot_gone is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.swap_by_hand is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.offsite_copy_ok is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.rv_after_restore_digits is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.snapshot_in_git is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  l24.3.offsite_mode is undefined: chmod 600 ~/kc-c24-backup/kc-c24-before.db
  l24.3.minutes is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
  + actual - expected
  
  + [
  +   'l24.3.namespace_uid_match is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.cleanup_ran is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.objects_uid_match is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.app_ready is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.after_snapshot_gone is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.swap_by_hand is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.offsite_copy_ok is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.rv_after_restore_digits is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.snapshot_in_git is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs',
  +   'l24.3.offsite_mode is undefined: chmod 600 ~/kc-c24-backup/kc-c24-before.db',
  +   'l24.3.minutes is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-3-back-up-and-restore-etcd/test.mjs:60:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l24.3.namespace_uid_match is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.cleanup_ran is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.objects_uid_match is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.app_ready is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.after_snapshot_gone is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.swap_by_hand is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.offsite_copy_ok is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.rv_after_restore_digits is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.snapshot_in_git is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs', 'l24.3.offsite_mode is undefined: chmod 600 ~/kc-c24-backup/kc-c24-before.db', 'l24.3.minutes is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)


==================================================================
The tools, in the order you meet them
==================================================================

$ docker exec kc-c24-control-plane grep -e "--listen-client-urls=" -e "--data-dir=" -e "--name=" -e "--initial-cluster=" -e "--initial-advertise-peer-urls=" /etc/kubernetes/manifests/etcd.yaml
    - --data-dir=/var/lib/etcd
    - --initial-advertise-peer-urls=https://172.18.0.2:2380
    - --initial-cluster=kc-c24-control-plane=https://172.18.0.2:2380
    - --listen-client-urls=https://127.0.0.1:2379,https://172.18.0.2:2379
    - --name=kc-c24-control-plane

# etcdutl in the etcd image, or the fallback of the README
$ kubectl --context kind-kc-c24 exec -n kube-system etcd-kc-c24-control-plane -- etcdutl version
etcdutl version: 3.7.0
API version: 3.7

$ kubectl get namespace kapra -o jsonpath="{.metadata.uid}"
da6650a3-0980-47de-b297-4620a88f45ac
$ kubectl get saledays -n kapra
NAME       AGE
eid-sale   10s


==================================================================
The snapshot, the off-node copy and its checksum (before the cleanup)
==================================================================

$ kubectl --context kind-kc-c24 exec -n kube-system etcd-kc-c24-control-plane -- etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /var/lib/etcd/kc-c24-before.db
{"level":"info","ts":"2026-12-14T12:15:51.975914Z","caller":"snapshot/v3_snapshot.go:83","msg":"created temporary db file","path":"/var/lib/etcd/kc-c24-before.db.part"}
{"level":"info","ts":"2026-12-14T12:15:51.983672Z","logger":"client","caller":"v3/maintenance.go:236","msg":"opened snapshot stream; downloading"}
{"level":"info","ts":"2026-12-14T12:15:51.985786Z","caller":"snapshot/v3_snapshot.go:96","msg":"fetching snapshot","endpoint":"https://127.0.0.1:2379"}
{"level":"info","ts":"2026-12-14T12:15:51.999633Z","logger":"client","caller":"v3/maintenance.go:302","msg":"completed snapshot read; closing"}
{"level":"info","ts":"2026-12-14T12:15:52.001025Z","caller":"snapshot/v3_snapshot.go:111","msg":"fetched snapshot","endpoint":"https://127.0.0.1:2379","size":"1.2 MB","took":"25.004484ms","etcd-version":"3.7.0"}
{"level":"info","ts":"2026-12-14T12:15:52.001127Z","caller":"snapshot/v3_snapshot.go:121","msg":"saved","path":"/var/lib/etcd/kc-c24-before.db"}
Snapshot saved at /var/lib/etcd/kc-c24-before.db
Server version 3.7.0

$ kubectl --context kind-kc-c24 exec -n kube-system etcd-kc-c24-control-plane -- etcdutl --write-out=table snapshot status /var/lib/etcd/kc-c24-before.db
┌──────────┬──────────┬────────────┬────────────┬─────────┐
│   HASH   │ REVISION │ TOTAL KEYS │ TOTAL SIZE │ VERSION │
├──────────┼──────────┼────────────┼────────────┼─────────┤
│ e455989e │      576 │        383 │     1.2 MB │   3.7.0 │
└──────────┴──────────┴────────────┴────────────┴─────────┘

$ mkdir -p ~/kc-c24-backup

$ docker cp kc-c24-control-plane:/var/lib/etcd/kc-c24-before.db ~/kc-c24-backup/

$ chmod 600 ~/kc-c24-backup/kc-c24-before.db

$ (cd ~/kc-c24-backup && sha256sum kc-c24-before.db > kc-c24-before.db.sha256 && cat kc-c24-before.db.sha256)
ef8db062c019905f5102a89c61e5dbf6db8de818980972f8010a9f7c362d6edc  kc-c24-before.db

$ (cd ~/kc-c24-backup && sha256sum -c kc-c24-before.db.sha256)
kc-c24-before.db: OK

$ ls -l ~/kc-c24-backup
total 1212
-rw------- 1 runner runner 1232928 Dec 14 12:15 kc-c24-before.db
-rw-r--r-- 1 runner runner      83 Dec 14 12:15 kc-c24-before.db.sha256


==================================================================
Friday: the cleanup script deletes kapra
==================================================================

$ node challenges/lab-24-3-back-up-and-restore-etcd/friday-cleanup.mjs
context guard: ok (kind-kc-c24)
deleting namespace kapra
wrote configmap note-after-backup in default
next: restore etcd from your snapshot

$ kubectl get namespace
NAME                 STATUS   AGE
default              Active   59s
kube-node-lease      Active   59s
kube-public          Active   59s
kube-system          Active   59s
local-path-storage   Active   55s

$ kubectl get configmap note-after-backup
NAME                DATA   AGE
note-after-backup   1      0s


==================================================================
The restore, by hand
==================================================================

node address read from etcd.yaml (the <node-ip> of the README): 172.18.0.2

# check the copy before restoring from it
$ (cd ~/kc-c24-backup && sha256sum -c kc-c24-before.db.sha256)
kc-c24-before.db: OK

$ kubectl --context kind-kc-c24 exec -n kube-system etcd-kc-c24-control-plane -- etcdutl snapshot restore /var/lib/etcd/kc-c24-before.db --data-dir /var/lib/etcd/restored --name kc-c24-control-plane --initial-cluster kc-c24-control-plane=https://172.18.0.2:2380 --initial-advertise-peer-urls https://172.18.0.2:2380 --bump-revision 1000000000 --mark-compacted
2026-12-14T12:16:02Z	info	snapshot/v3_snapshot.go:306	restoring snapshot	{"path": "/var/lib/etcd/kc-c24-before.db", "wal-dir": "/var/lib/etcd/restored/member/wal", "data-dir": "/var/lib/etcd/restored", "snap-dir": "/var/lib/etcd/restored/member/snap", "initial-memory-map-size": 10737418240}
2026-12-14T12:16:02Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0xad3ead4a2b8, NoStatistics: false}
2026-12-14T12:16:02Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T12:16:02Z	info	schema/membership.go:125	Trimming membership information from the backend...
2026-12-14T12:16:02Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0xad3eae20048, NoStatistics: false}
2026-12-14T12:16:02Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T12:16:02Z	info	snapshot/v3_snapshot.go:397	bumping latest revision	{"latest-revision": 576, "bump-amount": 1000000000, "new-latest-revision": 1000000576}
2026-12-14T12:16:02Z	info	snapshot/v3_snapshot.go:414	marking revision compacted	{"revision": 1000000576}
2026-12-14T12:16:02Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0xad3eae20168, NoStatistics: false}
2026-12-14T12:16:02Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T12:16:02Z	info	membership/cluster.go:408	added member	{"cluster-id": "c74448475845f0fb", "local-member-id": "0", "added-peer-id": "e58c878e0e01014", "added-peer-peer-urls": ["https://172.18.0.2:2380"], "added-peer-is-learner": false}
2026-12-14T12:16:02Z	info	bbolt	backend/backend.go:213	Opening db file (/var/lib/etcd/restored/member/snap/db) with mode -rw------- and with options: {Timeout: 0s, NoGrowSync: false, NoFreelistSync: true, PreLoadFreelist: false, FreelistType: , ReadOnly: false, MmapFlags: 8000, InitialMmapSize: 10737418240, PageSize: 0, MaxSize: 0, NoSync: false, OpenFile: 0x0, Mlock: false, Logger: 0xad3eae206f0, NoStatistics: false}
2026-12-14T12:16:02Z	info	bbolt	bbolt@v1.5.0/db.go:327	Opening bbolt db (/var/lib/etcd/restored/member/snap/db) successfully
2026-12-14T12:16:02Z	info	snapshot/v3_snapshot.go:334	restored snapshot	{"path": "/var/lib/etcd/kc-c24-before.db", "wal-dir": "/var/lib/etcd/restored/member/wal", "data-dir": "/var/lib/etcd/restored", "snap-dir": "/var/lib/etcd/restored/member/snap", "initial-memory-map-size": 10737418240}

# stop the control plane: the static Pod files out, wait until the containers are gone
$ docker exec kc-c24-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/*.yaml /etc/kubernetes/manifests-off/"

$ docker exec kc-c24-control-plane crictl ps
CONTAINER           IMAGE               CREATED              STATE               NAME                     ATTEMPT             POD ID              POD                                       NAMESPACE
f2d92f337550c       520212b8b0fcd       About a minute ago   Running             coredns                  0                   066450eb33bf2       coredns-559f6c778d-tgrwp                  kube-system
18f999b8ff607       520212b8b0fcd       About a minute ago   Running             coredns                  0                   b6b7237250f97       coredns-559f6c778d-5xhqb                  kube-system
967939a6a1558       c82008e2cd018       About a minute ago   Running             local-path-provisioner   0                   dabb67eaee5e8       local-path-provisioner-75f7fc7dc5-frmll   local-path-storage
ad9dbcd192378       4626fe10df5b9       About a minute ago   Running             kindnet-cni              0                   882b74a539cbd       kindnet-6phxd                             kube-system
5cba718dcc2c2       d6a28daf3e6b0       About a minute ago   Running             kube-proxy               0                   ebd9f6155d4ce       kube-proxy-hcln2                          kube-system

# swap the data folders, keep the old one
$ docker exec kc-c24-control-plane sh -c "mkdir -p /root/etcd-before-restore && mv /var/lib/etcd/member /var/lib/etcd/kc-c24-before.db /root/etcd-before-restore/ && mv /var/lib/etcd/restored/member /var/lib/etcd/member && rmdir /var/lib/etcd/restored"

$ docker exec kc-c24-control-plane sh -c "mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"

$ docker exec kc-c24-control-plane systemctl restart kubelet

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c24-control-plane   Ready    control-plane   98s   v1.37.0

$ kubectl get namespace kapra -o jsonpath="{.metadata.uid}"
da6650a3-0980-47de-b297-4620a88f45ac
$ kubectl get deployment,configmap,secret,saledays -n kapra
NAME                         READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/daftar-api   2/2     2            2           63s

NAME                         DATA   AGE
configmap/kapra-settings     1      63s
configmap/kube-root-ca.crt   1      63s

NAME                 TYPE     DATA   AGE
secret/db-password   Opaque   1      63s

NAME                                 AGE
saleday.kapra.example.com/eid-sale   61s

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=240s
deployment "daftar-api" successfully rolled out

$ kubectl get configmap note-after-backup
Error from server (NotFound): configmaps "note-after-backup" not found
(exit 1)

$ kubectl --context kind-kc-c24 create configmap rv-check -n default --from-literal=a=1 -o jsonpath="{.metadata.resourceVersion}"
1000000642

$ docker exec kc-c24-control-plane ls /root/etcd-before-restore
kc-c24-before.db
member


==================================================================
findings.md (the reference answers), run.mjs, facts, test, commit
==================================================================

$ cp challenges/lab-24-3-back-up-and-restore-etcd/reference/findings.md challenges/lab-24-3-back-up-and-restore-etcd/findings.md   (the reference fix of this file)

$ node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
context guard: ok (kind-kc-c24)
etcdutl in the node's etcd image: yes
namespace  same UID
configmap  same UID
secret     same UID
saleday    same UID
daftar-api 2 ready: true; note-after-backup gone: true; old member folder in /root/etcd-before-restore: true
a new object's resourceVersion has 10 digits
~/kc-c24-backup/kc-c24-before.db: checksum matches, mode 600
minutes: 0.9
facts written: node toolkit/facts.js l24.3

$ node toolkit/facts.js l24.3
l24.3.after_snapshot_gone     = true
l24.3.app_ready               = true
l24.3.cleanup_ran             = true
l24.3.etcdutl_in_etcd_image   = true
l24.3.minutes                 = 0.9
l24.3.namespace_uid_match     = true
l24.3.objects_uid_match       = true
l24.3.offsite_copy_ok         = true
l24.3.offsite_mode            = "600"
l24.3.rv_after_restore_digits = 10
l24.3.snapshot_in_git         = false
l24.3.swap_by_hand            = true

$ node --test challenges/lab-24-3-back-up-and-restore-etcd/test.mjs
✔ findings.md: five answers, with your numbers and both flags (1.249646ms)
✔ no snapshot is tracked by Git (4.695449ms)
✔ facts: the restore brought kapra back, and the backup is kept safely (1.013907ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 113.59104

$ git add challenges/lab-24-3-back-up-and-restore-etcd facts.json && git commit -m "Lab 24.3: back up and restore etcd"
[main 67ae4fa] Lab 24.3: back up and restore etcd
 5 files changed, 33 insertions(+), 43 deletions(-)
 delete mode 100644 challenges/lab-24-3-back-up-and-restore-etcd/reference/findings.md
 delete mode 100644 challenges/lab-24-3-back-up-and-restore-etcd/reference/restore-commands.md
 create mode 100644 facts.json

$ git ls-files '*.db'

$ cat facts.json
{
  "l24.3.after_snapshot_gone": true,
  "l24.3.app_ready": true,
  "l24.3.cleanup_ran": true,
  "l24.3.etcdutl_in_etcd_image": true,
  "l24.3.minutes": 0.9,
  "l24.3.namespace_uid_match": true,
  "l24.3.objects_uid_match": true,
  "l24.3.offsite_copy_ok": true,
  "l24.3.offsite_mode": "600",
  "l24.3.rv_after_restore_digits": 10,
  "l24.3.snapshot_in_git": false,
  "l24.3.swap_by_hand": true
}

$ node --test challenges/lab-24-3-back-up-and-restore-etcd/test.mjs
✔ findings.md: five answers, with your numbers and both flags (1.243665ms)
✔ no snapshot is tracked by Git (4.581016ms)
✔ facts: the restore brought kapra back, and the backup is kept safely (1.019548ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 109.998032


$ rm -rf ~/kc-c24-backup
$ node toolkit/cluster.mjs delete kc-c24
cluster.mjs: deleting kc-c24
cluster.mjs: done
cleanup done (script exit 0)
```
