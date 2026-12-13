// fill-request.mjs: puts the base64 of amina.csr into spec.request of amina-csr.yaml.
//
//   node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/fill-request.mjs
//
// The base64 has no line breaks, the same as `base64 < amina.csr | tr -d "\n"`. Every other
// line of amina-csr.yaml stays as it is. A CSR holds a public key and a name, not a secret,
// so amina-csr.yaml may be committed; amina.csr and amina.key stay out of Git (.gitignore).
// Reads and writes two files in this folder; talks to no cluster.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const csrFile = path.join(here, "amina.csr");
const yamlFile = path.join(here, "amina-csr.yaml");

function stop(message) {
  console.error(message);
  process.exit(1);
}

/** amina-csr.yaml text with spec.request set to b64. */
export function fillRequest(yamlText, b64) {
  if (!/^\s+request:.*$/m.test(yamlText)) throw new Error("amina-csr.yaml has no request: line under spec");
  return yamlText.replace(/^(\s+request:)[^\n]*$/m, `$1 ${b64}`);
}

function isMain() {
  try {
    return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  if (!fs.existsSync(csrFile)) stop("make amina.csr first with openssl req (see the chapter)");
  const pem = fs.readFileSync(csrFile, "utf8");
  if (/PRIVATE KEY/.test(pem)) stop("amina.csr holds a private key, not a request: make it again with openssl req -new -key amina.key -out amina.csr");
  if (!/-----BEGIN (NEW )?CERTIFICATE REQUEST-----/.test(pem)) stop("amina.csr is not a certificate request: make it again with openssl req");
  if (!fs.existsSync(yamlFile)) stop("amina-csr.yaml is missing: restore it with git checkout");
  const b64 = Buffer.from(pem, "utf8").toString("base64");
  fs.writeFileSync(yamlFile, fillRequest(fs.readFileSync(yamlFile, "utf8"), b64));
  console.log(`fill-request: wrote the request (${b64.length} base64 characters) into amina-csr.yaml`);
}
