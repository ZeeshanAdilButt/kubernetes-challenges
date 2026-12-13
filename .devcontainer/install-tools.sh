#!/usr/bin/env bash
# Installs the pinned kind, kubectl and Helm into /usr/local/bin for the Codespace.
# Each download is checked against the sha256 file published next to it; a mismatch stops
# the script. Node 24 comes from the base image and Docker from the docker-in-docker feature.
set -euo pipefail

KIND_VERSION="${KIND_VERSION:-v0.33.0}"
KUBECTL_VERSION="${KUBECTL_VERSION:-v1.37.2}"
HELM_VERSION="${HELM_VERSION:-v4.3.2}"

case "$(uname -m)" in
  x86_64) ARCH=amd64 ;;
  aarch64 | arm64) ARCH=arm64 ;;
  *) echo "install-tools: unsupported machine $(uname -m)" >&2; exit 1 ;;
esac

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"

check() { # check <file> <expected sha256>
  local got
  got="$(sha256sum "$1" | cut -d' ' -f1)"
  if [ "$got" != "$2" ]; then
    echo "install-tools: checksum mismatch for $1 (expected $2, got $got)" >&2
    exit 1
  fi
}

echo "install-tools: kind ${KIND_VERSION}"
curl -fsSLo kind "https://github.com/kubernetes-sigs/kind/releases/download/${KIND_VERSION}/kind-linux-${ARCH}"
curl -fsSLo kind.sha256 "https://github.com/kubernetes-sigs/kind/releases/download/${KIND_VERSION}/kind-linux-${ARCH}.sha256sum"
check kind "$(cut -d' ' -f1 kind.sha256)"
sudo install -m 0755 kind /usr/local/bin/kind

echo "install-tools: kubectl ${KUBECTL_VERSION}"
curl -fsSLo kubectl "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/${ARCH}/kubectl"
curl -fsSLo kubectl.sha256 "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/${ARCH}/kubectl.sha256"
check kubectl "$(cut -d' ' -f1 kubectl.sha256)"
sudo install -m 0755 kubectl /usr/local/bin/kubectl

echo "install-tools: helm ${HELM_VERSION}"
curl -fsSLo helm.tgz "https://get.helm.sh/helm-${HELM_VERSION}-linux-${ARCH}.tar.gz"
curl -fsSLo helm.sha256 "https://get.helm.sh/helm-${HELM_VERSION}-linux-${ARCH}.tar.gz.sha256sum"
check helm.tgz "$(cut -d' ' -f1 helm.sha256)"
tar -xzf helm.tgz
sudo install -m 0755 "linux-${ARCH}/helm" /usr/local/bin/helm

kind version
kubectl version --client
helm version --short
echo "install-tools: done. Next: node toolkit/check-setup.mjs"
