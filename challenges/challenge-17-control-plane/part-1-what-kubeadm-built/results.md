# Challenge 17, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49294668566 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core (an earlier run, 49280060175, had the same results for parts 1 and 2). Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The join line holds a bootstrap token, so the record shows it with the token and hash replaced and the token was deleted at once; `findings.md` is the reference file.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: kubeadm config `kubeadm.k8s.io/v1beta4`, `skipPhases: preflight`, five kinds of document; **5** kubeconfig files, **4** static Pod files, **14** files in `pki` and **8** in `pki/etcd`; four audit flags; the join line has a token and a CA hash. The test passes (10 of 10).

```text
Challenge 17, reference run: tools
============================================================


$ node --version
v24.22.3

$ docker version --format "{{.Server.Version}}"
28.0.4

$ kind version
kind v0.33.0 go1.26.7 linux/amd64

$ kubectl version --client
Client Version: v1.37.2
Kustomize Version: v5.8.1

$ git log --oneline | head -n 3
513c4e8 base

Before part 1: the cluster with the audit config, the image, the namespace
============================================================


$ node toolkit/check-setup.mjs
Node.js 24                     ok     v24.22.3
Docker engine reachable        ok     28.0.4
Docker cgroup version 2        ok     2
kind v0.33.0                   ok     v0.33.0
kubectl 1.36 to 1.38           ok     v1.37.2
Memory Docker can use          info   7933 MB
Free disk for Docker           ok     12.7 GB free
Current kubectl context        info   none set
wrote 8 facts to facts.json (c0.p1.*); no check failed

$ node toolkit/cluster.mjs create kc-c17 --config challenges/challenge-17-control-plane/kind-audit.yaml
cluster.mjs: creating kc-c17 from challenges/challenge-17-control-plane/kind-audit.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c17-control-plane is Ready
cluster.mjs: current context is now kind-kc-c17
cluster.mjs: done in 46 s

$ kubectl config current-context
kind-kc-c17

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c17-control-plane   Ready    control-plane   24s   v1.37.0

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.8s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 0.0s done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 3.15MB / 50.91MB 0.2s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 31.46MB / 50.91MB 0.4s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.3s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.4s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 40.89MB / 50.91MB 0.5s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.6s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.7s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.3s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.5s done
#9 writing image sha256:3e61a5ffbf5ff1d7f86386826bfd46ea38e996011b5b0656d69ffdbeafd7d1ad done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.5s

$ kind load docker-image daftar-api:1.0.0 --name kc-c17
Image: "daftar-api:1.0.0" with ID "sha256:3e61a5ffbf5ff1d7f86386826bfd46ea38e996011b5b0656d69ffdbeafd7d1ad" not yet present on node "kc-c17-control-plane", loading...

$ kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/namespace.yaml
namespace/c17 created

Part 1: what kubeadm built
============================================================


# Step 2: the test fails on the starter
$ node --test challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs
✖ files: every line of findings.md is filled in (1.610768ms)
✔ files: findings.md holds no join token (0.361403ms)
✔ logic: kubeadm.conf summary reads version, kinds and skipPhases (3.211476ms)
✔ logic: listings, audit flags and the join shape (0.766576ms)
✖ facts: kind wrote kubeadm v1beta4 and skips preflight (0.330655ms)
✖ facts: kubeadm.conf holds ClusterConfiguration and InitConfiguration (0.251237ms)
✖ facts: kubeadm-config holds the audit flag (0.275743ms)
✖ facts: the files the phases left (0.20415ms)
✖ facts: the API server has the audit flags (0.356203ms)
✖ facts: the join command had the documented shape (0.400305ms)
ℹ tests 10
ℹ suites 0
ℹ pass 3
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 108.577422

✖ failing tests:

test at challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:39:1
✖ files: every line of findings.md is filled in (1.610768ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:41:10)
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

test at challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:102:1
✖ facts: kind wrote kubeadm v1beta4 and skips preflight (0.330655ms)
  AssertionError [ERR_ASSERTION]: c17.p1.kubeadm_api_version is missing: run node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:103:16)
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

test at challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:107:1
✖ facts: kubeadm.conf holds ClusterConfiguration and InitConfiguration (0.251237ms)
  AssertionError [ERR_ASSERTION]: c17.p1.kubeadm_conf_kinds is missing: run node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:108:24)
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

test at challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:112:1
✖ facts: kubeadm-config holds the audit flag (0.275743ms)
  AssertionError [ERR_ASSERTION]: c17.p1.kubeadm_config_has_audit is missing: run node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:113:16)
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

test at challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:116:1
✖ facts: the files the phases left (0.20415ms)
  AssertionError [ERR_ASSERTION]: c17.p1.static_pod_files is missing: run node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:117:16)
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

test at challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:123:1
✖ facts: the API server has the audit flags (0.356203ms)
  AssertionError [ERR_ASSERTION]: c17.p1.audit_flags is missing: run node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:26:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs:124:24)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
[... 32 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 3 to 6: read what kubeadm built
$ docker exec kc-c17-control-plane cat /kind/kubeadm.conf
apiServer:
  certSANs:
  - localhost
  - 127.0.0.1
  extraArgs:
  - name: runtime-config
    value: ""
  - name: audit-policy-file
    value: /etc/kubernetes/policies/audit-policy.yaml
  - name: audit-log-path
    value: /var/log/kubernetes/kube-apiserver-audit.log
  - name: audit-log-maxsize
    value: "50"
  - name: audit-log-maxbackup
    value: "2"
  extraVolumes:
  - hostPath: /etc/kubernetes/policies
    mountPath: /etc/kubernetes/policies
    name: audit-policies
    pathType: DirectoryOrCreate
    readOnly: true
  - hostPath: /var/log/kubernetes
    mountPath: /var/log/kubernetes
    name: audit-logs
    pathType: DirectoryOrCreate
    readOnly: false
apiVersion: kubeadm.k8s.io/v1beta4
clusterName: kc-c17
controlPlaneEndpoint: kc-c17-control-plane:6443
controllerManager:
  extraArgs:
  - name: enable-hostpath-provisioner
    value: "true"
kind: ClusterConfiguration
kubernetesVersion: v1.37.0
networking:
  podSubnet: 10.244.0.0/16
  serviceSubnet: 10.96.0.0/16
scheduler:
  extraArgs: null
---
apiVersion: kubeadm.k8s.io/v1beta4
bootstrapTokens:
- token: abcdef.0123456789abcdef
kind: InitConfiguration
localAPIEndpoint:
  advertiseAddress: 172.18.0.2
  bindPort: 6443
nodeRegistration:
  criSocket: unix:///run/containerd/containerd.sock
  kubeletExtraArgs:
  - name: node-ip
    value: 172.18.0.2
  - name: provider-id
    value: kind://docker/kc-c17/kc-c17-control-plane
  - name: node-labels
    value: ""
skipPhases:
- preflight
---
apiVersion: kubeadm.k8s.io/v1beta4
controlPlane:
  localAPIEndpoint:
    advertiseAddress: 172.18.0.2
    bindPort: 6443
discovery:
  bootstrapToken:
    apiServerEndpoint: kc-c17-control-plane:6443
    token: abcdef.0123456789abcdef
    unsafeSkipCAVerification: true
kind: JoinConfiguration
nodeRegistration:
  criSocket: unix:///run/containerd/containerd.sock
  kubeletExtraArgs:
  - name: node-ip
    value: 172.18.0.2
  - name: provider-id
    value: kind://docker/kc-c17/kc-c17-control-plane
  - name: node-labels
    value: ""
skipPhases:
- preflight
---
apiVersion: kubelet.config.k8s.io/v1beta1
cgroupDriver: systemd
cgroupRoot: /kubelet
evictionHard:
  imagefs.available: 0%
  nodefs.available: 0%
  nodefs.inodesFree: 0%
failSwapOn: false
imageGCHighThresholdPercent: 100
kind: KubeletConfiguration
---
apiVersion: kubeproxy.config.k8s.io/v1alpha1
conntrack:
  maxPerCore: 0
iptables:
  minSyncPeriod: 1s
kind: KubeProxyConfiguration
mode: iptables

$ kubectl get configmap kubeadm-config -n kube-system -o yaml
apiVersion: v1
data:
  ClusterConfiguration: |
    apiServer:
      certSANs:
      - localhost
      - 127.0.0.1
      extraArgs:
      - name: runtime-config
        value: ""
      - name: audit-policy-file
        value: /etc/kubernetes/policies/audit-policy.yaml
      - name: audit-log-path
        value: /var/log/kubernetes/kube-apiserver-audit.log
      - name: audit-log-maxsize
        value: "50"
      - name: audit-log-maxbackup
        value: "2"
      extraVolumes:
      - hostPath: /etc/kubernetes/policies
        mountPath: /etc/kubernetes/policies
        name: audit-policies
        pathType: DirectoryOrCreate
        readOnly: true
      - hostPath: /var/log/kubernetes
        mountPath: /var/log/kubernetes
        name: audit-logs
        pathType: DirectoryOrCreate
    apiVersion: kubeadm.k8s.io/v1beta4
    caCertificateValidityPeriod: 87600h0m0s
    certificateValidityPeriod: 8760h0m0s
    certificatesDir: /etc/kubernetes/pki
    clusterName: kc-c17
    controlPlaneEndpoint: kc-c17-control-plane:6443
    controllerManager:
      extraArgs:
      - name: enable-hostpath-provisioner
        value: "true"
    dns: {}
    encryptionAlgorithm: RSA-2048
    etcd:
      local:
        dataDir: /var/lib/etcd
    imageRepository: registry.k8s.io
    kind: ClusterConfiguration
    kubernetesVersion: v1.37.0
    networking:
      dnsDomain: cluster.local
      podSubnet: 10.244.0.0/16
      serviceSubnet: 10.96.0.0/16
    proxy: {}
    scheduler: {}
kind: ConfigMap
metadata:
  creationTimestamp: "2026-12-14T13:15:06Z"
  name: kubeadm-config
  namespace: kube-system
  resourceVersion: "219"
  uid: 30b436a0-2a1d-443a-b07a-8f5c9e79a77a

$ docker exec kc-c17-control-plane ls /etc/kubernetes /etc/kubernetes/manifests /etc/kubernetes/pki /etc/kubernetes/pki/etcd
/etc/kubernetes:
admin.conf
controller-manager.conf
kubelet.conf
manifests
pki
policies
scheduler.conf
super-admin.conf

/etc/kubernetes/manifests:
etcd.yaml
kube-apiserver.yaml
kube-controller-manager.yaml
kube-scheduler.yaml

/etc/kubernetes/pki:
apiserver-etcd-client.crt
apiserver-etcd-client.key
apiserver-kubelet-client.crt
apiserver-kubelet-client.key
apiserver.crt
apiserver.key
ca.crt
ca.key
etcd
front-proxy-ca.crt
front-proxy-ca.key
front-proxy-client.crt
front-proxy-client.key
sa.key
sa.pub

/etc/kubernetes/pki/etcd:
ca.crt
ca.key
healthcheck-client.crt
healthcheck-client.key
peer.crt
peer.key
server.crt
server.key

$ docker exec kc-c17-control-plane grep audit /etc/kubernetes/manifests/kube-apiserver.yaml
    - --audit-policy-file=/etc/kubernetes/policies/audit-policy.yaml
    - --audit-log-path=/var/log/kubernetes/kube-apiserver-audit.log
    - --audit-log-maxsize=50
    - --audit-log-maxbackup=2
      name: audit-logs
      name: audit-policies
    name: audit-logs
    name: audit-policies

# Step 7: the join line. Its token is a secret while it lives: the record shows the shape only, and the token is deleted at once.
$ docker exec kc-c17-control-plane kubeadm token create --print-join-command   (output shown with the token and hash replaced)
kubeadm join kc-c17-control-plane:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash> 
$ docker exec kc-c17-control-plane kubeadm token delete <token id>
bootstrap token "jskjx7" deleted

# Step 8: findings.md (the reference answers)
$ cp -R challenges/challenge-17-control-plane/part-1-what-kubeadm-built/reference/. challenges/challenge-17-control-plane/part-1-what-kubeadm-built/ && rm -rf challenges/challenge-17-control-plane/part-1-what-kubeadm-built/reference   (the reference fix, laid over its parent)

$ cat challenges/challenge-17-control-plane/part-1-what-kubeadm-built/findings.md
# Challenge 17 part 1: what kubeadm built

1. The apiVersion of /kind/kubeadm.conf: kubeadm.k8s.io/v1beta4, the format kind v0.33.0 writes for Kubernetes 1.36 and later.
2. The phase kind skips, and why: preflight, listed in skipPhases of the InitConfiguration. kind loads the images into the node itself, and kubeadm's machine checks could conflict with a node that is a container.
3. The five kinds of document in the file: ClusterConfiguration, InitConfiguration, JoinConfiguration, KubeletConfiguration and KubeProxyConfiguration.
4. The phase that wrote admin.conf, and the phase that wrote the pki folder: the kubeconfig phase wrote admin.conf (and the other .conf files, each with its own client certificate); the certs phase wrote pki, the CAs first and then a certificate for each part.
5. Where kubeadm saved its settings, and why a hand edit on the node is lost: in the ConfigMap kubeadm-config in kube-system (the upload-config phase). Later commands such as kubeadm upgrade write the static Pod files again from that ConfigMap, so an edit made only in a file on the node is overwritten. A lasting change goes into kubeadm's config, on kind through kubeadmConfigPatches.
6. The audit flags in kube-apiserver.yaml: audit-log-maxbackup, audit-log-maxsize, audit-log-path and audit-policy-file, which kind-audit.yaml patched in.
7. What a joining node needs (never the token itself): the API server address on port 6443, a bootstrap token that is valid for 24 hours, and the sha256 hash of the cluster CA so the node can check it reached the real cluster. The line is a secret while the token lives, so I wrote down its shape only.

# Steps 9 to 11: run.mjs --record, the facts, the test
$ node challenges/challenge-17-control-plane/part-1-what-kubeadm-built/run.mjs --record
context guard: ok (kind-kc-c17)
kubeadm config:     kubeadm.k8s.io/v1beta4, skipPhases: preflight
documents:          ClusterConfiguration, InitConfiguration, JoinConfiguration, KubeletConfiguration, KubeProxyConfiguration
kubeadm-config:     apiServer.extraArgs has audit-policy-file: yes
kubeconfig files:   5   static Pod files: 4   pki files: 14   pki/etcd files: 8
audit flags:        audit-log-maxbackup, audit-log-maxsize, audit-log-path, audit-policy-file
join command:       has --token and a sha256 CA hash (token not recorded)
join token:         the token this script made was deleted again
facts written: c17.p1 (node toolkit/facts.js c17.p1)
results.md written

$ node toolkit/facts.js c17.p1
c17.p1.audit_flags              = "audit-log-maxbackup,audit-log-maxsize,audit-log-path,audit-policy-file"
c17.p1.etcd_pki_files           = 8
c17.p1.init_skip_phases         = "preflight"
c17.p1.join_command_shape_ok    = true
c17.p1.kubeadm_api_version      = "kubeadm.k8s.io/v1beta4"
c17.p1.kubeadm_conf_kinds       = "ClusterConfiguration,InitConfiguration,JoinConfiguration,KubeletConfiguration,KubeProxyConfiguration"
c17.p1.kubeadm_config_has_audit = true
c17.p1.kubeconfig_files         = 5
c17.p1.pki_files                = 14
c17.p1.static_pod_files         = 4

$ node --test challenges/challenge-17-control-plane/part-1-what-kubeadm-built/test.mjs
✔ files: every line of findings.md is filled in (1.319656ms)
✔ files: findings.md holds no join token (0.248322ms)
✔ logic: kubeadm.conf summary reads version, kinds and skipPhases (3.030049ms)
✔ logic: listings, audit flags and the join shape (0.703719ms)
✔ facts: kind wrote kubeadm v1beta4 and skips preflight (0.357065ms)
✔ facts: kubeadm.conf holds ClusterConfiguration and InitConfiguration (0.266215ms)
✔ facts: kubeadm-config holds the audit flag (0.232212ms)
✔ facts: the files the phases left (0.278569ms)
✔ facts: the API server has the audit flags (0.335825ms)
✔ facts: the join command had the documented shape (0.407127ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 102.654539

$ git add challenges/challenge-17-control-plane/part-1-what-kubeadm-built/findings.md challenges/challenge-17-control-plane/part-1-what-kubeadm-built/results.md facts.json && git commit -m "Challenge 17 part 1: what kubeadm built"
[main 521bf03] Challenge 17 part 1: what kubeadm built
 3 files changed, 40 insertions(+), 8 deletions(-)
 create mode 100644 facts.json
```
