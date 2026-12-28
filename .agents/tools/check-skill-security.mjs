// Static security lint for the skill catalog: flags credential reads, dotenv
// access, SSH material, invisible Unicode, and curl usage before they ship.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { walkFiles } from "./walk-files.mjs";

export const DEFAULT_ROOT = ".agents/skills";
export const DEFAULT_ALLOWLIST = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "skill-security-allowlist.json",
);
export const RULES = ["env-read", "env-file", "ssh-dir", "invisible-unicode", "curl"];

const BINARY_EXT = new Set([
  "png", "gif", "jpg", "jpeg", "webp", "ico", "woff", "woff2", "pdf", "gz",
  "zip", "pyc", "ttf", "otf", "mp4", "webm", "wasm", "so", "dll", "exe",
  "bin", "class", "jar", "mp3", "wav", "ogg", "mov", "avi", "7z", "tar",
]);

const ENV_API_PATTERNS = [
  /\bprocess\.env\b/g,
  /\bos\.environ\b/g,
  /\bos\.getenv\b/g,
  /\bgetenv\s*\(/g,
  /\bDeno\.env\b/g,
  /\bBun\.env\b/g,
  /\bimport\.meta\.env\b/g,
  /\bENV\s*\[/g,
  /\$env:/gi,
  /\bprintenv\b/g,
  /\bGetEnvironmentVariable\b/gi,
];

const ENV_EXPANSION = /\$\{([A-Za-z_][A-Za-z0-9_]*)[^}]*\}|\$([A-Za-z_][A-Za-z0-9_]*)/g;
const SECRET_NAME = /(TOKEN|SECRET|KEY|PASS|CREDENTIAL|AUTH)/;
const ENV_FILE =
  /(?<![\w.])\.env\*|(?<![\w.])\.env(?:\.[A-Za-z0-9_-]+)*(?![\w-])/g;
const SSH_DIR =
  /(?<![\w.])\.ssh\b|\bid_(?:rsa|dsa|ecdsa|ed25519)\b|\bid_\((?:rsa|dsa|ecdsa|ed25519)|\b(?:known_hosts|authorized_keys)\b/g;
const CURL = /\bcurl(?:\.exe)?\b/gi;

const INVISIBLE_NAMES = new Map([
  [0x00ad, "SOFT HYPHEN"],
  [0x200b, "ZERO WIDTH SPACE"],
  [0x200c, "ZERO WIDTH NON-JOINER"],
  [0x200d, "ZERO WIDTH JOINER"],
  [0x200e, "LEFT-TO-RIGHT MARK"],
  [0x200f, "RIGHT-TO-LEFT MARK"],
  [0x202a, "LEFT-TO-RIGHT EMBEDDING"],
  [0x202b, "RIGHT-TO-LEFT EMBEDDING"],
  [0x202c, "POP DIRECTIONAL FORMATTING"],
  [0x202d, "LEFT-TO-RIGHT OVERRIDE"],
  [0x202e, "RIGHT-TO-LEFT OVERRIDE"],
  [0x2060, "WORD JOINER"],
  [0x2061, "FUNCTION APPLICATION"],
  [0x2062, "INVISIBLE TIMES"],
  [0x2063, "INVISIBLE SEPARATOR"],
  [0x2064, "INVISIBLE PLUS"],
  [0x2066, "LEFT-TO-RIGHT ISOLATE"],
  [0x2067, "RIGHT-TO-LEFT ISOLATE"],
  [0x2068, "FIRST STRONG ISOLATE"],
  [0x2069, "POP DIRECTIONAL ISOLATE"],
  [0xfeff, "ZERO WIDTH NO-BREAK SPACE"],
  [0x180e, "MONGOLIAN VOWEL SEPARATOR"],
]);

const PICTOGRAPHIC = /^\p{Extended_Pictographic}$/u;

function isInvisible(cp) {
  return (
    cp === 0x00ad ||
    (cp >= 0x200b && cp <= 0x200f) ||
    cp === 0xfeff ||
    (cp >= 0x2060 && cp <= 0x2064) ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2066 && cp <= 0x2069) ||
    cp === 0x180e ||
    (cp >= 0xe0000 && cp <= 0xe007f) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0xe0100 && cp <= 0xe01ef)
  );
}

function invisibleName(cp) {
  if (INVISIBLE_NAMES.has(cp)) return INVISIBLE_NAMES.get(cp);
  if (cp >= 0xfe00 && cp <= 0xfe0f) return `VARIATION SELECTOR-${cp - 0xfe00 + 1}`;
  if (cp >= 0xe0100 && cp <= 0xe01ef) return `VARIATION SELECTOR-${cp - 0xe0100 + 17}`;
  if (cp === 0xe0001) return "LANGUAGE TAG";
  if (cp === 0xe007f) return "CANCEL TAG";
  return "UNICODE TAG";
}

// Emoji presentation needs a single VS15/VS16 right after an emoji base; any
// other variation selector is a smuggling vector and stays flagged.
function isBenignVariationSelector(chars, index) {
  const cp = chars[index].codePointAt(0);
  if (cp !== 0xfe0e && cp !== 0xfe0f) return false;
  if (index === 0) return false;
  return PICTOGRAPHIC.test(chars[index - 1]);
}

function envReadFindings(line, add) {
  const spans = [];
  for (const pattern of ENV_API_PATTERNS) {
    for (const match of line.matchAll(pattern)) {
      spans.push({ index: match.index, end: match.index + match[0].length, text: match[0] });
    }
  }
  spans.sort((a, b) => a.index - b.index || b.end - a.end);
  let lastEnd = -1;
  for (const span of spans) {
    if (span.index < lastEnd) continue;
    lastEnd = span.end;
    if (span.text.startsWith("os.environ")) {
      const tail = line.slice(span.end);
      if (/^\s*\[[^\]\n]*\]\s*=(?!=)/.test(tail)) continue;
    }
    add("env-read", span.index + 1, `environment variable read via ${span.text.trim()}`);
  }
  for (const match of line.matchAll(ENV_EXPANSION)) {
    const name = match[1] ?? match[2];
    if (!(SECRET_NAME.test(name) || name.startsWith("AWS_") || name === "GH_TOKEN")) continue;
    add("env-read", match.index + 1, `secret-like environment variable expansion ${match[0]}`);
  }
}

function invisibleFindings(line, add) {
  const chars = Array.from(line);
  chars.forEach((char, index) => {
    const cp = char.codePointAt(0);
    if (!isInvisible(cp)) return;
    if (isBenignVariationSelector(chars, index)) return;
    const hex = cp.toString(16).toUpperCase().padStart(4, "0");
    add(
      "invisible-unicode",
      index + 1,
      `invisible Unicode U+${hex} ${invisibleName(cp)} at column ${index + 1}`,
    );
  });
}

export function scanText(file, text, root) {
  const findings = [];
  const lines = text.split("\n");
  lines.forEach((rawLine, index) => {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    const lineNumber = index + 1;
    const add = (rule, column, message) => {
      findings.push({
        file,
        rootFile: root ? toPosix(path.relative(root, file)) : undefined,
        line: lineNumber,
        column,
        rule,
        message,
        text: line,
      });
    };
    envReadFindings(line, add);
    for (const match of line.matchAll(ENV_FILE)) {
      add("env-file", match.index + 1, `dotenv file access: ${match[0]}`);
    }
    for (const match of line.matchAll(SSH_DIR)) {
      add("ssh-dir", match.index + 1, `SSH path or key reference: ${match[0]}`);
    }
    invisibleFindings(line, add);
    for (const match of line.matchAll(CURL)) {
      add("curl", match.index + 1, `curl command or mention: ${match[0]}`);
    }
  });
  findings.sort(
    (a, b) => a.line - b.line || a.column - b.column || a.rule.localeCompare(b.rule),
  );
  return findings;
}

function toPosix(value) {
  return value.split(path.sep).join("/");
}

export function isBinaryFile(file, buffer) {
  const ext = path.extname(file).slice(1).toLowerCase();
  return BINARY_EXT.has(ext) || buffer.includes(0);
}

export function scanDirectory(root, options = {}) {
  const { cwd = process.cwd() } = options;
  const absoluteRoot = path.resolve(cwd, root);
  const files = walkFiles([absoluteRoot], { cwd }).sort();
  const findings = [];
  for (const absolute of files) {
    let buffer;
    try {
      buffer = fs.readFileSync(absolute);
    } catch {
      continue;
    }
    if (isBinaryFile(absolute, buffer)) continue;
    const relative = path.relative(cwd, absolute);
    const display = relative.startsWith("..") || path.isAbsolute(relative)
      ? toPosix(absolute)
      : toPosix(relative);
    findings.push(...scanText(display, buffer.toString("utf8"), absoluteRoot));
  }
  findings.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.line - b.line ||
      a.column - b.column ||
      a.rule.localeCompare(b.rule),
  );
  return findings;
}

export function validateAllowlist(entries) {
  const errors = [];
  if (!Array.isArray(entries)) return ["allowlist must be a JSON array"];
  entries.forEach((entry, index) => {
    const where = `entry ${index + 1}`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      errors.push(`${where}: must be an object`);
      return;
    }
    if (typeof entry.file !== "string" || !entry.file.trim()) {
      errors.push(`${where}: file must be a non-empty string`);
    }
    if (!RULES.includes(entry.rule)) {
      errors.push(`${where}: unknown rule ${JSON.stringify(entry.rule)}`);
    } else if (entry.rule === "invisible-unicode") {
      errors.push(`${where}: invisible-unicode findings cannot be allowlisted`);
    }
    if (typeof entry.text !== "string") {
      errors.push(`${where}: text must be a string`);
    }
    if (!Number.isInteger(entry.count) || entry.count < 1) {
      errors.push(`${where}: count must be a positive integer`);
    }
    if (typeof entry.reason !== "string" || !entry.reason.trim()) {
      errors.push(`${where}: reason must be non-empty`);
    }
  });
  return errors;
}

export function loadAllowlist(file) {
  if (!fs.existsSync(file)) return { entries: [], errors: [`file not found: ${file}`] };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return { entries: [], errors: [`invalid JSON: ${error.message}`] };
  }
  const errors = validateAllowlist(parsed);
  return { entries: Array.isArray(parsed) ? parsed : [], errors };
}

function entryMatches(entry, finding) {
  if (entry.rule !== finding.rule || entry.text !== finding.text) return false;
  const file = toPosix(entry.file);
  return file === finding.file || (finding.rootFile !== undefined && file === finding.rootFile);
}

export function applyAllowlist(findings, entries, options = {}) {
  const { checkStale = false } = options;
  const remaining = entries.map((entry) => entry.count);
  const matched = entries.map(() => 0);
  const kept = [];
  for (const finding of findings) {
    let suppressed = false;
    if (finding.rule !== "invisible-unicode") {
      for (let index = 0; index < entries.length; index += 1) {
        if (remaining[index] > 0 && entryMatches(entries[index], finding)) {
          remaining[index] -= 1;
          matched[index] += 1;
          suppressed = true;
          break;
        }
      }
    }
    if (!suppressed) kept.push(finding);
  }
  const staleErrors = [];
  if (checkStale) {
    entries.forEach((entry, index) => {
      if (matched[index] < entry.count) {
        staleErrors.push(
          `stale entry ${entry.file}:${entry.rule} matched ${matched[index]} of ${entry.count} (text: ${JSON.stringify(entry.text)})`,
        );
      }
    });
  }
  return { findings: kept, staleErrors };
}

function parseArgs(argv) {
  const options = { root: DEFAULT_ROOT, customRoot: false, allowlist: DEFAULT_ALLOWLIST, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--allowlist") {
      const value = argv[index + 1];
      if (!value) throw new Error("--allowlist requires a path");
      options.allowlist = path.resolve(value);
      index += 1;
    } else if (arg.startsWith("--allowlist=")) {
      options.allowlist = path.resolve(arg.slice("--allowlist=".length));
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown option ${arg}`);
    } else if (!options.customRoot) {
      options.root = arg;
      options.customRoot = true;
    } else {
      throw new Error(`unexpected argument ${arg}`);
    }
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const { entries, errors: allowlistErrors } = loadAllowlist(options.allowlist);
  if (allowlistErrors.length) {
    console.error(allowlistErrors.map((error) => `ERROR: allowlist: ${error}`).join("\n"));
    process.exit(1);
  }
  const findings = scanDirectory(options.root);
  const { findings: active, staleErrors } = applyAllowlist(findings, entries, {
    checkStale: !options.customRoot,
  });
  if (options.json) console.log(JSON.stringify(active, null, 2));
  if (active.length || staleErrors.length) {
    const lines = active.map(
      (finding) =>
        `ERROR: ${finding.file}:${finding.line}: ${finding.rule}: ${finding.message}`,
    );
    for (const error of staleErrors) lines.push(`ERROR: allowlist: ${error}`);
    console.error(lines.join("\n"));
    process.exit(1);
  }
  if (!options.json) {
    console.log(`${findings.length} findings checked under ${options.root}; 0 unresolved.`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
