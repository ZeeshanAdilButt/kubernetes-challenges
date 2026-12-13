// Lab 23.3: the checks.
//
//   node --test challenges/lab-23-3-ten-broken-workloads/test.mjs
//
// It reads the case files, notes.md and facts.json only. Each case file must differ from the
// starter in its one fault and nothing else (compared field by field with the starter's objects,
// which are kept below), and must still set requests and limits. No time is asserted.
//
// KC_STATIC_ONLY=1 skips the fact checks. KC_LAB_DIR=<folder> reads the files from another
// folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { CASES, LAB, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs a run of run.mjs --record on kc-c23 (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;

// The starter's objects, per file (generated from cases/ when the lab was built).
const STARTER = {
  "01-label-printer.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-01",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "label-printer",
        "namespace": "case-01",
        "labels": {
          "app": "label-printer",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 1,
        "selector": {
          "matchLabels": {
            "app": "label-printer"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "label-printer",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "nodeSelector": {
              "disktype": "ssd"
            },
            "containers": [
              {
                "name": "label-printer",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    }
  ],
  "02-payments.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-02",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "payments",
        "namespace": "case-02",
        "labels": {
          "app": "payments",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 2,
        "selector": {
          "matchLabels": {
            "app": "payments"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "payments",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "nodeSelector": {
              "pool": "payments"
            },
            "tolerations": [
              {
                "key": "dedicated",
                "operator": "Equal",
                "value": "payment",
                "effect": "NoSchedule"
              }
            ],
            "containers": [
              {
                "name": "payments",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    }
  ],
  "03-invoice.yaml": [
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "invoice",
        "namespace": "case-03",
        "labels": {
          "app": "invoice",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 1,
        "selector": {
          "matchLabels": {
            "app": "invoice",
            "version": "v2"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "invoice",
              "kc.lab": "23-3",
              "version": "v2"
            }
          },
          "spec": {
            "containers": [
              {
                "name": "invoice",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "env": [
                  {
                    "name": "VERSION",
                    "value": "1.1.0"
                  }
                ],
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    }
  ],
  "04-daftar-api.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-04",
        "labels": {
          "kc.lab": "23-3",
          "pod-security.kubernetes.io/enforce": "restricted"
        }
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "daftar-api",
        "namespace": "case-04",
        "labels": {
          "app": "daftar-api",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 2,
        "selector": {
          "matchLabels": {
            "app": "daftar-api"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "daftar-api",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "securityContext": {
              "runAsNonRoot": true,
              "runAsUser": 10001,
              "runAsGroup": 10001
            },
            "containers": [
              {
                "name": "daftar-api",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "securityContext": {
                  "allowPrivilegeEscalation": false,
                  "capabilities": {
                    "drop": [
                      "ALL"
                    ]
                  }
                },
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    }
  ],
  "05-stock-report.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-05",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "v1",
      "kind": "ServiceAccount",
      "metadata": {
        "name": "stock-report",
        "namespace": "case-05",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "automountServiceAccountToken": false
    },
    {
      "apiVersion": "rbac.authorization.k8s.io/v1",
      "kind": "Role",
      "metadata": {
        "name": "pod-reader",
        "namespace": "case-05",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "rules": [
        {
          "apiGroups": [
            ""
          ],
          "resources": [
            "pods"
          ],
          "verbs": [
            "get",
            "list",
            "watch"
          ]
        }
      ]
    },
    {
      "apiVersion": "rbac.authorization.k8s.io/v1",
      "kind": "RoleBinding",
      "metadata": {
        "name": "stock-report",
        "namespace": "case-05",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "subjects": [
        {
          "kind": "ServiceAccount",
          "name": "stock-report",
          "namespace": "default"
        }
      ],
      "roleRef": {
        "apiGroup": "rbac.authorization.k8s.io",
        "kind": "Role",
        "name": "pod-reader"
      }
    }
  ],
  "06-daftar-api.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-06",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "daftar-api",
        "namespace": "case-06",
        "labels": {
          "app": "daftar-api",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 2,
        "selector": {
          "matchLabels": {
            "app": "daftar-api"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "daftar-api",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "containers": [
              {
                "name": "daftar-api",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "ports": [
                  {
                    "containerPort": 8080
                  }
                ],
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    },
    {
      "apiVersion": "v1",
      "kind": "Service",
      "metadata": {
        "name": "daftar-api",
        "namespace": "case-06",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "selector": {
          "app": "daftar-api",
          "tier": "backend"
        },
        "ports": [
          {
            "port": 8080,
            "targetPort": 8080
          }
        ]
      }
    }
  ],
  "07-stock-worker.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-07",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "stock-worker",
        "namespace": "case-07",
        "labels": {
          "app": "stock-worker",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 1,
        "selector": {
          "matchLabels": {
            "app": "stock-worker"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "stock-worker",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "containers": [
              {
                "name": "stock-worker",
                "image": "busybox:1.37.0",
                "imagePullPolicy": "IfNotPresent",
                "command": [
                  "sh",
                  "-c",
                  "while true; do nslookup kubernetes.default.svc.cluster.local; sleep 5; done"
                ],
                "resources": {
                  "requests": {
                    "cpu": "10m",
                    "memory": "16Mi"
                  },
                  "limits": {
                    "cpu": "100m",
                    "memory": "32Mi"
                  }
                }
              }
            ]
          }
        }
      }
    },
    {
      "apiVersion": "networking.k8s.io/v1",
      "kind": "NetworkPolicy",
      "metadata": {
        "name": "default-deny-egress",
        "namespace": "case-07",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "podSelector": {},
        "policyTypes": [
          "Egress"
        ]
      }
    },
    {
      "apiVersion": "networking.k8s.io/v1",
      "kind": "NetworkPolicy",
      "metadata": {
        "name": "allow-dns",
        "namespace": "case-07",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "podSelector": {
          "matchLabels": {
            "app": "stock-sync"
          }
        },
        "policyTypes": [
          "Egress"
        ],
        "egress": [
          {
            "to": [
              {
                "namespaceSelector": {
                  "matchLabels": {
                    "kubernetes.io/metadata.name": "kube-system"
                  }
                },
                "podSelector": {
                  "matchLabels": {
                    "k8s-app": "kube-dns"
                  }
                }
              }
            ],
            "ports": [
              {
                "protocol": "UDP",
                "port": 53
              },
              {
                "protocol": "TCP",
                "port": 53
              }
            ]
          }
        ]
      }
    }
  ],
  "08-daftar-api.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-08",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "v1",
      "kind": "ServiceAccount",
      "metadata": {
        "name": "api",
        "namespace": "case-08",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "automountServiceAccountToken": false
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "daftar-api",
        "namespace": "case-08",
        "labels": {
          "app": "daftar-api",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 1,
        "selector": {
          "matchLabels": {
            "app": "daftar-api"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "daftar-api",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "serviceAccountName": "daftar-api",
            "containers": [
              {
                "name": "daftar-api",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    }
  ],
  "09-catalog.yaml": [
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "catalog",
        "namespace": "case-09",
        "labels": {
          "app": "catalog",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 1,
        "selector": {
          "matchLabels": {
            "app": "catalog"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "catalog",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "containers": [
              {
                "name": "catalog",
                "image": "daftar-api",
                "imagePullPolicy": "IfNotPresent",
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    }
  ],
  "09-policy.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-09",
        "labels": {
          "kc.lab": "23-3",
          "kc.policy": "pinned"
        }
      }
    },
    {
      "apiVersion": "admissionregistration.k8s.io/v1",
      "kind": "ValidatingAdmissionPolicy",
      "metadata": {
        "name": "pinned-images",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "failurePolicy": "Fail",
        "matchConstraints": {
          "resourceRules": [
            {
              "apiGroups": [
                ""
              ],
              "apiVersions": [
                "v1"
              ],
              "operations": [
                "CREATE",
                "UPDATE"
              ],
              "resources": [
                "pods"
              ]
            }
          ]
        },
        "validations": [
          {
            "expression": "object.spec.containers.all(c, c.image.matches(':[^/:]+$') && !c.image.endsWith(':latest'))",
            "message": "every image needs a pinned tag that is not latest"
          }
        ]
      }
    },
    {
      "apiVersion": "admissionregistration.k8s.io/v1",
      "kind": "ValidatingAdmissionPolicyBinding",
      "metadata": {
        "name": "pinned-images",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "policyName": "pinned-images",
        "validationActions": [
          "Deny"
        ],
        "matchResources": {
          "namespaceSelector": {
            "matchLabels": {
              "kc.policy": "pinned"
            }
          }
        }
      }
    }
  ],
  "10-checkout.yaml": [
    {
      "apiVersion": "v1",
      "kind": "Namespace",
      "metadata": {
        "name": "case-10",
        "labels": {
          "kc.lab": "23-3"
        }
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "checkout",
        "namespace": "case-10",
        "labels": {
          "app": "checkout",
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "replicas": 2,
        "selector": {
          "matchLabels": {
            "app": "checkout"
          }
        },
        "template": {
          "metadata": {
            "labels": {
              "app": "checkout",
              "kc.lab": "23-3"
            }
          },
          "spec": {
            "containers": [
              {
                "name": "checkout",
                "image": "daftar-api:1.0.0",
                "imagePullPolicy": "IfNotPresent",
                "resources": {
                  "requests": {
                    "cpu": "50m",
                    "memory": "64Mi"
                  },
                  "limits": {
                    "cpu": "250m",
                    "memory": "128Mi"
                  }
                }
              }
            ]
          }
        }
      }
    },
    {
      "apiVersion": "policy/v1",
      "kind": "PodDisruptionBudget",
      "metadata": {
        "name": "checkout",
        "namespace": "case-10",
        "labels": {
          "kc.lab": "23-3"
        }
      },
      "spec": {
        "minAvailable": 2,
        "selector": {
          "matchLabels": {
            "app": "checkout"
          }
        }
      }
    }
  ]
};

function read(file) {
  return parseAll(fs.readFileSync(path.join(labDir(), "cases", file), "utf8")).filter(Boolean);
}

const key = (o) => `${o.kind}/${o.metadata?.name}`;
const find = (docs, kind, name) => docs.find((o) => o.kind === kind && o.metadata?.name === name);

/** A deep copy with the given paths (arrays of keys) removed. */
function without(obj, paths) {
  const c = JSON.parse(JSON.stringify(obj));
  for (const p of paths) {
    let o = c;
    for (const k of p.slice(0, -1)) o = o?.[k];
    if (o && typeof o === "object") delete o[p[p.length - 1]];
  }
  return c;
}

/** Fails unless the file holds the starter's objects, equal apart from the fault paths. */
function sameApartFrom(file, masks) {
  const docs = read(file);
  const want = STARTER[file];
  assert.deepEqual(docs.map(key).sort(), want.map(key).sort(), `cases/${file}: keep the same objects as the starter (${want.map(key).join(", ")})`);
  for (const w of want) {
    const got = docs.find((d) => key(d) === key(w));
    const m = masks[key(w)] ?? [];
    assert.deepEqual(without(got, m), without(w, m), `cases/${file}: ${key(w)} changed more than its one fault; change only that line`);
    for (const c of got.spec?.template?.spec?.containers ?? []) {
      const r = c.resources ?? {};
      assert.ok(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory, `cases/${file}: container ${c.name} must keep its requests and limits`);
    }
  }
  return docs;
}

const POD = ["spec", "template", "spec"];

test("01 label-printer", () => {
  const docs = sameApartFrom("01-label-printer.yaml", { "Deployment/label-printer": [[...POD, "nodeSelector"]] });
  const sel = find(docs, "Deployment", "label-printer").spec.template.spec.nodeSelector ?? {};
  assert.deepEqual(sel, { disk: "ssd" }, "01: the Pod's node selector asks for a label key no node has");
});

test("02 payments", () => {
  const docs = sameApartFrom("02-payments.yaml", { "Deployment/payments": [[...POD, "tolerations"]] });
  const pod = find(docs, "Deployment", "payments").spec.template.spec;
  const t = (pod.tolerations ?? [])[0] ?? {};
  assert.deepEqual(pod.tolerations?.length, 1, "02: keep one toleration");
  assert.deepEqual([t.key, t.operator ?? "Equal", t.value, t.effect], ["dedicated", "Equal", "payments", "NoSchedule"], "02: the toleration does not match the payments node's taint");
});

test("03 invoice", () => {
  const docs = sameApartFrom("03-invoice.yaml", { "Deployment/invoice": [["spec", "selector"]] });
  const d = find(docs, "Deployment", "invoice");
  assert.deepEqual(d.spec.selector, { matchLabels: { app: "invoice" } }, "03: the new release changes the Deployment's selector, which cannot change");
  assert.equal(d.spec.template.metadata.labels.version, "v2", "03: keep version: v2 on the template labels");
  const env = d.spec.template.spec.containers[0].env.find((e) => e.name === "VERSION");
  assert.equal(env?.value, "1.1.0", "03: the release is VERSION 1.1.0");
});

test("04 daftar-api in a restricted namespace", () => {
  const docs = sameApartFrom("04-daftar-api.yaml", { "Deployment/daftar-api": [[...POD, "securityContext", "seccompProfile"]] });
  const sc = find(docs, "Deployment", "daftar-api").spec.template.spec.securityContext ?? {};
  assert.equal(sc.seccompProfile?.type, "RuntimeDefault", "04: the template misses one check of the restricted level");
  assert.equal(find(docs, "Namespace", "case-04").metadata.labels["pod-security.kubernetes.io/enforce"], "restricted", "04: keep the namespace at enforce: restricted");
});

test("05 stock-report", () => {
  const docs = sameApartFrom("05-stock-report.yaml", { "RoleBinding/stock-report": [["subjects"]] });
  const s = find(docs, "RoleBinding", "stock-report").subjects ?? [];
  assert.equal(s.length, 1, "05: keep one subject");
  assert.deepEqual([s[0].kind, s[0].name, s[0].namespace], ["ServiceAccount", "stock-report", "case-05"], "05: the RoleBinding gives the Role to a ServiceAccount in another namespace");
  const role = find(docs, "Role", "pod-reader");
  assert.deepEqual(role.rules, [{ apiGroups: [""], resources: ["pods"], verbs: ["get", "list", "watch"] }], "05: the Role keeps get, list and watch on pods only");
});

test("06 daftar-api behind a Service", () => {
  const docs = sameApartFrom("06-daftar-api.yaml", { "Service/daftar-api": [["spec", "selector"]] });
  assert.deepEqual(find(docs, "Service", "daftar-api").spec.selector, { app: "daftar-api" }, "06: the Service selects a label no Pod carries");
});

test("07 stock-worker", () => {
  const docs = sameApartFrom("07-stock-worker.yaml", { "NetworkPolicy/allow-dns": [["spec", "podSelector"]] });
  const sel = find(docs, "NetworkPolicy", "allow-dns").spec.podSelector ?? {};
  const ok = JSON.stringify(sel) === "{}" || (sel.matchLabels?.app === "stock-worker" && Object.keys(sel).length === 1 && Object.keys(sel.matchLabels).length === 1);
  assert.ok(ok, "07: the DNS allow selects no Pod of the worker");
});

test("08 daftar-api and its ServiceAccount", () => {
  const docs = sameApartFrom("08-daftar-api.yaml", { "Deployment/daftar-api": [[...POD, "serviceAccountName"]] });
  assert.equal(find(docs, "Deployment", "daftar-api").spec.template.spec.serviceAccountName, "api", "08: the Pod names a ServiceAccount that does not exist in case-08");
});

test("09 catalog under an image policy", () => {
  const docs = sameApartFrom("09-catalog.yaml", { "Deployment/catalog": [[...POD, "containers"]] });
  const c = find(docs, "Deployment", "catalog").spec.template.spec.containers;
  assert.equal(c.length, 1, "09: keep one container");
  assert.deepEqual(without(c[0], [["image"]]), without(STARTER["09-catalog.yaml"][0].spec.template.spec.containers[0], [["image"]]), "09: change only the image line");
  assert.equal(c[0].image, "daftar-api:1.0.0", "09: the image has no pinned tag");
  sameApartFrom("09-policy.yaml", {});
});

test("10 checkout and its budget", () => {
  const docs = sameApartFrom("10-checkout.yaml", { "PodDisruptionBudget/checkout": [["spec", "minAvailable"], ["spec", "maxUnavailable"]] });
  const s = find(docs, "PodDisruptionBudget", "checkout").spec;
  const ok = (s.maxUnavailable === 1 && s.minAvailable === undefined) || (s.minAvailable === 1 && s.maxUnavailable === undefined);
  assert.ok(ok, "10: the budget allows no disruption with 2 replicas");
  assert.equal(find(docs, "Deployment", "checkout").spec.replicas, 2, "10: keep 2 replicas");
});

const EVIDENCE = {
  "01-label-printer": /didn't match|FailedScheduling/i,
  "02-payments": /untolerated taint/i,
  "03-invoice": /immutable/i,
  "04-daftar-api": /seccompProfile/i,
  "05-stock-report": /\bno\b|forbidden/i,
  "06-daftar-api": /endpoints|<none>/i,
  "07-stock-worker": /timed out|allow-dns/i,
  "08-daftar-api": /not found/i,
  "09-catalog": /pinned-images|denied/i,
  "10-checkout": /ALLOWED DISRUPTIONS|disruptionsAllowed|0/i,
};

test("notes.md: three lines per case, with the evidence that named the cause", () => {
  const text = fs.readFileSync(path.join(labDir(), "notes.md"), "utf8");
  const problems = [];
  for (const [, stem] of CASES) {
    const m = text.match(new RegExp(`^## ${stem}\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m"));
    if (!m) { problems.push(`no heading ## ${stem}`); continue; }
    for (const label of ["Symptom", "Evidence", "Fix"]) {
      const line = m[1].match(new RegExp(`^${label}:\\s*(.*)$`, "m"))?.[1]?.trim() ?? "";
      if (line.length < 15 || /TODO/.test(line)) problems.push(`${stem}: write the ${label} line (15 characters or more, no TODO)`);
      else if (label === "Evidence" && !EVIDENCE[stem].test(line)) problems.push(`${stem}: the Evidence line should quote what named the cause (an event, an error or a command's answer)`);
    }
  }
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("facts: all ten fixed, and the time recorded", live, () => {
  const f = readFacts();
  const wrong = [];
  if (f[`${P}.fixed_count`] !== 10) wrong.push(`${P}.fixed_count is ${f[`${P}.fixed_count`]}, the goal is 10: node challenges/lab-23-3-ten-broken-workloads/run.mjs --record`);
  for (const [n] of CASES) if (f[`${P}.c${n}_fixed`] !== true) wrong.push(`${P}.c${n}_fixed is ${f[`${P}.c${n}_fixed`]}`);
  if (typeof f[`${P}.minutes`] !== "number") wrong.push(`${P}.minutes is missing: start.mjs first, then run.mjs --record with all ten fixed`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
