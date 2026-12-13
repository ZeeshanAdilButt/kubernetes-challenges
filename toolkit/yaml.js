// toolkit/yaml.js: a small YAML reader for the challenge tests and toolkit scripts.
// Node 24 ESM, no dependencies.
//
// It reads the YAML that Kubernetes manifests, kind configs and Helm values use:
// block mappings and sequences, plain, single and double quoted scalars, flow [ ] and { },
// literal | and folded > block scalars (with - and + chomping), comments, several documents
// separated by ---. Scalars follow the YAML 1.2 core schema (true/false, null and ~, numbers);
// "yes" and "no" stay strings. Anchors, aliases and merge keys are refused with an error.
//
//   import { parse, parseAll, readYaml, readYamlAll } from "../../../toolkit/yaml.js";
//   const deploy = readYaml(new URL("./deployment.yaml", import.meta.url));
//   const docs = parseAll(text);   // one entry per document, empty documents skipped

import fs from "node:fs";

export class YamlError extends Error {
  constructor(message, line) {
    super(line ? `yaml line ${line}: ${message}` : `yaml: ${message}`);
    this.name = "YamlError";
    this.line = line;
  }
}

/** Index of the comment start (" #" outside quotes) in s, or -1. */
function commentAt(s) {
  let q = null;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) {
      if (q === '"' && c === "\\") { i += 1; continue; }
      if (c === q) {
        if (q === "'" && s[i + 1] === "'") { i += 1; continue; }
        q = null;
      }
      continue;
    }
    if ((c === '"' || c === "'") && (i === 0 || /[\s[{,:]/.test(s[i - 1]))) { q = c; continue; }
    if (c === "#" && (i === 0 || /\s/.test(s[i - 1]))) return i;
  }
  return -1;
}

function stripComment(s) {
  const i = commentAt(s);
  return (i === -1 ? s : s.slice(0, i)).trimEnd();
}

function isSeqItem(text) {
  return text === "-" || text.startsWith("- ");
}

/** Position of the ':' that ends a mapping key on this line, or -1. */
function keyColon(text) {
  if (text.startsWith("[") || text.startsWith("{") || text.startsWith("|") || text.startsWith(">")) return -1;
  let i = 0;
  if (text[0] === '"' || text[0] === "'") {
    const q = text[0];
    i = 1;
    while (i < text.length) {
      if (q === '"' && text[i] === "\\") { i += 2; continue; }
      if (text[i] === q) {
        if (q === "'" && text[i + 1] === "'") { i += 2; continue; }
        break;
      }
      i += 1;
    }
    i += 1;
    while (text[i] === " ") i += 1;
    return text[i] === ":" && (i + 1 === text.length || /\s/.test(text[i + 1])) ? i : -1;
  }
  for (; i < text.length; i += 1) {
    if (text[i] === "#" && i > 0 && /\s/.test(text[i - 1])) return -1;
    if (text[i] === ":" && (i + 1 === text.length || /\s/.test(text[i + 1]))) return i;
  }
  return -1;
}

function unquoteDouble(s, line) {
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (c !== "\\") { out += c; continue; }
    const n = s[++i];
    const map = { n: "\n", t: "\t", r: "\r", "0": "\0", '"': '"', "\\": "\\", "/": "/", " ": " ", b: "\b", f: "\f", e: "\x1b", a: "\x07", v: "\v", N: "\u0085", _: " " };
    if (n in map) out += map[n];
    else if (n === "x") { out += String.fromCharCode(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else if (n === "u") { out += String.fromCharCode(parseInt(s.slice(i + 1, i + 5), 16)); i += 4; }
    else if (n === "U") { out += String.fromCodePoint(parseInt(s.slice(i + 1, i + 9), 16)); i += 8; }
    else throw new YamlError(`unknown escape \\${n} in a double-quoted string`, line);
  }
  return out;
}

/** Folds the line breaks of a multi-line quoted scalar the YAML way. */
function foldQuotedLines(raw) {
  const parts = raw.split("\n");
  if (parts.length === 1) return raw;
  let out = parts[0].trimEnd();
  let blanks = 0;
  for (let i = 1; i < parts.length; i += 1) {
    const p = parts[i].trim();
    if (p === "") { blanks += 1; continue; }
    out += blanks ? "\n".repeat(blanks) : " ";
    out += i === parts.length - 1 ? p : p;
    blanks = 0;
  }
  if (blanks) out += "\n".repeat(blanks);
  return out;
}

/** Resolves a plain scalar by the YAML 1.2 core schema. */
export function resolvePlain(s) {
  if (s === "" || s === "~" || /^(null|Null|NULL)$/.test(s)) return null;
  if (/^(true|True|TRUE)$/.test(s)) return true;
  if (/^(false|False|FALSE)$/.test(s)) return false;
  if (/^[-+]?[0-9]+$/.test(s)) return Number(s);
  if (/^0o[0-7]+$/.test(s)) return parseInt(s.slice(2), 8);
  if (/^0x[0-9a-fA-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^[-+]?(\.[0-9]+|[0-9]+(\.[0-9]*)?)([eE][-+]?[0-9]+)?$/.test(s)) return Number(s);
  if (/^[-+]?\.(inf|Inf|INF)$/.test(s)) return s.startsWith("-") ? -Infinity : Infinity;
  if (/^\.(nan|NaN|NAN)$/.test(s)) return NaN;
  return s;
}

function refuseSpecial(s, line) {
  if (s.startsWith("&")) throw new YamlError("anchors (&name) are not supported by toolkit/yaml.js", line);
  if (s.startsWith("*")) throw new YamlError("aliases (*name) are not supported by toolkit/yaml.js", line);
}

function stripTag(s) {
  const m = s.match(/^!\S*(\s+|$)/);
  return m ? s.slice(m[0].length) : s;
}

// ---------------------------------------------------------------------------
// Flow collections: [a, b] and {a: 1, b: [x]}

class Flow {
  constructor(text, line) {
    this.s = text;
    this.i = 0;
    this.line = line;
  }

  ws() {
    while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i += 1;
  }

  value(inMap) {
    this.ws();
    const c = this.s[this.i];
    if (c === "[") return this.seq();
    if (c === "{") return this.map();
    if (c === '"' || c === "'") return this.quoted();
    refuseSpecial(this.s.slice(this.i), this.line);
    const start = this.i;
    while (this.i < this.s.length) {
      const ch = this.s[this.i];
      if (ch === "," || ch === "]" || ch === "}") break;
      if (inMap && ch === ":" && (this.i + 1 >= this.s.length || /[\s,\]}]/.test(this.s[this.i + 1]))) break;
      this.i += 1;
    }
    return resolvePlain(stripTag(this.s.slice(start, this.i).trim()));
  }

  quoted() {
    const q = this.s[this.i];
    let j = this.i + 1;
    let raw = "";
    for (;;) {
      if (j >= this.s.length) throw new YamlError("a quoted string is not closed", this.line);
      const ch = this.s[j];
      if (q === '"' && ch === "\\") { raw += ch + this.s[j + 1]; j += 2; continue; }
      if (ch === q) {
        if (q === "'" && this.s[j + 1] === "'") { raw += "'"; j += 2; continue; }
        break;
      }
      raw += ch;
      j += 1;
    }
    this.i = j + 1;
    const folded = foldQuotedLines(raw);
    return q === '"' ? unquoteDouble(folded, this.line) : folded;
  }

  seq() {
    this.i += 1;
    const out = [];
    for (;;) {
      this.ws();
      if (this.s[this.i] === "]") { this.i += 1; return out; }
      if (this.i >= this.s.length) throw new YamlError("a [ list is not closed", this.line);
      out.push(this.value(false));
      this.ws();
      if (this.s[this.i] === ",") { this.i += 1; continue; }
      if (this.s[this.i] === "]") { this.i += 1; return out; }
      throw new YamlError(`unexpected ${JSON.stringify(this.s[this.i] ?? "end")} in a [ list`, this.line);
    }
  }

  map() {
    this.i += 1;
    const out = {};
    for (;;) {
      this.ws();
      if (this.s[this.i] === "}") { this.i += 1; return out; }
      if (this.i >= this.s.length) throw new YamlError("a { mapping is not closed", this.line);
      const key = this.value(true);
      this.ws();
      let val = null;
      if (this.s[this.i] === ":") {
        this.i += 1;
        this.ws();
        val = this.s[this.i] === "," || this.s[this.i] === "}" ? null : this.value(true);
      }
      out[String(key)] = val;
      this.ws();
      if (this.s[this.i] === ",") { this.i += 1; continue; }
      if (this.s[this.i] === "}") { this.i += 1; return out; }
      throw new YamlError(`unexpected ${JSON.stringify(this.s[this.i] ?? "end")} in a { mapping`, this.line);
    }
  }
}

function flowBalance(s) {
  let depth = 0;
  let q = null;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) {
      if (q === '"' && c === "\\") { i += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") q = c;
    else if (c === "[" || c === "{") depth += 1;
    else if (c === "]" || c === "}") depth -= 1;
    else if (c === "#" && i > 0 && /\s/.test(s[i - 1])) break;
  }
  return depth;
}

// ---------------------------------------------------------------------------
// Block structure

class Parser {
  constructor(lines, firstLine) {
    this.lines = lines;
    this.first = firstLine;
    this.i = 0;
  }

  lineNo(i = this.i) {
    return this.first + i + 1;
  }

  peek() {
    while (this.i < this.lines.length) {
      const l = this.lines[this.i];
      const t = l.trim();
      if (t === "" || t.startsWith("#")) { this.i += 1; continue; }
      const indent = l.match(/^ */)[0].length;
      if (l[indent] === "\t") throw new YamlError("a tab is used for indentation; use spaces", this.lineNo());
      return { indent, text: l.slice(indent).trimEnd() };
    }
    return null;
  }

  node(minIndent) {
    const n = this.peek();
    if (!n || n.indent < minIndent) return null;
    if (isSeqItem(n.text)) return this.seq(n.indent);
    if (keyColon(n.text) !== -1) return this.map(n.indent);
    this.i += 1;
    return this.inline(n.text, n.indent - 1);
  }

  seq(indent) {
    const out = [];
    for (;;) {
      const n = this.peek();
      if (!n || n.indent !== indent || !isSeqItem(n.text)) return out;
      const rest = n.text === "-" ? "" : n.text.slice(1);
      const restTrim = rest.replace(/^ +/, "");
      if (restTrim === "" || restTrim.startsWith("#")) {
        this.i += 1;
        out.push(this.node(indent + 1));
        continue;
      }
      const childIndent = indent + 1 + (rest.length - restTrim.length);
      if (isSeqItem(restTrim) || keyColon(restTrim) !== -1) {
        this.lines[this.i] = " ".repeat(childIndent) + restTrim;
        out.push(this.node(childIndent));
      } else {
        this.i += 1;
        out.push(this.inline(restTrim, indent));
      }
    }
  }

  map(indent) {
    const out = {};
    for (;;) {
      const n = this.peek();
      if (!n || n.indent !== indent || isSeqItem(n.text)) return out;
      const c = keyColon(n.text);
      if (c === -1) throw new YamlError(`expected "key: value" here, found ${JSON.stringify(n.text)}`, this.lineNo());
      const rawKey = n.text.slice(0, c).trim();
      refuseSpecial(rawKey, this.lineNo());
      let key;
      if (rawKey.startsWith('"')) key = unquoteDouble(rawKey.slice(1, -1), this.lineNo());
      else if (rawKey.startsWith("'")) key = rawKey.slice(1, -1).replace(/''/g, "'");
      else key = rawKey;
      if (key === "<<") throw new YamlError("merge keys (<<) are not supported by toolkit/yaml.js", this.lineNo());
      const rest = n.text.slice(c + 1).trim();
      this.i += 1;
      if (Object.prototype.hasOwnProperty.call(out, key)) throw new YamlError(`the key ${key} appears twice in one mapping`, this.lineNo(this.i - 1));
      if (stripComment(rest) === "") {
        const nx = this.peek();
        if (nx && nx.indent === indent && isSeqItem(nx.text)) out[key] = this.seq(indent);
        else if (nx && nx.indent > indent) out[key] = this.node(nx.indent);
        else out[key] = null;
      } else {
        out[key] = this.inline(rest, indent);
      }
    }
  }

  /** A value written after "key:" or "- ". parentIndent is the indentation of that key or dash. */
  inline(text, parentIndent) {
    const line = this.lineNo(this.i - 1);
    let s = stripTag(text.trim());
    refuseSpecial(s, line);
    if (s.startsWith("|") || s.startsWith(">")) return this.block(s, parentIndent, line);
    if (s.startsWith("[") || s.startsWith("{")) {
      while (flowBalance(s) > 0 && this.i < this.lines.length) {
        s += `\n${this.lines[this.i]}`;
        this.i += 1;
      }
      const f = new Flow(s, line);
      const v = f.value(false);
      const tail = stripComment(f.s.slice(f.i)).trim();
      if (tail) throw new YamlError(`unexpected text after a flow value: ${JSON.stringify(tail)}`, line);
      return v;
    }
    if (s.startsWith('"') || s.startsWith("'")) {
      const q = s[0];
      const closed = (str) => {
        for (let j = 1; j < str.length; j += 1) {
          if (q === '"' && str[j] === "\\") { j += 1; continue; }
          if (str[j] === q) {
            if (q === "'" && str[j + 1] === "'") { j += 1; continue; }
            return j;
          }
        }
        return -1;
      };
      while (closed(s) === -1 && this.i < this.lines.length) {
        s += `\n${this.lines[this.i]}`;
        this.i += 1;
      }
      const f = new Flow(s, line);
      const v = f.quoted();
      const tail = stripComment(s.slice(f.i)).trim();
      if (tail) throw new YamlError(`unexpected text after a quoted string: ${JSON.stringify(tail)}`, line);
      return v;
    }
    let plain = stripComment(s).trim();
    for (;;) {
      const n = this.peek();
      if (!n || n.indent <= parentIndent) break;
      if (keyColon(n.text) !== -1 || isSeqItem(n.text)) throw new YamlError(`unexpected ${JSON.stringify(n.text)}: a value cannot have both text and children`, this.lineNo());
      plain += ` ${stripComment(n.text).trim()}`;
      this.i += 1;
    }
    return resolvePlain(plain);
  }

  block(header, parentIndent, line) {
    const m = header.match(/^([|>])([-+]?)([1-9]?)([-+]?)\s*(#.*)?$/);
    if (!m) throw new YamlError(`cannot read the block scalar header ${JSON.stringify(header)}`, line);
    const folded = m[1] === ">";
    const chomp = m[2] || m[4] || "";
    const explicit = m[3] ? Number(m[3]) : 0;
    let contentIndent = explicit ? parentIndent + explicit : 0;
    if (explicit && parentIndent < 0) contentIndent = explicit;
    const raw = [];
    let j = this.i;
    for (; j < this.lines.length; j += 1) {
      const l = this.lines[j];
      if (l.trim() === "") { raw.push(""); continue; }
      const ind = l.match(/^ */)[0].length;
      if (!contentIndent) {
        if (ind <= parentIndent) break;
        contentIndent = ind;
      }
      if (ind < contentIndent) break;
      raw.push(l.slice(contentIndent));
    }
    this.i = j;
    let trailing = 0;
    while (raw.length && raw[raw.length - 1] === "") { raw.pop(); trailing += 1; }
    let body;
    if (!folded) {
      body = raw.join("\n");
    } else {
      // Folding: a line break between two text lines becomes a space, a blank line becomes
      // one line break, and lines indented more than the block keep their line breaks.
      body = "";
      let prev = null;
      for (const cur of raw) {
        if (cur === "") {
          body += "\n";
          prev = "empty";
        } else if (cur.startsWith(" ") || cur.startsWith("\t")) {
          if (prev === "text" || prev === "more") body += "\n";
          body += cur;
          prev = "more";
        } else {
          if (prev === "text") body += " ";
          else if (prev === "more") body += "\n";
          body += cur;
          prev = "text";
        }
      }
    }
    if (raw.length === 0) return chomp === "+" ? "\n".repeat(trailing) : "";
    if (chomp === "-") return body;
    if (chomp === "+") return `${body}\n${"\n".repeat(trailing)}`;
    return `${body}\n`;
  }
}

/** Every document in the text, empty documents skipped. */
export function parseAll(text) {
  const lines = String(text).replace(/^﻿/, "").split(/\r?\n/);
  const docs = [];
  let start = 0;
  let current = [];
  const flush = () => {
    if (current.some((l) => l.trim() !== "" && !l.trim().startsWith("#"))) {
      const p = new Parser(current, start);
      const v = p.node(0);
      const left = p.peek();
      if (left) throw new YamlError(`unexpected ${JSON.stringify(left.text)} (check the indentation)`, p.lineNo());
      docs.push(v);
    }
    current = [];
  };
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    if (/^---(\s|$)/.test(l)) {
      flush();
      start = i + 1;
      const rest = l.slice(3).trim();
      if (rest && !rest.startsWith("#")) { current.push(rest); start = i; }
      continue;
    }
    if (/^\.\.\.\s*$/.test(l)) { flush(); start = i + 1; continue; }
    if (current.length === 0 && /^%/.test(l)) { start = i + 1; continue; }
    current.push(l);
  }
  flush();
  return docs;
}

/** The first document, or null for an empty text. */
export function parse(text) {
  const docs = parseAll(text);
  return docs.length ? docs[0] : null;
}

/** Reads and parses a file (a path or a file: URL); the first document. */
export function readYaml(file) {
  return parse(fs.readFileSync(file, "utf8"));
}

/** Reads and parses every document of a file. */
export function readYamlAll(file) {
  return parseAll(fs.readFileSync(file, "utf8"));
}
