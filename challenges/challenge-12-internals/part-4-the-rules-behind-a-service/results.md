# Challenge 12, part 4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49272404226 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `prediction.json` (0 endpoint rules at zero replicas). No challenge bug was found in this part.

Key numbers: kube-proxy mode `iptables`; **2** endpoint rules at 2 replicas, **3** at 3 (first probability **0.33333333349**), **0** at 0 with a `REJECT` rule for `c12/daftar-api has no endpoints`; the DNAT rules match the slice; the kubelet is `active` and is not a Pod; **2** daftar-api containers in `crictl ps`; the CNI config is `10-kindnet.conflist` (plugin types `ptp` and `portmap`, ipam `host-local`); **0** CSI drivers; default provisioner `rancher.io/local-path`. The test passes.

```text
Part 4: the rules behind a Service, and the node
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs
✖ prediction.json holds your guess (1.002048ms)
▶ facts from run.mjs
  ✖ kube-proxy runs in iptables mode (0.325648ms)
  ✖ one endpoint rule per ready Pod, and a REJECT at zero (0.182762ms)
  ✖ the node: the kubelet is a service, containers under crictl, kindnet (0.125558ms)
✖ facts from run.mjs (1.047772ms)
ℹ tests 4
ℹ suites 1
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 61.989059

✖ failing tests:

test at challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:19:1
✖ prediction.json holds your guess (1.002048ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json and commit it first
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:22:10)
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

test at challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:32:3
✖ kube-proxy runs in iptables mode (0.325648ms)
  AssertionError [ERR_ASSERTION]: c12.p4.proxy_mode is missing: run node challenges/challenge-12-internals/part-4-the-rules-behind-a-service/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:28:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:33:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9 {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:36:3
✖ one endpoint rule per ready Pod, and a REJECT at zero (0.182762ms)
  AssertionError [ERR_ASSERTION]: c12.p4.endpoint_rules_at_2 is missing: run node challenges/challenge-12-internals/part-4-the-rules-behind-a-service/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:28:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:37:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Promise.all (index 0)
      at async Suite.run (node:internal/test_runner/test:1905:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:44:3
✖ the node: the kubelet is a service, containers under crictl, kindnet (0.125558ms)
  AssertionError [ERR_ASSERTION]: c12.p4.kubelet_active is missing: run node challenges/challenge-12-internals/part-4-the-rules-behind-a-service/run.mjs first
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:28:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs:45:18)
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
(exit 1)

# Steps 2 to 4: the guess (the reference value), committed before the scale to zero
$ cp challenges/challenge-12-internals/part-4-the-rules-behind-a-service/reference/prediction.json challenges/challenge-12-internals/part-4-the-rules-behind-a-service/prediction.json   (the reference answer for this file)

$ cat challenges/challenge-12-internals/part-4-the-rules-behind-a-service/prediction.json
{ "endpoint_rules_at_zero_guess": 0 }

$ git add challenges/challenge-12-internals/part-4-the-rules-behind-a-service/prediction.json && git commit -m "Challenge 12 part 4: my guess"
[main 3e71b2a] Challenge 12 part 4: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Steps 5 to 8: the Deployment, the Service, the cluster IP and the two addresses
$ kubectl --context kind-kc-c12 apply -f challenges/challenge-12-internals/part-4-the-rules-behind-a-service/deployment.yaml -f challenges/challenge-12-internals/part-4-the-rules-behind-a-service/service.yaml
deployment.apps/daftar-api created
service/daftar-api created

$ kubectl --context kind-kc-c12 rollout status deployment/daftar-api -n c12 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 2 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 2 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl get service daftar-api -n c12
NAME         TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
daftar-api   ClusterIP   10.96.89.184   <none>        80/TCP    2s

$ kubectl get endpointslices -n c12 -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS   ENDPOINTS               AGE
daftar-api-pp2gl   IPv4          8080    10.244.0.7,10.244.0.8   2s

# Step 9: kube-proxy mode
$ kubectl get configmap kube-proxy -n kube-system -o yaml | grep -E "mode:"
    mode: iptables

# Step 10: the rules at two replicas
$ docker exec kc-c12-control-plane sh -c "iptables-save -t nat | grep c12/daftar-api"
-A KUBE-SEP-VPSHJSI2VKW22BCV -s 10.244.0.8/32 -m comment --comment "c12/daftar-api" -j KUBE-MARK-MASQ
-A KUBE-SEP-VPSHJSI2VKW22BCV -p tcp -m comment --comment "c12/daftar-api" -m tcp -j DNAT --to-destination 10.244.0.8:8080
-A KUBE-SEP-XYPVHXJ7X5S6X4Z7 -s 10.244.0.7/32 -m comment --comment "c12/daftar-api" -j KUBE-MARK-MASQ
-A KUBE-SEP-XYPVHXJ7X5S6X4Z7 -p tcp -m comment --comment "c12/daftar-api" -m tcp -j DNAT --to-destination 10.244.0.7:8080
-A KUBE-SERVICES -d 10.96.89.184/32 -p tcp -m comment --comment "c12/daftar-api cluster IP" -m tcp --dport 80 -j KUBE-SVC-PJCQJ43AVDFBEPE5
-A KUBE-SVC-PJCQJ43AVDFBEPE5 ! -s 10.244.0.0/16 -d 10.96.89.184/32 -p tcp -m comment --comment "c12/daftar-api cluster IP" -m tcp --dport 80 -j KUBE-MARK-MASQ
-A KUBE-SVC-PJCQJ43AVDFBEPE5 -m comment --comment "c12/daftar-api -> 10.244.0.7:8080" -m statistic --mode random --probability 0.50000000000 -j KUBE-SEP-XYPVHXJ7X5S6X4Z7
-A KUBE-SVC-PJCQJ43AVDFBEPE5 -m comment --comment "c12/daftar-api -> 10.244.0.8:8080" -j KUBE-SEP-VPSHJSI2VKW22BCV

# Steps 11 and 12: three replicas
$ kubectl --context kind-kc-c12 scale deployment/daftar-api -n c12 --replicas=3
deployment.apps/daftar-api scaled

$ kubectl --context kind-kc-c12 rollout status deployment/daftar-api -n c12 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ docker exec kc-c12-control-plane sh -c "iptables-save -t nat | grep c12/daftar-api"
-A KUBE-SEP-VP47MUAYLBVUV4RQ -s 10.244.0.9/32 -m comment --comment "c12/daftar-api" -j KUBE-MARK-MASQ
-A KUBE-SEP-VP47MUAYLBVUV4RQ -p tcp -m comment --comment "c12/daftar-api" -m tcp -j DNAT --to-destination 10.244.0.9:8080
-A KUBE-SEP-VPSHJSI2VKW22BCV -s 10.244.0.8/32 -m comment --comment "c12/daftar-api" -j KUBE-MARK-MASQ
-A KUBE-SEP-VPSHJSI2VKW22BCV -p tcp -m comment --comment "c12/daftar-api" -m tcp -j DNAT --to-destination 10.244.0.8:8080
-A KUBE-SEP-XYPVHXJ7X5S6X4Z7 -s 10.244.0.7/32 -m comment --comment "c12/daftar-api" -j KUBE-MARK-MASQ
-A KUBE-SEP-XYPVHXJ7X5S6X4Z7 -p tcp -m comment --comment "c12/daftar-api" -m tcp -j DNAT --to-destination 10.244.0.7:8080
-A KUBE-SERVICES -d 10.96.89.184/32 -p tcp -m comment --comment "c12/daftar-api cluster IP" -m tcp --dport 80 -j KUBE-SVC-PJCQJ43AVDFBEPE5
-A KUBE-SVC-PJCQJ43AVDFBEPE5 ! -s 10.244.0.0/16 -d 10.96.89.184/32 -p tcp -m comment --comment "c12/daftar-api cluster IP" -m tcp --dport 80 -j KUBE-MARK-MASQ
-A KUBE-SVC-PJCQJ43AVDFBEPE5 -m comment --comment "c12/daftar-api -> 10.244.0.7:8080" -m statistic --mode random --probability 0.33333333349 -j KUBE-SEP-XYPVHXJ7X5S6X4Z7
-A KUBE-SVC-PJCQJ43AVDFBEPE5 -m comment --comment "c12/daftar-api -> 10.244.0.8:8080" -m statistic --mode random --probability 0.50000000000 -j KUBE-SEP-VPSHJSI2VKW22BCV
-A KUBE-SVC-PJCQJ43AVDFBEPE5 -m comment --comment "c12/daftar-api -> 10.244.0.9:8080" -j KUBE-SEP-VP47MUAYLBVUV4RQ

# Steps 13 and 14: zero replicas
$ kubectl --context kind-kc-c12 scale deployment/daftar-api -n c12 --replicas=0
deployment.apps/daftar-api scaled

$ docker exec kc-c12-control-plane sh -c "iptables-save  | grep c12/daftar-api"
-A KUBE-SERVICES -d 10.96.89.184/32 -p tcp -m comment --comment "c12/daftar-api has no endpoints" -m tcp --dport 80 -j REJECT --reject-with icmp-port-unreachable

# Step 15: back to two
$ kubectl --context kind-kc-c12 scale deployment/daftar-api -n c12 --replicas=2
deployment.apps/daftar-api scaled

$ kubectl --context kind-kc-c12 rollout status deployment/daftar-api -n c12 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 2 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 2 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Steps 16 to 20: the node's own parts
$ docker exec kc-c12-control-plane systemctl is-active kubelet
active

$ docker exec kc-c12-control-plane crictl ps
CONTAINER           IMAGE               CREATED             STATE               NAME                      ATTEMPT             POD ID              POD                                            NAMESPACE
561c1da902f20       ae9817ef7bd1f       2 seconds ago       Running             daftar-api                0                   b3dde192ef19d       daftar-api-58c4dc7fbc-pms6z                    c12
88a2a096b85ec       ae9817ef7bd1f       2 seconds ago       Running             daftar-api                0                   52b67d19152e0       daftar-api-58c4dc7fbc-q6rwc                    c12
a176ba9a57420       ae9817ef7bd1f       38 seconds ago      Running             web                       0                   56f3799489e1e       web-b5bbf8747-xlzcs                            c12
9b51fa3e82158       520212b8b0fcd       3 minutes ago       Running             coredns                   0                   f58d1f27e2144       coredns-559f6c778d-2mlhn                       kube-system
74c081bc729f5       520212b8b0fcd       3 minutes ago       Running             coredns                   0                   18042a7ac3971       coredns-559f6c778d-sqc6r                       kube-system
8337cd03489bc       c82008e2cd018       3 minutes ago       Running             local-path-provisioner    0                   4c9aeccdc396a       local-path-provisioner-75f7fc7dc5-h56ts        local-path-storage
acf9d15b3abf3       4626fe10df5b9       3 minutes ago       Running             kindnet-cni               0                   7f3d9c6eb2c9c       kindnet-d54mh                                  kube-system
9fea41a0cc407       d6a28daf3e6b0       3 minutes ago       Running             kube-proxy                0                   40d934cf0b404       kube-proxy-rjcss                               kube-system
ae7c2adada07d       270fbeb697171       3 minutes ago       Running             etcd                      0                   2351032a8aa88       etcd-kc-c12-control-plane                      kube-system
ec3164c836641       1fabf80a1273a       3 minutes ago       Running             kube-scheduler            0                   6f2019d1a37dc       kube-scheduler-kc-c12-control-plane            kube-system
77db57e2943b7       364b3c3d9ec19       3 minutes ago       Running             kube-controller-manager   0                   fbf0f07c8c75a       kube-controller-manager-kc-c12-control-plane   kube-system
b24dde7641c81       bec5f0e1e2eeb       3 minutes ago       Running             kube-apiserver            0                   31970fc95d422       kube-apiserver-kc-c12-control-plane            kube-system

$ docker exec kc-c12-control-plane crictl pods --namespace c12
POD ID              CREATED             STATE               NAME                          NAMESPACE           ATTEMPT             RUNTIME
b3dde192ef19d       2 seconds ago       Ready               daftar-api-58c4dc7fbc-pms6z   c12                 0                   (default)
52b67d19152e0       2 seconds ago       Ready               daftar-api-58c4dc7fbc-q6rwc   c12                 0                   (default)
045a2f92a7ca4       12 seconds ago      NotReady            daftar-api-58c4dc7fbc-8b9mx   c12                 0                   (default)
afdc1f958aa9d       17 seconds ago      NotReady            daftar-api-58c4dc7fbc-gds8r   c12                 0                   (default)
2214aeebe0ae8       17 seconds ago      NotReady            daftar-api-58c4dc7fbc-s2cmp   c12                 0                   (default)
56f3799489e1e       38 seconds ago      Ready               web-b5bbf8747-xlzcs           c12                 0                   (default)

$ docker exec kc-c12-control-plane ls /etc/cni/net.d
10-kindnet.conflist

$ docker exec kc-c12-control-plane cat /etc/cni/net.d/10-kindnet.conflist

{
	"cniVersion": "0.3.1",
	"name": "kindnet",
	"plugins": [
	{
		"type": "ptp",
		"ipMasq": false,
		"ipam": {
			"type": "host-local",
			"dataDir": "/run/cni-ipam-state",
			"routes": [
				
				
				{ "dst": "0.0.0.0/0" }
			],
			"ranges": [
				
				
				[ { "subnet": "10.244.0.0/24" } ]
			]
		}
		,
		"mtu": 1500
		
	},
	{
		"type": "portmap",
		"capabilities": {
			"portMappings": true
		}
	}
	]
}

# Steps 21 and 22: CSI drivers and the storage class
$ kubectl get csidrivers
No resources found

$ kubectl get storageclass
NAME                 PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
standard (default)   rancher.io/local-path   Delete          WaitForFirstConsumer   false                  3m31s

# Steps 23 to 25: run.mjs, the facts, the test
$ node challenges/challenge-12-internals/part-4-the-rules-behind-a-service/run.mjs
context guard: ok (kind-kc-c12)
proxy mode:           iptables   cluster IP: 10.96.89.184
endpoint rules:       2 at 2 replicas, 3 at 3, 0 at 0   DNAT matches the EndpointSlice: yes
first probability:    0.33333333349 at 3 replicas
no endpoints:         REJECT rule present
your guess at 0:      0
kubelet:              active, not a Pod
daftar-api containers in crictl: 2
CNI config:           10-kindnet.conflist (ptp, portmap; ipam host-local)
CSI drivers:          0   default provisioner: rancher.io/local-path
facts written: c12.p4 (node toolkit/facts.js c12.p4)

$ node toolkit/facts.js c12.p4
c12.p4.cluster_ip                        = "10.96.89.184"
c12.p4.cni_config_files                  = "10-kindnet.conflist"
c12.p4.cni_ipam_type                     = "host-local"
c12.p4.cni_plugin_types                  = "ptp,portmap"
c12.p4.crictl_daftar_containers          = 2
c12.p4.csi_drivers_count                 = 0
c12.p4.default_provisioner               = "rancher.io/local-path"
c12.p4.dnat_matches_slice                = true
c12.p4.endpoint_rules_at_0               = 0
c12.p4.endpoint_rules_at_2               = 2
c12.p4.endpoint_rules_at_3               = 3
c12.p4.first_probability_at_3            = "0.33333333349"
c12.p4.kubelet_active                    = "active"
c12.p4.kubelet_is_a_pod                  = false
c12.p4.no_endpoints_reject_at_0          = true
c12.p4.prediction_endpoint_rules_at_zero = 0
c12.p4.proxy_mode                        = "iptables"

$ node --test challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs
✔ prediction.json holds your guess (0.72481ms)
▶ facts from run.mjs
  ✔ kube-proxy runs in iptables mode (0.279264ms)
  ✔ one endpoint rule per ready Pod, and a REJECT at zero (0.118194ms)
  ✔ the node: the kubelet is a service, containers under crictl, kindnet (0.137259ms)
✔ facts from run.mjs (0.850859ms)
ℹ tests 4
ℹ suites 1
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 61.261366

$ git add challenges/challenge-12-internals/part-4-the-rules-behind-a-service/prediction.json challenges/challenge-12-internals/part-4-the-rules-behind-a-service/results.md facts.json && git commit -m "Challenge 12 part 4: the rules behind a Service"
[main 14e214b] Challenge 12 part 4: the rules behind a Service
 2 files changed, 34 insertions(+), 2 deletions(-)
```
