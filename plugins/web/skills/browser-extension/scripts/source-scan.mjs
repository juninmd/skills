import fs from "node:fs";
import path from "node:path";
import { addFinding } from "./manifest-audit.mjs";

const SCRIPT_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".html", ".htm"]);

function lineOf(source, index) {
  return source.slice(0, index).split("\n").length;
}

function stripJsComments(source) {
  let out = "";
  let i = 0;
  let quote = null;
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (quote) {
      out += char;
      if (char === "\\" && i + 1 < source.length) {
        out += source[i + 1];
        i += 2;
        continue;
      }
      if (char === quote) quote = null;
      i += 1;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      out += char;
      i += 1;
      continue;
    }
    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i += 1;
      }
      continue;
    }
    if (char === "/" && next === "*") {
      out += "  ";
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        out += source[i] === "\n" ? "\n" : " ";
        i += 1;
      }
      if (i < source.length) {
        out += "  ";
        i += 2;
      }
      continue;
    }
    out += char;
    i += 1;
  }
  return out;
}

function maskStrings(source) {
  let out = "";
  let i = 0;
  let quote = null;
  while (i < source.length) {
    const char = source[i];
    if (!quote) {
      if (char === "'" || char === '"' || char === "`") quote = char;
      out += char;
      i += 1;
      continue;
    }
    if (char === "\\" && i + 1 < source.length) {
      out += source[i + 1] === "\n" ? " \n" : "  ";
      i += 2;
      continue;
    }
    if (char === quote) {
      quote = null;
      out += char;
      i += 1;
      continue;
    }
    out += char === "\n" ? "\n" : " ";
    i += 1;
  }
  return out;
}

function scanJs(file, display, findings) {
  const raw = fs.readFileSync(file, "utf8");
  const source = stripJsComments(raw);
  const codeOnly = maskStrings(source);
  const patterns = [
    [codeOnly, /\beval\s*\(/g, "dynamic-code", "eval() is banned by the extension CSP and review policy"],
    [codeOnly, /\bnew\s+Function\s*\(/g, "dynamic-code", "new Function() is dynamic code; bundle a static function instead"],
    [source, /\bimportScripts\s*\(\s*["']https?:\/\//gi, "remote-code", "importScripts() loads remote code; ship every script locally"],
  ];
  for (const [text, pattern, code, message] of patterns) {
    for (const match of text.matchAll(pattern)) {
      addFinding(findings, "error", code, display, message, lineOf(text, match.index ?? 0));
    }
  }
}

function scanHtml(file, display, findings) {
  const raw = fs.readFileSync(file, "utf8").replace(/<!--[\s\S]*?-->/g, "");
  for (const match of raw.matchAll(/<script\b([^>]*)>/gi)) {
    const attrs = match[1];
    const line = lineOf(raw, match.index ?? 0);
    const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!src) {
      addFinding(findings, "error", "inline-script", display, "inline <script> is blocked by extension CSP; move it to a local file", line);
    } else if (/^(?:https?:)?\/\//i.test(src.trim())) {
      addFinding(findings, "error", "remote-script", display, "remote script '" + src + "' is not allowed; bundle it locally", line);
    }
  }
  for (const match of raw.matchAll(/<[^>]+\son[a-z]+\s*=/gi)) {
    addFinding(findings, "error", "inline-script", display, "inline event handler is blocked by extension CSP; attach listeners in a local script", lineOf(raw, match.index ?? 0));
  }
}

function walkSourceFiles(current, files = []) {
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(current, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) walkSourceFiles(full, files);
    else if (entry.isFile() && SCRIPT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) files.push(full);
  }
  return files;
}

export function scanSources(root) {
  const findings = [];
  const files = walkSourceFiles(root);
  for (const file of files) {
    const display = path.relative(root, file).split(path.sep).join("/");
    const extension = path.extname(file).toLowerCase();
    if (extension === ".html" || extension === ".htm") scanHtml(file, display, findings);
    else scanJs(file, display, findings);
  }
  return { findings, filesScanned: files.length };
}
