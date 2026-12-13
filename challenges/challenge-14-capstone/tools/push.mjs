// tools/push.mjs: pushes one local image to the registry kc-registry and prints its digest reference.
//
//   node challenges/challenge-14-capstone/tools/push.mjs daftar-api:1.0.0
//
// It tags <image:tag> as localhost:5001/<image:tag>, pushes it, and prints exactly one line:
// localhost:5001/<name>@sha256:<64 hex>, the reference to put in values/kc-c14.yaml.

import { docker, dockerRun, guard } from "../../../toolkit/kube.js";

guard(14, { quiet: true });

const ref = process.argv[2];
if (!ref || !/^[a-z0-9][a-z0-9._/-]*:[A-Za-z0-9._-]+$/.test(ref) || ref.startsWith("localhost:5001/")) {
  console.error("usage: node challenges/challenge-14-capstone/tools/push.mjs <image:tag>   for example daftar-api:1.0.0");
  process.exit(1);
}
const name = ref.slice(0, ref.lastIndexOf(":"));
const target = `localhost:5001/${ref}`;

docker(["tag", ref, target]);
const push = dockerRun(["push", target]);
if (push.code !== 0) {
  console.error("registry not running: node challenges/challenge-14-capstone/tools/registry.mjs");
  process.exit(1);
}
const digests = JSON.parse(docker(["image", "inspect", "--format", "{{json .RepoDigests}}", target]) || "[]");
const line = digests.find((d) => d.startsWith(`localhost:5001/${name}@sha256:`));
if (!line || !/@sha256:[0-9a-f]{64}$/.test(line)) {
  console.error(`pushed ${target}, but docker image inspect shows no localhost:5001 digest for it`);
  process.exit(1);
}
console.log(line);
