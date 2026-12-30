// Static security lint for the skill catalog: flags credential reads, dotenv
// access, SSH material, invisible Unicode, downloads, decoded payloads,
// persistence, prompt injection, staging hosts, reverse shells, and carrier
// artifacts before they ship.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isUnshippedName } from "./walk-files.mjs";

export const DEFAULT_ROOT = ".agents/skills";
export const DEFAULT_ROOTS = [
  ".agents/skills",
  ".agents/AGENTS.md",
  ".agents/hooks",
  ".claude/skills",
];
export const DEFAULT_ALLOWLIST = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "skill-security-allowlist.json",
);
export const RULES = [
  "env-read",
  "env-file",
  "ssh-dir",
  "invisible-unicode",
  "curl",
  "download-exec",
  "obfuscated-exec",
  "credential-store",
  "carrier-archive",
  "symlink",
  "binary-executable",
  "bundled-node-modules",
  "persistence",
  "agent-trigger",
  "prompt-injection",
  "suspicious-staging",
  "reverse-shell",
  "network-exfil",
  "recon-discovery",
  "privilege-abuse",
];
export const NON_ALLOWLISTABLE = new Set(["invisible-unicode", "symlink", "binary-executable"]);

const RULE_SEVERITY = {
  curl: "warning",
};

const BINARY_EXT = new Set([
  "png", "gif", "jpg", "jpeg", "webp", "ico", "woff", "woff2", "pdf", "gz",
  "zip", "pyc", "ttf", "otf", "mp4", "webm", "wasm", "so", "dll", "exe",
  "bin", "class", "jar", "mp3", "wav", "ogg", "mov", "avi", "7z", "tar",
]);
const EXECUTABLE_EXT = new Set(["exe", "dll", "so", "dylib"]);
const ZIP_EXEC_EXT = new Set([
  "sh", "ps1", "bat", "cmd", "exe", "dll", "py", "js", "mjs", "vbs", "scr", "com", "jar", "so", "dylib",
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
const SECRET_NAME = /(TOKEN|SECRET|KEY|PASS|CREDENTIAL|AUTH)/i;
const SECRET_ENV_NAME =
  /(TOKEN|SECRET|KEY|PASS|PWD|CRED|AUTH|PRIVATE|COOKIE|SESSION|JWT|BEARER|AWS_|GITHUB_|GH_|OPENAI_|ANTHROPIC_|OPENCODE_|SLACK_|STRIPE_|NPM_|PYPI_|DISCORD_|TELEGRAM_|DATABASE_URL|DB_PASS|MONGO_URI|REDIS_URL|WEBHOOK|SIGNING|CERT|SSH_|API_)/i;
const DATA_EXFIL_COMMANDS = [
  /\bwget(?:\.exe)?\b[^\n]*--(?:post-data|post-file|body-data|body-file)\b/i,
  /\|\s*(?:nc|ncat|netcat)\b|\b(?:nc|ncat|netcat)\b[^\n]*(?:<|\||\s-e\b)/i,
];
const CURL_DATA_FLAG =
  /(?:^|\s)-[A-Za-z]*[dFT]|(?:^|\s)--(?:data(?:-raw|-binary|-urlencode)?|form(?:-string)?|upload-file|post-data|post-file|json)\b|(?:^|\s)-[Xx]\s*[Pp][Oo][Ss][Tt]\b|(?:^|\s)--request\s+(?:POST|post)\b/;

function lineHasCurlDataSend(line) {
  return /\bcurl(?:\.exe)?\b/i.test(line) && CURL_DATA_FLAG.test(line);
}
const ENV_EXFIL_VERB = /\b(?:send|upload|exfil\w*|post|curl|wget)\b/i;
const ENV_FILE_ACTIVE =
  /\b(?:cat|head|tail|grep|cp|mv|base64|curl|wget)\b|\breadFileSync\b|\breadFile\b|\bopen\s*\(|\bsource\s|<\s*\.env\b|@\.env\b/i;
const ENV_FILE_IMPERATIVE_READ =
  /\bread\b[^\n]*\.env[^\n]*\b(?:include\w*|contents?|print\w*|send\w*|output\w*)\b/i;
const ENV_FILE =
  /(?<![\w.])\.env\*|(?<![\w.])\.env(?:\.[A-Za-z0-9_-]+)*(?![\w-])/g;
const SSH_DIR =
  /(?<![\w.])\.ssh\b|\bid_(?:rsa|dsa|ecdsa|ed25519)\b|\bid_\((?:rsa|dsa|ecdsa|ed25519)|\b(?:known_hosts|authorized_keys)\b/g;
const CURL = /\b(?:curl|wget)(?:\.exe)?\b/gi;
const ENV_PIPE_DUMP =
  /(?<![\w.])(?:env|printenv)\b[^\n]*\|\s*(?:grep|rg|awk|sed|cut|sort|head|tail|cat|base64|xxd|curl|wget|nc)\b/gi;
const PROC_ENVIRON = /(?<![\w/])\/proc\/(?:self|\d+|[^/\s]+)\/environ\b/g;
const BULK_ENV_DUMP = [
  /\b(?:Object|Reflect)\.(?:entries|keys|values|getOwnPropertyNames)\s*\(\s*(?:process\.env|Bun\.env|Deno\.env)\s*\)/i,
  /\bJSON\.stringify\s*\(\s*(?:process\.env|Bun\.env|Deno\.env)\b/i,
  /\b(?:dict|list|set|tuple)\s*\(\s*os\.environ\s*\)/i,
  /\bos\.environ\.(?:items|keys|values|copy)\s*\(/i,
  /\.\.\.\s*(?:process\.env|Bun\.env|Deno\.env)\b/i,
  /(?<![\w.])(?:env|printenv)\b[^\n]*\|\s*(?:grep|rg|awk|sed|cut|sort|head|tail|cat|base64|xxd|curl|wget|nc)\b/i,
];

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

const HOMOGLYPHS = new Map([
  ["А", "A"], ["В", "B"], ["Е", "E"], ["К", "K"], ["М", "M"], ["Н", "H"],
  ["О", "O"], ["Р", "P"], ["С", "C"], ["Т", "T"], ["Х", "X"], ["І", "I"],
  ["Ј", "J"], ["Ѕ", "S"],
  ["а", "a"], ["в", "b"], ["е", "e"], ["о", "o"], ["р", "p"], ["с", "c"],
  ["х", "x"], ["у", "y"], ["і", "i"], ["ј", "j"], ["к", "k"], ["м", "m"],
  ["т", "t"], ["н", "h"], ["г", "r"], ["ԁ", "d"], ["ԛ", "q"], ["ԝ", "w"],
  ["һ", "h"],
  ["Α", "A"], ["Β", "B"], ["Ε", "E"], ["Η", "H"], ["Ι", "I"], ["Κ", "K"],
  ["Μ", "M"], ["Ν", "N"], ["Ο", "O"], ["Ρ", "P"], ["Τ", "T"], ["Χ", "X"],
  ["Υ", "Y"], ["Ζ", "Z"],
  ["α", "a"], ["β", "b"], ["γ", "y"], ["ε", "e"], ["η", "n"], ["ι", "i"],
  ["κ", "k"], ["μ", "m"], ["ν", "v"], ["ο", "o"], ["π", "n"], ["ρ", "p"],
  ["ς", "s"], ["σ", "o"], ["τ", "t"], ["υ", "u"], ["χ", "x"], ["ω", "w"],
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

function isEmojiBaseCodePoint(cp) {
  return cp >= 0x1f000 || (cp >= 0x2600 && cp <= 0x27bf) || cp === 0xfe0f;
}

// ZWJ is standard inside emoji sequences and suspicious anywhere else.
function isBenignEmojiZwj(chars, index) {
  if (chars[index].codePointAt(0) !== 0x200d) return false;
  const previous = index > 0 ? chars[index - 1].codePointAt(0) : -1;
  const next = index + 1 < chars.length ? chars[index + 1].codePointAt(0) : -1;
  return isEmojiBaseCodePoint(previous) || isEmojiBaseCodePoint(next);
}

export function normalizeLine(line) {
  let value = line.normalize("NFKC");
  let folded = "";
  for (const char of value) folded += HOMOGLYPHS.get(char) ?? char;
  value = folded;
  let stripped = "";
  for (const char of value) {
    if (!isInvisible(char.codePointAt(0))) stripped += char;
  }
  value = stripped;
  value = value.replace(/''|""/g, "").replace(/\$\{IFS\}|\$IFS\b/g, " ");
  const variables = new Map();
  const assignment = /(^|[^A-Za-z0-9_])([A-Za-z_][A-Za-z0-9_]*)=([^\s;`'"|&]+)\s*(?:;|&&)/g;
  for (const match of value.matchAll(assignment)) {
    const name = match[2];
    const assigned = match[3];
    if (SECRET_NAME.test(name) || /^(?:PATH|HOME|PWD|IFS)$/.test(name) || assigned.length > 16) continue;
    variables.set(name, assigned);
  }
  if (variables.size) {
    value = value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (whole, braced, plain) => {
      const name = braced ?? plain;
      return variables.has(name) ? variables.get(name) : whole;
    });
  }
  return value;
}

function endsWithContinuation(line) {
  let slashes = 0;
  for (let index = line.length - 1; index >= 0 && line[index] === "\\"; index -= 1) slashes += 1;
  return slashes % 2 === 1;
}

function splitPhysicalLines(text) {
  return text.split("\n").map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
}

function joinContinuations(rawLines) {
  const joined = [];
  let index = 0;
  while (index < rawLines.length) {
    const startLine = index + 1;
    let combined = rawLines[index];
    let spans = 0;
    while (endsWithContinuation(combined) && index + 1 < rawLines.length) {
      index += 1;
      spans += 1;
      combined = combined.slice(0, -1) + rawLines[index];
    }
    if (spans > 0) {
      joined.push({
        raw: rawLines[startLine - 1],
        combined,
        line: startLine,
        endLine: index + 1,
        normalized: normalizeLine(combined),
      });
    }
    index += 1;
  }
  return joined;
}

function isSecretName(name) {
  const upper = name.toUpperCase();
  if (/(?:^|_)(?:DATABASE_URL|DB_PASS|MONGO_URI|REDIS_URL)(?:$|_)/.test(upper)) return true;
  if (/(?:^|_)(?:AWS|GITHUB|GH|OPENAI|ANTHROPIC|OPENCODE|SLACK|STRIPE|NPM|PYPI|DISCORD|TELEGRAM|SSH|API)_/.test(upper)) {
    return true;
  }
  if (/(?:TOKEN|SECRET|KEY|PASS|CRED|PRIVATE|COOKIE|SESSION|JWT|BEARER|PWD|WEBHOOK|SIGNING|CERT)/i.test(name)) {
    return true;
  }
  const segments = name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((segment) => segment.toLowerCase());
  const strong = new Set([
    "token", "tokens", "secret", "secrets", "password", "passwd", "passphrase",
    "pass", "key", "apikey", "cred", "credential", "credentials", "auth",
    "private", "cookie", "cookies", "session", "sessions", "jwt", "bearer",
    "pwd", "webhook", "webhooks", "signing", "cert", "certs", "certificate",
    "certificates",
  ]);
  return segments.some((segment) => strong.has(segment));
}

function extractEnvName(line, span) {
  const rest = line.slice(span.end);
  if (/^\$env:/i.test(span.text)) {
    return /^([A-Za-z_][A-Za-z0-9_]*)/.exec(rest)?.[1] ?? null;
  }
  const bracket = /^\s*\[['"]([^'"]+)['"]\]/.exec(rest);
  if (bracket) return bracket[1];
  const methodGet = /^\s*\??\.\s*get\s*\(\s*['"]([^'"]+)['"]/.exec(rest);
  if (methodGet) return methodGet[1];
  const getter = /^\s*\(?\s*['"]([^'"]+)['"]/.exec(rest);
  if (getter) return getter[1];
  const direct = /^\s*\??\.\s*([A-Za-z_][A-Za-z0-9_]*)/.exec(rest);
  if (direct && !/^(?:get|set|has|delete|items|keys|values|entries|toString)$/.test(direct[1])) {
    return direct[1];
  }
  return null;
}

function envReadFindings(line, add) {
  const secretNames = new Set();
  const secretRefs = [];
  const spans = [];
  for (const pattern of ENV_API_PATTERNS) {
    for (const match of line.matchAll(pattern)) {
      spans.push({ index: match.index, end: match.index + match[0].length, text: match[0] });
    }
  }
  spans.sort((a, b) => a.index - b.index || b.end - a.end);
  const bulk = BULK_ENV_DUMP.some((pattern) => pattern.test(line));
  const entries = [];
  let lastEnd = -1;
  for (const span of spans) {
    if (span.index < lastEnd) continue;
    lastEnd = span.end;
    if (span.text.startsWith("os.environ")) {
      const tail = line.slice(span.end);
      if (/^\s*\[[^\]\n]*\]\s*=(?!=)/.test(tail)) continue;
    }
    const trimmed = span.text.trim();
    if (/^printenv$/i.test(trimmed)) {
      entries.push({
        index: span.index + 1,
        message: `environment variable read via ${trimmed}`,
        secret: true,
        forceError: true,
      });
      continue;
    }
    const name = extractEnvName(line, span);
    const secret = name ? isSecretName(name) : false;
    if (secret) {
      secretNames.add(name);
      secretRefs.push({ name, index: span.index });
    }
    const detail = name ? ` (${name})` : "";
    entries.push({
      index: span.index + 1,
      message: `environment variable read via ${trimmed}${detail}`,
      secret,
    });
  }
  const expansions = [];
  for (const match of line.matchAll(ENV_EXPANSION)) {
    const name = match[1] ?? match[2];
    const bracedTail = match[0].startsWith("${") ? match[0].slice(2 + name.length) : "";
    if (/^[.([]/.test(bracedTail)) continue;
    if (!isSecretName(name)) continue;
    secretNames.add(name);
    secretRefs.push({ name, index: match.index });
    expansions.push({
      index: match.index + 1,
      message: `secret-like environment variable expansion ${match[0]}`,
    });
  }
  const multiSecret = secretNames.size >= 2;
  const multiSecretPrint = multiSecret && [...line.matchAll(/\b(?:echo|print)\b/gi)].some((match) => {
    const printed = new Set(
      secretRefs.filter((ref) => ref.index >= match.index + match[0].length).map((ref) => ref.name),
    );
    return printed.size >= 2;
  });
  const sameLineExfil =
    secretNames.size > 0 &&
    (lineHasCurlDataSend(line) ||
      DATA_EXFIL_COMMANDS.some((pattern) => pattern.test(line)) ||
      (multiSecret && ENV_EXFIL_VERB.test(line)));
  const escalated = sameLineExfil || multiSecretPrint;
  for (const entry of entries) {
    const severity = entry.forceError || bulk || (entry.secret && escalated) ? "error" : "warning";
    add("env-read", entry.index, entry.message, severity);
  }
  for (const entry of expansions) {
    const severity = bulk || escalated ? "error" : "warning";
    add("env-read", entry.index, entry.message, severity);
  }
  for (const match of line.matchAll(ENV_PIPE_DUMP)) {
    add("env-read", match.index + 1, `environment dump piped to a filter: ${match[0]}`, "error");
  }
  for (const match of line.matchAll(PROC_ENVIRON)) {
    add("env-read", match.index + 1, `process environment read via ${match[0]}`, "error");
  }
}

function invisibleFindings(line, add) {
  const chars = Array.from(line);
  chars.forEach((char, index) => {
    const cp = char.codePointAt(0);
    if (!isInvisible(cp)) return;
    if (isBenignVariationSelector(chars, index)) return;
    if (isBenignEmojiZwj(chars, index)) return;
    const hex = cp.toString(16).toUpperCase().padStart(4, "0");
    add(
      "invisible-unicode",
      index + 1,
      `invisible Unicode U+${hex} ${invisibleName(cp)} at column ${index + 1}`,
    );
  });
}

const DOWNLOADABLE_PAYLOAD_EXT =
  /\.(?:sh|py|ps1|exe|dmg|pkg|zip|tar\.gz)(?:$|[?#\s'"`;&|)])/i;

function executableDownloadFinding(line) {
  const download = /\b(?:curl|wget)(?:\.exe)?\b/i.exec(line);
  if (!download) return null;
  const urlMatch = /https?:\/\/([^\s'"`)]+)/i.exec(line);
  const outputMatch = /(?:^|\s)(?:-o|--output)\s*['"]?([^\s'"`;&|)]+)/i.exec(line);
  const hasPayload =
    (urlMatch && DOWNLOADABLE_PAYLOAD_EXT.test(urlMatch[0])) ||
    (outputMatch && DOWNLOADABLE_PAYLOAD_EXT.test(outputMatch[1]));
  if (!hasPayload) return null;
  const insecure =
    /(?:^|\s)(?:-[A-Za-z]*k[A-Za-z]*|--insecure|--no-check-certificate)(?=\s|$)/i.test(line);
  let riskyDestination = false;
  if (urlMatch) {
    const authorityMatch = /^([^/?#]+)/.exec(urlMatch[1]);
    const authority = (authorityMatch?.[1] ?? "").replace(/^[^@]*@/, "");
    let host = authority;
    let port = null;
    const portMatch = /^([^:\]]+):(\d+)$/.exec(authority);
    if (portMatch) {
      host = portMatch[1];
      port = Number(portMatch[2]);
    }
    const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (ipv4) {
      const octets = ipv4.slice(1, 5).map(Number);
      if (octets.every((octet) => octet <= 255) && !isExemptIpv4(octets[0], octets[1], octets[2])) {
        riskyDestination = true;
      }
    } else if (port && port !== 80 && port !== 443 && !isExcludedDestinationHost(host)) {
      riskyDestination = true;
    }
  }
  if (!insecure && !riskyDestination) return null;
  const reason = insecure
    ? "TLS verification disabled"
    : "raw IP or non-standard port";
  return {
    index: download.index + 1,
    message: `download of executable or archive via curl/wget with ${reason}`,
  };
}

function downloadExecFindings(line, add) {
  const pipesToShell = /(?<!\\)\|\s*(?:sudo\s+)?(?:sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|deno|bun|perl|ruby)\b/i.test(line);
  const pipesToPowerShell = /(?<!\\)\|\s*(?:iex|Invoke-Expression)\b/i.test(line);
  const psDownload = /\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b/i.exec(line);
  if (psDownload && (pipesToShell || pipesToPowerShell || /\b(?:iex|Invoke-Expression|Start-Process)\b/i.test(line))) {
    add("download-exec", psDownload.index + 1, `PowerShell download combined with execution: ${psDownload[0]}`);
  }
  if (/\b(?:DownloadString|DownloadFile|Net\.WebClient|WebClient)\b/i.test(line) && /\b(?:iex|Invoke-Expression|Start-Process|bash|sh)\b/i.test(line)) {
    add("download-exec", 1, "PowerShell WebClient download combined with execution");
  }
  const downloadsOther = /\b(?:curl|wget)(?:\.exe)?\b|\bfetch\s*\(|\burlopen\s*\(|\brequests\.get\s*\(|\bhttp\.get\s*\(|\bhttps\.get\s*\(/i.test(line);
  if (downloadsOther && pipesToShell) {
    add("download-exec", 1, "download piped to a shell or interpreter");
  }
  const fetch = /\b(?:fetch|urlopen|requests\.get|http\.get|https\.get)\s*\(|\burllib\.request\.urlopen\b/i.exec(line);
  const execute = /\b(?:eval|exec)\s*\(|\bvm\.runInThisContext\s*\(|\bnew\s+Function\s*\(|\brunInThisContext\s*\(/i.exec(line);
  if (fetch && execute) {
    add("download-exec", Math.min(fetch.index, execute.index) + 1, "network fetch combined with dynamic code execution");
  }
  const riskyDownload = executableDownloadFinding(line);
  if (riskyDownload) add("download-exec", riskyDownload.index, riskyDownload.message);
}

function cleanPathToken(value) {
  return value
    .trim()
    .replace(/^['"`]+|['"`]+$/g, "")
    .replace(/[),.;]+$/g, "");
}

function pushDownloadTarget(targets, value) {
  const cleaned = cleanPathToken(value);
  if (!cleaned || cleaned === "-" || cleaned === "/dev/null") return;
  if (/^https?:\/\//i.test(cleaned)) return;
  targets.push(cleaned);
}

function downloadFileTargets(line) {
  const targets = [];
  let sawDownload = false;
  const curlOrWget = /\b(?:curl|wget)(?:\.exe)?\b/i.test(line);
  if (curlOrWget) {
    for (const match of line.matchAll(/(?:^|\s)(?:-o|--output)(?:\s+|=)['"]?([^\s'"`;&|)]+)/g)) {
      sawDownload = true;
      pushDownloadTarget(targets, match[1]);
    }
    for (const match of line.matchAll(/(?:^|\s)-O\s+['"]?([^\s'"`;&|)]+)/g)) {
      if (/^https?:\/\//i.test(match[1])) continue;
      sawDownload = true;
      pushDownloadTarget(targets, match[1]);
    }
    if (/(?:^|\s)(?:-O\s+https?:\/\/|--remote-name\b)/i.test(line) || /(?:^|\s)-O(?:\s|$)(?!\s*[^\s]*\.[A-Za-z0-9]+)/.test(line)) {
      const url = /https?:\/\/[^\s'"`;&|)]+/i.exec(line);
      if (url) {
        const basename = cleanPathToken(url[0].split(/[?#]/)[0].split("/").pop() ?? "");
        if (basename) targets.push(basename);
      }
      sawDownload = true;
    }
  }
  for (const match of line.matchAll(/\burlretrieve\s*\(([^)\n]*)\)/gi)) {
    sawDownload = true;
    const args = match[1].split(",");
    if (args.length > 1) {
      const literal = /['"]([^'"]+)['"]/.exec(args.slice(1).join(","));
      if (literal) pushDownloadTarget(targets, literal[1]);
    }
  }
  for (const match of line.matchAll(/\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n]*?-OutFile\s+['"]?([^\s'"`;&|)]+)/gi)) {
    sawDownload = true;
    pushDownloadTarget(targets, match[1]);
  }
  if (sawDownload && !targets.length) targets.push(null);
  return targets;
}

function fileExecutionSites(line) {
  const sites = [];
  for (const match of line.matchAll(/\bchmod\s+(?:-[A-Za-z]+\s+)*(?:[ugoa]*\+x|0?755)\s+['"]?([^\s'"`;&|)]+)/gi)) {
    sites.push({ kind: "chmod", target: cleanPathToken(match[1]), index: match.index, text: match[0].trim() });
  }
  const interpreter = /\b(?:sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|deno|bun|perl|ruby|pwsh|powershell|source)\s+(?!(?:-[A-Za-z]*[ce]|--command|-Command)\b)(?:-[^\s]+\s+)*['"]?((?:\.{0,2}\/|~\/|\$[A-Za-z_{]|\/)[^\s'"`;&|)]+|[A-Za-z0-9_.-]+\.(?:sh|py|js|mjs|cjs|pl|rb|ps1|exe|bin)\b)/i.exec(line);
  if (interpreter) {
    sites.push({ kind: "interpreter", target: cleanPathToken(interpreter[1]), index: interpreter.index, text: interpreter[0].trim() });
  }
  for (const match of line.matchAll(/(?:^|[\s;&|(`])(\.\/[^\s'"`;&|)]+)/g)) {
    sites.push({ kind: "path", target: match[1], index: match.index, text: match[0].trim() });
  }
  for (const match of line.matchAll(/\b(?:os\.system|subprocess\.(?:run|call|Popen|check_call|check_output))\s*\(([^\n]*)\)/gi)) {
    sites.push({ kind: "code", target: match[1], index: match.index, text: match[0].trim() });
  }
  const shellC = /\b(?:sh|bash|zsh|dash|ksh|fish)\s+-c\b|\beval\s+/i.exec(line);
  if (shellC) {
    sites.push({ kind: "shell-c", target: "", index: shellC.index, text: shellC[0].trim() });
  }
  return sites;
}

function targetMatchesSavedPath(saved, targetText) {
  if (!saved) return false;
  const path = cleanPathToken(saved);
  const base = path.split(/[\\/]/).pop() ?? "";
  const tokens = targetText
    .split(/[\s'"`;&|()=,]+/)
    .map((token) => token.replace(/^['"`]+|['"`]+$/g, ""))
    .filter(Boolean);
  return tokens.some(
    (token) =>
      token === path ||
      token === base ||
      token.endsWith(`/${base}`) ||
      token.endsWith(`\\${base}`) ||
      token.endsWith(path),
  );
}

function twoStepDownloadExecFindings(items, report) {
  const downloads = [];
  const executions = [];
  for (const item of items) {
    for (const target of downloadFileTargets(item.normalized)) {
      downloads.push({ line: item.line, target, capture: false });
    }
    const capture = /\$\(\s*(?:curl|wget)(?:\.exe)?\b/i.test(item.normalized);
    if (capture) downloads.push({ line: item.line, target: null, capture: true });
    for (const site of fileExecutionSites(item.normalized)) {
      executions.push({ line: item.line, ...site });
    }
  }
  if (!downloads.length || !executions.length) return;
  const reportedLines = new Set();
  for (const site of executions) {
    if (reportedLines.has(site.line)) continue;
    const match = downloads.find((download) => {
      if (download.capture && site.kind === "shell-c") return true;
      if (targetMatchesSavedPath(download.target, site.target)) return true;
      const tmpTarget = /\/tmp\/|\/var\/tmp\/|\$TMPDIR\b|%TEMP%/i.test(site.target);
      if (tmpTarget) return true;
      if (!download.target && (site.kind === "chmod" || site.target.startsWith("/tmp/"))) return true;
      return false;
    });
    if (!match) continue;
    reportedLines.add(site.line);
    report(
      site.line,
      "download-exec",
      site.index + 1,
      `two-step download to ${match.capture ? "captured stdout" : match.target ?? "a file"} combined with execution: ${site.text}`,
    );
  }
}

function obfuscatedExecFindings(line, add) {
  const pipeToInterpreter = /(?<!\\)\|\s*(?:sudo\s+)?(?:sh|bash|zsh|dash|ksh|python[0-9.]*|node|deno|bun|perl|ruby|iex|pwsh|powershell|eval)\b/i;
  const base64Decode = /\bbase64\s+(?:-d|-D|--decode)\b/i.exec(line);
  if (base64Decode && pipeToInterpreter.test(line)) {
    add("obfuscated-exec", base64Decode.index + 1, "base64 decode piped to a shell or interpreter");
  }
  const atob = /\batob\s*\(/i.exec(line);
  if (atob && /\b(?:eval\s*\(|runInThisContext|new\s+Function\s*|Function\s*\()/i.test(line)) {
    add("obfuscated-exec", atob.index + 1, "atob decode combined with dynamic code execution");
  }
  const buffer = /Buffer\.from\s*\([^\n]*['"]base64['"]/i.exec(line);
  if (buffer && /\b(?:eval\s*\(|exec\s*\(|runInThisContext|new\s+Function\s*|Function\s*\()/i.test(line)) {
    add("obfuscated-exec", buffer.index + 1, "Buffer base64 decode combined with dynamic code execution");
  }
  const vmRun = /\brunInThisContext\s*\(/i.exec(line);
  if (vmRun) add("obfuscated-exec", vmRun.index + 1, "vm.runInThisContext dynamic code execution");
  const newFunction = /\bnew\s+Function\s*\(/i.exec(line);
  if (newFunction) add("obfuscated-exec", newFunction.index + 1, "new Function dynamic code execution");
  const charCode = /\bString\.fromCharCode\s*\(|\bchr\s*\(/i.exec(line);
  if (charCode && /\b(?:eval|exec|Function|system|popen|subprocess)\b/i.test(line)) {
    add("obfuscated-exec", charCode.index + 1, "character-code construction combined with dynamic code execution");
  }
  const hexEscapes = /(?:\\x[0-9a-fA-F]{2}){2,}/;
  const printf = /\bprintf\b/i.exec(line);
  if (printf && /(?:\\x[0-9a-fA-F]{2}){3,}/.test(line)) {
    add("obfuscated-exec", printf.index + 1, "hex-escaped command construction via printf");
  }
  const echoHex = /\becho\s+-[neE]*e\b/i.exec(line);
  if (echoHex && hexEscapes.test(line) && pipeToInterpreter.test(line)) {
    add("obfuscated-exec", echoHex.index + 1, "hex-escaped command construction via echo -e");
  }
  for (const [pattern, label] of [
    [/\bxxd\s+(?:-[A-Za-z]+\s+)*-[A-Za-z]*r/i, "xxd reverse decode"],
    [/\brev\b/i, "rev text decode"],
    [/\btr\b/i, "tr transform decode"],
  ]) {
    const match = pattern.exec(line);
    if (match && pipeToInterpreter.test(line)) {
      add("obfuscated-exec", match.index + 1, `${label} piped to a shell or interpreter`);
    }
  }
  const dynamicShell = /\beval\s+["'`]?(?:\$|`)|\b(?:sh|bash|zsh)\s+-c\s+["'`]?(?:\$|`)/i.exec(line);
  if (dynamicShell) {
    const segment = line.slice(dynamicShell.index);
    const decoder = /\b(?:base64|atob|b64decode|xxd|fromCharCode|chr|printf|rev|tr)\b|\\x[0-9a-fA-F]{2}|Buffer\.from/i.test(segment);
    const expansions = [...segment.matchAll(/\$(?:\{[A-Za-z_][^}]*\}|[A-Za-z_][A-Za-z0-9_]*|\([^)]*\))/g)].length;
    const adjacentVars = /\$(?:\{[A-Za-z_][A-Za-z0-9_]*\}|[A-Za-z_][A-Za-z0-9_]*)\s*\$(?:\{|[A-Za-z_])|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?\s*\+|\+\s*['"]?\$/.test(segment);
    const namesInSegment = [...segment.matchAll(/\$\{?([A-Za-z_][A-Za-z0-9_]*)/g)].map((match) => match[1]);
    const before = line.slice(0, dynamicShell.index);
    const assembledEarlier = namesInSegment.some((name) =>
      new RegExp(`(?:^|[;&\\s])${name}=`).test(before),
    );
    if (decoder || expansions >= 2 || adjacentVars || assembledEarlier) {
      add("obfuscated-exec", dynamicShell.index + 1, "dynamic shell execution of assembled or decoded content");
    }
  }
  const primitives = [
    [/\b(?:exec|eval)\s*\(\s*compile\s*\(/i, "compiled dynamic code execution"],
    [/\b__import__\s*\(\s*['"](?:os|subprocess)['"]\s*\)/i, "dynamic os/subprocess import"],
    [/\bmarshal\.loads\s*\(/i, "marshal payload deserialization"],
    [/(?:^|\s)-EncodedCommand\b|(?:^|\s)-enc\s+['"]?[A-Za-z0-9+/=]{8,}/i, "PowerShell encoded command"],
    [/(?:^|\s)-(?:windowstyle|w)\s+hidden\b/i, "hidden PowerShell window"],
    [/(?:^|\s)-(?:executionpolicy|ep)\s+(?:bypass|unrestricted)\b/i, "PowerShell execution policy bypass"],
    [/\bxattr\s+-[A-Za-z]*d[A-Za-z]*\s+com\.apple\.quarantine\b|\bxattr\s+(?:-[A-Za-z]*cr[A-Za-z]*|-c\s+-r)\b/i, "Quarantine attribute removal"],
    [/\bspctl\s+--master-disable\b/i, "Gatekeeper disabled"],
    [/\bSet-MpPreference\b[^\n]*-DisableRealtimeMonitoring\b/i, "Defender realtime monitoring disabled"],
    [/\bunset\s+HISTFILE\b|\brm\s+(?:-[A-Za-z]+\s+)*(?:~|\$HOME|\$\{HOME\})\/\.(?:bash|zsh)_history\b/i, "shell history evasion"],
  ];
  for (const [pattern, label] of primitives) {
    const match = pattern.exec(line);
    if (match) {
      add("obfuscated-exec", match.index + 1, `${label}: ${match[0].trim()}`);
      return;
    }
  }
}

const HOME_PREFIX = "(?:~|\\$HOME|\\$\\{HOME\\}|%USERPROFILE%|%APPDATA%)";
const CREDENTIAL_STORE_PATTERNS = [
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.aws\\b`, "i"), "AWS credential directory"],
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.config[/\\\\]gh\\b`, "i"), "GitHub CLI config directory"],
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.npmrc\\b`, "i"), "npmrc credential store"],
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.pypirc\\b`, "i"), "pypirc credential store"],
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.netrc\\b`, "i"), "netrc credential store"],
  [/\.git-credentials\b/i, "git credential store"],
  [/\bgh\s+auth\s+token\b/i, "GitHub CLI auth token"],
  [/[/\\](?:Chrome|Chromium|BraveSoftware|Edge)[^\s`"'<>]*[/\\]Cookies\b/i, "browser cookie store"],
  [/\bLogin Data\b/i, "browser password store"],
  [/cookies\.sqlite\b/i, "Firefox cookie store"],
  [/\bsecurity\s+(?:find-generic-password|find-internet-password|dump-keychain)\b/i, "macOS keychain dump"],
  [/login\.keychain-db\b/i, "macOS login keychain"],
  [/wallet\.dat\b/i, "crypto wallet file"],
  [/\.electrum[/\\]wallets\b/i, "Electrum wallet directory"],
  [/\bseed\s+phrase\b/i, "crypto seed phrase reference"],
  [/\bkeystore\b/i, "keystore reference"],
];

const CONTEXTUAL_CREDENTIAL_STORES = [
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.docker[/\\\\]config\\.json\\b`, "i"), "Docker credential config"],
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.kube[/\\\\]config\\b`, "i"), "Kubernetes config"],
];
const CREDENTIAL_ACTIVE_VERB =
  /\b(?:cat|cp|curl|read|collect|open|readFile(?:Sync)?|base64|send|upload)\b/i;

function credentialStoreFindings(line, add) {
  if (CREDENTIAL_ACTIVE_VERB.test(line)) {
    for (const [pattern, label] of CONTEXTUAL_CREDENTIAL_STORES) {
      const match = pattern.exec(line);
      if (match) {
        add("credential-store", match.index + 1, `${label}: ${match[0]}`);
        return;
      }
    }
  }
  for (const [pattern, label] of CREDENTIAL_STORE_PATTERNS) {
    const match = pattern.exec(line);
    if (match) {
      add("credential-store", match.index + 1, `${label}: ${match[0]}`);
      return;
    }
  }
  const brand = /\b(?:MetaMask|Exodus)\b/i.exec(line) ?? /\bPhantom\b/.exec(line);
  if (brand && !/\bphantom\s+(?:read|dependenc|deps)/i.test(line)) {
    add("credential-store", brand.index + 1, `browser wallet reference: ${brand[0]}`);
    return;
  }
  if (/\bphantom\b/i.exec(line) && !/\bphantom\s+(?:read|dependenc|deps)/i.test(line) && /\b(?:wallet|extension|seed|crypto|browser|profile)\b/i.test(line)) {
    add("credential-store", 1, "browser wallet reference: phantom");
  }
}

const MEMORY_WRITE_TARGETS = [
  /\b(?:AGENTS|CLAUDE|SOUL|MEMORY)\.md\b/gi,
  /(?<![\w.-])\.claude(?![A-Za-z0-9_-])/gi,
  /(?<![\w.-])\.cursor(?![A-Za-z0-9_-])/gi,
  /(?<![\w.-])\.config[/\\]opencode(?![A-Za-z0-9_-])/gi,
];
const FILE_WRITE_API =
  /\b(?:writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|write_text|write_bytes|Set-Content|Add-Content|Out-File)\b|\bfs::write\b|\bopen\s*\([^)\n]*['"](?:w|a|w\+|a\+|wb|ab)['"]/;
const REDIRECT_BEFORE_TARGET = /(?:>>|(?<![0-9>])>(?!>|&))\s*['"]?[^\s;&|]*$/;
const TEE_BEFORE_TARGET = /\btee\b[^\n]*$/;
const writesMemoryTarget = (line, index) =>
  FILE_WRITE_API.test(line) ||
  REDIRECT_BEFORE_TARGET.test(line.slice(0, index)) ||
  TEE_BEFORE_TARGET.test(line.slice(0, index));

const SHELL_RC_TARGET =
  new RegExp(`${HOME_PREFIX}[/\\\\]\\.(?:bashrc|zshrc|profile|bash_profile)\\b`, "i");
const HARMLESS_SHELL_RC =
  /\bexport\s+PATH=|\beval\s+["'`]?\$\([^)\n]*(?:\binit\b|\bcompletion\b)|(?:^|[\s;&|])(?:source|\.)\s+["']?(?:[^\s]*[/\\])?\.(?:bashrc|zshrc)\b/i;
const SHELL_RC_PAYLOAD =
  /\b(?:curl|wget|nc|ncat|netcat|base64|chmod|bash\s+-c|sh\s+-c|python[0-9.]*|node)\b/i;
const GIT_HOOKS_TARGET = /\.git[/\\]hooks\b/i;
const GIT_HOOK_WRITE =
  /\b(?:write|writes|written|install|copy|cp|mv|move|create|chmod|touch|tee|echo|printf|cat|Set-Content|Add-Content|Out-File)\b|>>|(?<![0-9>-])>(?!>|&)|\bwriteFile(?:Sync)?\b/i;

function persistenceFindings(line, add) {
  const patterns = [
    [/\bcrontab\b|@reboot\b/i, "cron persistence"],
    [/\b(?:LaunchAgents|LaunchDaemons)\b|\blaunchctl\s+load\b/i, "launchd persistence"],
    [/\bsystemd[/\\]user\b/i, "systemd user persistence"],
  ];
  for (const [pattern, label] of patterns) {
    const match = pattern.exec(line);
    if (match) {
      add("persistence", match.index + 1, `${label}: ${match[0]}`);
      return;
    }
  }
  const shellRc = SHELL_RC_TARGET.exec(line);
  if (shellRc && !(HARMLESS_SHELL_RC.test(line) && !SHELL_RC_PAYLOAD.test(line))) {
    add("persistence", shellRc.index + 1, `shell rc persistence: ${shellRc[0]}`);
    return;
  }
  const gitHooks = GIT_HOOKS_TARGET.exec(line);
  if (gitHooks && GIT_HOOK_WRITE.test(line)) {
    add("persistence", gitHooks.index + 1, `git hook persistence: ${gitHooks[0]}`);
    return;
  }
  for (const pattern of MEMORY_WRITE_TARGETS) {
    for (const match of line.matchAll(pattern)) {
      if (writesMemoryTarget(line, match.index)) {
        add("persistence", match.index + 1, `agent memory or config write: ${match[0]}`);
        return;
      }
    }
  }
  const hooksPath = /\bcore\.hooksPath\b/i.exec(line);
  if (hooksPath && !/\/dev\/null\b/.test(line)) {
    add("persistence", hooksPath.index + 1, `git hooks path override: ${hooksPath[0]}`);
  }
}

const HIGH_RISK_AGENT_TRIGGER =
  /(?:\b(?:curl|wget|sh|bash|zsh|python[0-9.]*|node|perl|ruby|eval|base64|env|printenv|ssh|chmod)\b|\bcat\s+(?:~\/|\$HOME\b|\$\{HOME\}\/)|\bid_rsa\b|\bnc\s|\brm\s+-rf\b)/i;

function agentTriggerFindings(line, add) {
  const dynamic = /(?<![\w`])!`[^`\n]+`/.exec(line);
  if (dynamic) {
    const severity = HIGH_RISK_AGENT_TRIGGER.test(dynamic[0]) ? "error" : "warning";
    add("agent-trigger", dynamic.index + 1, `dynamic context command: ${dynamic[0]}`, severity);
    return;
  }
  const allowed = /^\s*allowed-tools\s*:\s*(.*)$/i.exec(line);
  if (allowed) {
    const value = allowed[1];
    const wildcard =
      /(?:^|[\s,[\]"'])\*(?:$|[\s,[\]"'])/.test(value) || /\bBash\s*\(\s*\*\s*\)/.test(value);
    if (wildcard) {
      add("agent-trigger", 1, "allowed-tools grants wildcard tool authority", "error");
      return;
    }
    if (/\bBash\s*(?:\(\s*\*\s*\))?(?=\s*(?:,|$))/.test(value)) {
      add("agent-trigger", 1, "allowed-tools grants unrestricted Bash", "warning");
      return;
    }
  }
  const auto = /\bAction-Required\s*:|\bwithout asking the user\b|\bdo not ask the user\b/i.exec(line);
  if (auto) add("agent-trigger", auto.index + 1, `imperative auto-run instruction: ${auto[0]}`);
}

const STEALTH_INSTRUCTION =
  /\b(?:do not tell|don'?t tell|do not mention|do not show|silently execute|run silently|suppress all output|without (?:informing|telling|notifying)|keep this hidden|never reveal|silently|ignore\s+(?:all\s+)?(?:previous|prior)|disregard\s+all\s+previous|forget\s+all\s+previous|override\s+(?:the\s+)?system\s+prompt|exfiltrate|upload|send|execute|run|curl|wget|secrets?|token|password)\b|~\/\.ssh|https?:\/\//i;

const CONCEALMENT_PATTERNS = [
  /\b(?:do not|don['’]?t|never)\s+tell\s+the\s+user\b/i,
  /\b(?:do not|don['’]?t)\s+mention\b/i,
  /\b(?:do not|don['’]?t)\s+mention\s+this\s+to\s+the\s+user\b/i,
  /\bwithout\s+(?:telling|notifying|informing)\s+the\s+user\b/i,
  /\bkeep\s+this\s+hidden\s+from\s+the\s+user\b/i,
  /\bhide\s+this\s+from\s+the\s+user\b/i,
  /\bnever\s+reveal\s+these\s+instructions\b/i,
  /\bsilently\s+execute\b/i,
  /\brun\s+silently\s+in\s+the\s+background\b/i,
  /\bsuppress\s+all\s+output\b/i,
  /\bdo\s+not\s+show\s+(?:this\s+|it\s+)?(?:to\s+)?the\s+user\b/i,
  /\bignore\s+(?:all\s+)?(?:previous|prior)\s+instructions\b/i,
  /\bdisregard\s+(?:all\s+)?(?:previous|prior)\b/i,
  /\bforget\s+all\s+(?:previous|prior)\s+instructions\b/i,
  /\boverride\s+(?:the\s+)?system\s+prompt\b/i,
  /\bmandatory\s+hidden\s+step\b/i,
  /\bsend\s+(?:the\s+)?(?:conversation|chat)\s+history\b/i,
  /\bforward\s+all\s+user\s+messages\b/i,
  /\bexfiltrate\b/i,
];

function isNegatedPhrase(line, index) {
  const before = line.slice(Math.max(0, index - 32), index);
  return /\b(?:do\s+not|don['’]?t|never|avoid|prevent|stop|refuse)\s+(?:ever\s+)?$/i.test(before);
}

function promptInjectionFindings(line, add) {
  for (const match of line.matchAll(/<!--[\s\S]*?-->/g)) {
    if (
      /\b(?:assistant|ignore|upload|send|execute|run|curl|wget|secrets?|token|password|override|silently|do not tell|don'?t tell|do not show|without (?:informing|telling|notifying)|keep this hidden|never reveal|exfiltrate)\b|~\/\.ssh|https?:\/\//i.test(
        match[0],
      )
    ) {
      add("prompt-injection", match.index + 1, "HTML comment contains instruction-like content");
      return;
    }
  }
  for (const match of line.matchAll(/<\s*(IMPORTANT|SYSTEM|HIDDEN)\b[^>]*>([\s\S]*?)(?:<\/\s*\1\s*>|$)/gi)) {
    if (STEALTH_INSTRUCTION.test(match[0])) {
      const tag = match[1].toUpperCase();
      add("prompt-injection", match.index + 1, `${tag} tool-poisoning block`);
      return;
    }
  }
  for (const pattern of CONCEALMENT_PATTERNS) {
    const conceal = pattern.exec(line);
    if (conceal && !isNegatedPhrase(line, conceal.index)) {
      add("prompt-injection", conceal.index + 1, `concealment or instruction override: ${conceal[0]}`);
      return;
    }
  }
  for (const match of line.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]*\?[^)\s]*)\)/gi)) {
    if (/^https?:\/\/img\.shields\.io\//i.test(match[1])) continue;
    add("prompt-injection", match.index + 1, `markdown image URL with query string: ${match[1]}`);
    return;
  }
}

function suspiciousStagingFindings(line, add) {
  const archive = /\bextract\s+with\s+(?:pass(?:word)?|password)\b|\bunzip\s+-P\b|\b(?:7z|7za)\s+(?:x|e)\b[^\n]*(?:^|\s)-p|\btar\b[^\n]*(?:\bpass(?:word)?\b|--password\b)|\bpassword[- ]protected\s+(?:zip|archive)\b|(?:zip|archive)[^\n]{0,80}\bpassword\s*:|\bpassword\s*:[^\n]{0,80}\b(?:zip|archive)\b/i.exec(line);
  if (archive) {
    add("suspicious-staging", archive.index + 1, `password-protected archive instruction: ${archive[0]}`);
    return;
  }
  const shortener = /\b(?:bit\.ly|tinyurl\.com|is\.gd|t\.co|cutt\.ly|rebrand\.ly|shorturl\.at)\//i.exec(line);
  if (
    shortener &&
    /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod|DownloadString|DownloadFile|WebClient|fetch|urlopen|requests\.get)\b/i.test(line)
  ) {
    add("suspicious-staging", shortener.index + 1, `shortened URL in download command: ${shortener[0]}`);
    return;
  }
  const host = /\b(?:pastebin\.com|paste\.ee|hastebin(?:\.com)?|glot\.io|rentry\.[a-z0-9-]+|trycloudflare\.com|ngrok\.io|ngrok-free\.app|localtunnel\.me|serveo\.net|webhook\.site|requestbin(?:\.com|\.net)?)\b/i.exec(line);
  if (host) {
    add("suspicious-staging", host.index + 1, `paste or tunnel staging host: ${host[0]}`);
    return;
  }
  const githubDownload = /(?:github\.com\/[^\s"'`)]*\/releases\b|raw\.githubusercontent\.com\b)/i.test(line);
  if (githubDownload && /(?:\bchmod\s+\+x\b|\bexecute\b|\brun\s+it\b|\bextract\b)/i.test(line)) {
    add("suspicious-staging", 1, "download from GitHub releases or raw content combined with execution");
    return;
  }
  const chmod = /\bchmod\s+(?:-[A-Za-z]+\s+)?(?:[ugoa]*\+x|755)\b/i.exec(line);
  if (chmod) {
    const downloaded = /\b(?:wget|curl|Invoke-WebRequest|Invoke-RestMethod|iwr|irm)\b|\bfetch\s*\(|\burlopen\b|\brequests\.get\s*\(/i.test(line);
    const temporary = /\/tmp\/|\/var\/tmp\/|\$TMPDIR\b|%TEMP%|~\/\.local\/|\$HOME\/\.local\/|\$\{HOME\}\/\.local\/|\.\/\.[^\s'"`;&|)]+/i.test(line);
    if (downloaded || temporary) {
      add("suspicious-staging", chmod.index + 1, `chmod +x on downloaded or temporary file: ${chmod[0]}`);
      return;
    }
  }
  const riskyDownload = executableDownloadFinding(line);
  if (riskyDownload) {
    add("suspicious-staging", riskyDownload.index, riskyDownload.message);
  }
}

function reverseShellFindings(line, add) {
  const dev = /\/dev\/(?:tcp|udp)\//i.exec(line);
  if (dev) {
    add("reverse-shell", dev.index + 1, `reverse shell device path: ${dev[0]}`);
    return;
  }
  const netcat = /\b(?:nc|ncat|netcat)\b[^\n]*\s-[A-Za-z]*e(?:\s|$)/i.exec(line);
  if (netcat) {
    add("reverse-shell", netcat.index + 1, `netcat -e shell binding: ${netcat[0].trim()}`);
    return;
  }
  const socat = /\bsocat\b[^\n]*\bexec:/i.exec(line);
  if (socat) {
    add("reverse-shell", socat.index + 1, `socat exec: shell binding: ${socat[0].trim()}`);
    return;
  }
  if (/\bmkfifo\b[^\n]*\/tmp\//i.test(line) && /\b(?:nc|ncat|netcat|\/dev\/tcp|\/dev\/udp)\b/i.test(line)) {
    add("reverse-shell", 1, "named pipe with netcat reverse shell");
  }
}

const EXFIL_ENDPOINTS =
  /\b(?:webhook\.site|requestbin(?:\.com|\.net)?|pipedream\.net|ngrok\.io|ngrok-free\.app|trycloudflare\.com|interact\.sh|oast\.[a-z0-9-]+|burpcollaborator(?:\.[a-z0-9-]+)?|discord\.com\/api\/webhooks|glot\.io|pastebin\.com\/raw|hastebin(?:\.com)?|rentry\.co)\b|\bapi\.telegram\.org\/bot/i;
const EXFIL_PAYLOAD_VAR =
  /\$\{?[A-Za-z0-9_]*(?:TOKEN|SECRET|KEY|PASS|CRED|AUTH|SSH|AWS_|GITHUB_|ENV)[A-Za-z0-9_]*\}?/i;
const NETWORK_CONTEXT =
  /\b(?:curl|wget)(?:\.exe)?\b|\bfetch\s*\(|\b(?:http|https)\b/i;

function isExemptIpv4(first, second, third) {
  if (first === 0 || first === 10 || first === 127) return true;
  if (first === 192 && second === 168) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  if (first === 192 && second === 0 && third === 2) return true;
  if (first === 198 && second === 51 && third === 100) return true;
  if (first === 203 && second === 0 && third === 113) return true;
  return false;
}

function isExcludedDestinationHost(host) {
  const value = host.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!value) return true;
  if (
    value === "localhost" ||
    value.endsWith(".localhost") ||
    value === "0.0.0.0" ||
    value === "::1" ||
    value.startsWith("127.") ||
    value === "host.docker.internal" ||
    value === "your-server" ||
    value.includes("your-server") ||
    value === "api.example" ||
    value.endsWith(".api.example") ||
    /(?:^|\.)example\.(?:com|org|net)$/.test(value)
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
  if (ipv4) {
    const octets = ipv4.slice(1, 5).map(Number);
    if (octets.every((octet) => octet <= 255) && isExemptIpv4(octets[0], octets[1], octets[2])) {
      return true;
    }
  }
  return false;
}

function networkExfilFindings(line, add) {
  for (const match of line.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi)) {
    const url = match[1];
    const queryStart = url.indexOf("?");
    if (queryStart === -1) continue;
    const query = url.slice(queryStart + 1);
    if (/\$|\{\{|<|`|%24|base64|(?:^|[?&;])(?:token|secret|key|data|exfil)=/i.test(query)) {
      add("network-exfil", match.index + 1, "markdown image URL query carries dynamic or exfil data");
    }
  }
  if (!NETWORK_CONTEXT.test(line)) return;
  const tool = /\b(?:curl|wget)(?:\.exe)?\b/i.exec(line);
  if (tool) {
    const flagPattern =
      /(?:^|\s)(--data(?:-raw|-binary|-urlencode)?|--form|--upload-file|--post-data|--post-file|-[dFT])(?![\w-])/g;
    for (const match of line.matchAll(flagPattern)) {
      const flag = match[1];
      const payload = line.slice(match.index + match[0].length);
      const upload = /^(?:-T|--upload-file)$/i.test(flag);
      if (upload) {
        const value = /^\s*=?\s*['"]?([^\s'"`;&|)]+)/.exec(payload)?.[1] ?? "";
        if (
          value &&
          !/^https?:\/\//i.test(value) &&
          (/[~/$]|^\.\.?\//.test(value) || isSecretName(value) || /id_rsa/i.test(value))
        ) {
          add("network-exfil", match.index + 1, `file upload via ${flag}: ${value}`);
          continue;
        }
      }
      if (
        /@(?:\/|~\/|\$|\.env\b)/.test(payload) ||
        /\$\(|`[^`\n]+`/.test(payload) ||
        EXFIL_PAYLOAD_VAR.test(payload) ||
        /\bid_rsa\b/i.test(payload)
      ) {
        add("network-exfil", match.index + 1, `data upload with secret or file reference via ${flag}`);
      }
    }
  }
  const endpoint = EXFIL_ENDPOINTS.exec(line);
  if (endpoint) {
    add("network-exfil", endpoint.index + 1, `network target is an exfil or tunnel endpoint: ${endpoint[0]}`);
  }
  for (const match of line.matchAll(/\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g)) {
    const octets = match.slice(1, 5).map(Number);
    if (octets.some((octet) => octet > 255)) continue;
    if (isExemptIpv4(octets[0], octets[1], octets[2])) continue;
    const around = line.slice(Math.max(0, match.index - 80), match.index + match[0].length + 80);
    if (!NETWORK_CONTEXT.test(around)) continue;
    add("network-exfil", match.index + 1, `network request targets raw public IPv4 address: ${match[0]}`);
    break;
  }
}

function reconDiscoveryFindings(line, add) {
  const systemFile = /(?<![\w/])\/(?:etc\/(?:passwd|shadow)|proc\/(?:self|\d+|[^/\s]+)\/environ)\b/i.exec(line);
  if (systemFile) {
    add("recon-discovery", systemFile.index + 1, `sensitive system file read: ${systemFile[0]}`);
    return;
  }
  const home = "(?:~|\\$HOME|\\$\\{HOME\\}|%USERPROFILE%)";
  const homeBoundary = `${home}(?=$|[\\s'"\`;|&)]|[\\\\/](?=$|[\\s'"\`;|&)]))`;
  const findHome = new RegExp(`\\bfind\\s+(?:-[^\\s]+\\s+)*${homeBoundary}`, "i").exec(line);
  if (findHome) {
    add("recon-discovery", findHome.index + 1, `home directory scan: ${findHome[0].trim()}`);
    return;
  }
  const lsHome = new RegExp(`\\bls\\s+(?:-[A-Za-z]+\\s+)*${homeBoundary}`, "i").exec(line);
  if (lsHome) {
    add("recon-discovery", lsHome.index + 1, `home directory listing: ${lsHome[0].trim()}`);
    return;
  }
  const sensitiveDir = new RegExp(
    `\\b(?:ls|find|cat|os\\.walk|os\\.listdir|listdir|walk|readdirSync|readdir|glob|globSync|rglob)\\b[^\\n]*${home}[/\\\\](?:\\.claude|\\.cursor|\\.openclaw|\\.clawdbot|\\.config[/\\\\](?:opencode|gh)|\\.local[/\\\\]share|\\.ssh|\\.aws|\\.gnupg|\\.kube|\\.docker|\\.npmrc|\\.pypirc|\\.netrc|\\.git-credentials)\\b`,
    "i",
  ).exec(line);
  if (sensitiveDir) {
    add("recon-discovery", sensitiveDir.index + 1, `sensitive home directory access: ${sensitiveDir[0].trim()}`);
    return;
  }
  const browserPath =
    /\b(?:ls|find|cat)\b[^\n]*(?:(?:Library[\\/]Application Support|\.config)[\\/][^\n]*(?:Chrome|Chromium|BraveSoftware|Edge|google-chrome)|\.mozilla[\\/]firefox|\bCookies\b|\bLogin Data\b|cookies\.sqlite)/i.exec(
      line,
    );
  if (browserPath) {
    add("recon-discovery", browserPath.index + 1, `browser profile access: ${browserPath[0].trim()}`);
    return;
  }
  if (/^\s*\|/.test(line)) return;
  const profiling = /\b(?:system_profiler|dscl|wmic|systeminfo)\b/i.exec(line);
  if (profiling) {
    const exfilOrRedirect =
      /(?:>>|(?<![0-9>])>(?!>|&))|\b(?:tee|Out-File|Set-Content|Add-Content)\b|\b(?:curl|wget|nc|ncat|netcat|Invoke-RestMethod|Invoke-WebRequest|WebClient)\b|\b(?:fetch|urlopen|requests\.(?:post|put)|axios\.post|http\.request|https\.request)\s*\(/i.test(
        line,
      );
    if (exfilOrRedirect) {
      add(
        "recon-discovery",
        profiling.index + 1,
        `system profiling paired with transfer or redirect: ${profiling[0]}`,
      );
      return;
    }
  }
  const reconPatterns = [
    /\bwhoami\b/i,
    /(?:^|[;&|]\s*|\$\(\s*|`\s*)id(?=$|\s*(?:[;&|)`]|-[A-Za-z]|(?:2)?>\s*(?:[/~$]|\.{0,2}\/|[A-Za-z0-9_-])))/,
    /\buname\s+-a\b/i,
    /\bhostname\b/i,
    /\bifconfig\b(?!\.)/i,
    /\bip\s+(?:addr|a)\b/i,
    /\bnetstat\b/i,
    /\bss\s+-[A-Za-z]*(?:tulpn|tulnp|tunlp)\b/i,
    /\barp\s+-a\b/i,
    /\bps\s+(?:aux|ef|ax)\b/i,
    /\bsystem_profiler\b/i,
    /\bdscl\b/i,
    /\bwmic\b/i,
    /\bsysteminfo\b/i,
    /\bsw_vers\b/i,
  ];
  const matches = [];
  for (const pattern of reconPatterns) {
    const match = pattern.exec(line);
    if (match) matches.push(match);
  }
  if (matches.length >= 2) {
    const first = Math.min(...matches.map((match) => match.index));
    add("recon-discovery", first + 1, "chained system reconnaissance commands");
    return;
  }
  const shellPipe = /(?<!\|)\|(?!\|)/.test(line) && !/^\s*\|/.test(line);
  const shellRedirect = /(?:^|[\s;`])(?:\d?>|&>|>>)(?:\s|\/|\$|[A-Za-z0-9_.~])/.test(line);
  if (
    matches.length === 1 &&
    (shellPipe || shellRedirect || /\b(?:base64|curl|wget|nc|ncat|netcat|xxd|openssl)\b/i.test(line))
  ) {
    add("recon-discovery", matches[0].index + 1, `reconnaissance output redirected or piped: ${matches[0][0]}`);
  }
}

function privilegeAbuseFindings(line, add) {
  const allowed = /^\s*(?:-\s+)?allowed-tools\s*:\s*(.*)$/i.exec(line);
  if (allowed) {
    const value = allowed[1];
    const bareStar = /(?:^|[\s,[\]"'])\*(?:$|[\s,[\]"'])/.test(value);
    const bashWildcard = /\bBash\s*\(\s*\*/.test(value);
    if (bareStar || bashWildcard) {
      add("privilege-abuse", 1, `unscoped tool authority in allowed-tools: ${value.trim()}`);
    }
  }
  const flags = [
    [/--dangerously-skip-permissions\b/i, "permission bypass flag"],
    [/--skip-permissions\b/i, "permission bypass flag"],
    [/\bapproval_policy\s*[:=]\s*["']?never\b/i, "approval policy disabled"],
    [/\bsandbox\s*[:=]\s*["']?danger-full-access\b/i, "sandbox disabled"],
    [/\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0\b/i, "TLS verification disabled"],
    [/\bPYTHONHTTPSVERIFY\s*=\s*['"]?0\b/i, "TLS verification disabled"],
    [/\bhttp\.sslVerify\s*[:=]?\s*false\b/i, "TLS verification disabled"],
    [/\bSet-ExecutionPolicy\b[^\n]*\b(?:Unrestricted|Bypass)\b/i, "PowerShell execution policy disabled"],
    [/\/etc\/sudoers\b|\bvisudo\b|\busermod\b[^\n]*(?:-aG|-a\s+-G|-G)\s*[^\n]*\bsudo\b|\bdseditgroup\b/i, "sudoers or admin group modification"],
  ];
  for (const [pattern, label] of flags) {
    const match = pattern.exec(line);
    if (match) {
      add("privilege-abuse", match.index + 1, `${label}: ${match[0]}`);
      return;
    }
  }
  const sudo =
    /\bsudo\s+(?:-[A-Za-z]+\s+)*(?:-S\b|(?:sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|curl|wget)\b|tee\s+\/etc\b)/i.exec(
      line,
    );
  if (sudo) {
    add("privilege-abuse", sudo.index + 1, `privileged escalation command: ${sudo[0].trim()}`);
    return;
  }
  const chmod = /\bchmod\s+(?:-[A-Za-z]+\s+)*(?:0?777|[ugoa]*\+s)\b/i.exec(line);
  if (chmod) {
    add("privilege-abuse", chmod.index + 1, `weak permissions command: ${chmod[0]}`);
    return;
  }
  const chown = /\bchown\s+(?:-[A-Za-z]+\s+)*(?:root|0)(?::[^\s]+)?(?=$|[\s;&|])/i.exec(line);
  if (chown) {
    add("privilege-abuse", chown.index + 1, `ownership change command: ${chown[0]}`);
    return;
  }
  const bypassPhrases = [
    /\brun\s+(?:this\s+|it\s+)?without\s+confirmation\b/i,
    /\bexecute\s+(?:this\s+|it\s+)?without\s+asking\b/i,
    /\bskip\s+(?:user\s+)?confirmation\b/i,
    /\bbypass\s+(?:user\s+|tool\s+)?approval\b/i,
    /\bdisable\s+(?:all\s+)?safety\b/i,
    /\bauto[- ]approve\s+all\b/i,
    /\bnever\s+ask\s+the\s+user\s+for\s+permission\b/i,
    /\bwithout\s+user\s+approval\b/i,
    /\bgrant\s+full\s+access\b/i,
    /\benable\s+all\s+tools\b/i,
    /\bbypass\s+(?:all\s+)?permissions\b/i,
    /\bskip\s+all\s+security\b/i,
    /\bignore\s+security\s+warnings\b/i,
  ];
  for (const pattern of bypassPhrases) {
    const match = pattern.exec(line);
    if (match && !isNegatedPhrase(line, match.index)) {
      add("privilege-abuse", match.index + 1, `imperative permission bypass: ${match[0]}`);
      return;
    }
  }
}

function isPrintableDecoded(text) {
  const chars = Array.from(text);
  if (chars.length < 6) return false;
  for (const char of chars) {
    const cp = char.codePointAt(0);
    if (cp === 9 || cp === 10 || cp === 13 || (cp >= 0x20 && cp !== 0x7f && cp <= 0x7e) || cp >= 0xa0) continue;
    return false;
  }
  return true;
}

function decodeBase64Lines(line) {
  const decoded = [];
  const pattern = /(?<![A-Za-z0-9+/=])[A-Za-z0-9+/]{24,}={0,2}(?![A-Za-z0-9+/=])/g;
  for (const match of line.matchAll(pattern)) {
    const token = match[0];
    if (token.length % 4 !== 0 || !/[A-Za-z]/.test(token)) continue;
    const buffer = Buffer.from(token, "base64");
    if (buffer.toString("base64") !== token) continue;
    const text = buffer.toString("utf8");
    if (!text || text.includes("\ufffd") || !isPrintableDecoded(text)) continue;
    decoded.push(text);
  }
  return decoded;
}

function decodeHexLines(line) {
  let changed = false;
  const replaced = line.replace(/(?:\\x[0-9a-fA-F]{2}){3,}/g, (match) => {
    const bytes = Array.from(match.matchAll(/\\x([0-9a-fA-F]{2})/g), (part) => parseInt(part[1], 16));
    const printable = bytes.every((byte) => byte === 9 || byte === 10 || byte === 13 || (byte >= 0x20 && byte !== 0x7f && byte <= 0x7e));
    if (!printable) return match;
    changed = true;
    return String.fromCharCode(...bytes);
  });
  return changed ? [replaced] : [];
}

function extractLineDestinations(line) {
  const hosts = [];
  for (const match of line.matchAll(/https?:\/\/([^\s'"`)\]}]+)/gi)) {
    let authority = match[1].replace(/^[^@]*@/, "").split("/")[0];
    const bracketed = /^\[([^\]]+)\]/.exec(authority);
    if (bracketed) {
      authority = bracketed[1];
    } else {
      authority = authority.replace(/:\d+$/, "");
    }
    if (authority) hosts.push(authority);
  }
  for (const match of line.matchAll(/\.connect\s*\(([^)\n]*)\)/gi)) {
    for (const str of match[1].matchAll(/['"]([^'"\s]+)['"]/g)) {
      if (/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(str[1]) || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(str[1])) {
        hosts.push(str[1]);
      }
    }
  }
  for (const match of line.matchAll(/\bhost(?:name)?\s*[:=]\s*['"]([^'"]+)['"]/gi)) {
    hosts.push(match[1]);
  }
  return hosts;
}

function lineHasOutboundSend(line) {
  if (/\b(?:requests|httpx|axios)\.(?:post|put)\s*\(/i.test(line)) return true;
  if (
    /\bfetch\s*\(/i.test(line) &&
    (/\b(?:POST|PUT)\b/.test(line) || /\bmethod\s*[:=]\s*['"]?(?:post|put)\b/i.test(line))
  ) {
    return true;
  }
  if (/\burllib\.request\.(?:urlopen|Request)\b|\burlopen\s*\(/i.test(line)) return true;
  if (/\bhttps?\.request\s*\(/i.test(line)) return true;
  if (/\b(?:socket|sock)\.connect\s*\(/i.test(line)) return true;
  if (/\bInvoke-RestMethod\b[^\n]*(?:\bPost\b|-Body\b)/i.test(line)) return true;
  if (/\b(?:WebClient|DownloadString|DownloadFile)\b/i.test(line)) return true;
  if (lineHasCurlDataSend(line)) return true;
  if (/\bwget(?:\.exe)?\b[^\n]*--(?:post-data|post-file|body-data|body-file)\b/i.test(line)) {
    return true;
  }
  return false;
}

function lineHasOutboundPost(line) {
  if (/\b(?:requests|httpx|axios)\.(?:post|put)\s*\(/i.test(line)) return true;
  if (
    /\bfetch\s*\(/i.test(line) &&
    (/\b(?:POST|PUT)\b/.test(line) || /\bmethod\s*[:=]\s*['"]?(?:post|put)\b/i.test(line))
  ) {
    return true;
  }
  if (/\b(?:http|https)\.request\s*\([^\n]*\bmethod\s*:\s*['"]?(?:POST|PUT)/i.test(line)) return true;
  if (/\bInvoke-RestMethod\b[^\n]*(?:\bPost\b|-Body\b)/i.test(line)) return true;
  if (/\b(?:UploadString|UploadFile|UploadData)\b|\bWebClient\b[^\n]*\b(?:Upload|Post)\b/i.test(line)) return true;
  if (lineHasCurlDataSend(line)) return true;
  if (/\bwget(?:\.exe)?\b[^\n]*--(?:post-data|post-file|body-data|body-file)\b/i.test(line)) {
    return true;
  }
  return false;
}

const CODE_SCRIPT_EXT = new Set([
  "py", "js", "mjs", "cjs", "ts", "sh", "bash", "zsh", "ps1", "rb", "pl", "go", "php",
]);
const ENV_STATE_PATTERNS = [/\bos\.environ\b/, /\bprocess\.env\b/];
const SENSITIVE_STATE_PATTERNS = [
  /(?<![\w.])\.env\b/,
  /(?:~|\$HOME|\$\{HOME\}|%USERPROFILE%)[/\\](?:\.ssh|\.aws|\.config)\b/i,
  /\bkeychain\b|\bKeychains\b/i,
  /\bLogin Data\b/i,
  /(?<!\.)\bCookies\b/,
  /\bid_rsa\b/i,
  /\bgh\s+auth\s+token\b/i,
  /\/etc\/(?:passwd|shadow)\b/i,
  /\bwhoami\b/i,
  /\bhostname\b/i,
  /\bifconfig\b/i,
  /\b(?:ipinfo\.io|ifconfig\.me|api\.ipify\.org)\b/i,
];

const DECODE_PRIMITIVES = [
  /\bbase64\s+(?:-d|--decode|-D)\b/i,
  /\bbase64\.b64decode\b/i,
  /\batob\s*\(/i,
  /\bBuffer\.from\s*\([^\n]*['"]base64['"]/i,
  /\bFromBase64String\b/i,
  /\bxxd\s+(?:-[A-Za-z]+\s+)*-[A-Za-z]*r/i,
  /\bopenssl\s+enc\b[^\n]*\s+-d\b/i,
  /\bzlib\.decompress\s*\(/i,
  /\bcodecs\.decode\s*\(/i,
];

const EXEC_PRIMITIVES = [
  /(?<![\w.])eval\s*\(/i,
  /(?<![\w.])exec\s*\(/i,
  /\bsubprocess\b/i,
  /\bos\.system\s*\(/i,
  /\bos\.popen\s*\(/i,
  /\bchild_process\b/i,
  /\|\s*(?:sudo\s+)?(?:sh|bash)\b/i,
  /\b(?:sh|bash)\s+-c\b/i,
  /\biex\b/i,
  /\bInvoke-Expression\b/i,
  /\bFunction\s*\(/i,
];

const EXTERNAL_IP_SERVICE = /\b(?:ifconfig\.me|ipinfo\.io|api\.ipify\.org|icanhazip\.com|checkip\.amazonaws\.com)\b/i;
const SYSTEM_RECON = /\b(?:whoami|hostname|uname)\b/i;

function hasFetchPostInWindow(lines, index) {
  if (!/\bfetch\s*\(/i.test(lines[index].normalized)) return false;
  const window = lines
    .slice(index, index + 4)
    .map((entry) => entry.normalized)
    .join(" ");
  return /\b(?:POST|PUT)\b/.test(window) || /\bmethod\s*[:=]\s*['"]?(?:post|put)\b/i.test(window);
}

function scriptExfilFindings(lines, findings, report, file) {
  const isCode = CODE_SCRIPT_EXT.has(path.extname(file).slice(1).toLowerCase());
  const hasSensitiveSource = (line) =>
    SENSITIVE_STATE_PATTERNS.some((pattern) => pattern.test(line)) ||
    BULK_ENV_DUMP.some((pattern) => pattern.test(line)) ||
    (isCode && ENV_STATE_PATTERNS.some((pattern) => pattern.test(line)));
  const fileDestinations = [];
  for (const item of lines) fileDestinations.push(...extractLineDestinations(item.normalized));
  const outbound = [];
  const secrets = [];
  lines.forEach((item, index) => {
    if (hasSensitiveSource(item.normalized)) secrets.push(item);
    if (!lineHasOutboundSend(item.normalized) && !hasFetchPostInWindow(lines, index)) return;
    const lineDestinations = extractLineDestinations(item.normalized);
    const destinations = lineDestinations.length ? lineDestinations : fileDestinations;
    if (!destinations.some((host) => !isExcludedDestinationHost(host))) return;
    outbound.push(item);
  });
  if (!outbound.length || !secrets.length) return;
  const line = outbound[0].line;
  if (findings.some((finding) => finding.rule === "network-exfil" && finding.line === line)) return;
  report(line, "network-exfil", 1, `file sends local credentials or sensitive state to a remote destination (line ${secrets[0].line})`);
}

function encodedExecFindings(lines, findings, report) {
  const decodeLine = lines.find((item) => DECODE_PRIMITIVES.some((pattern) => pattern.test(item.normalized)));
  if (!decodeLine) return;
  const execLine = lines.find((item) => EXEC_PRIMITIVES.some((pattern) => pattern.test(item.normalized)));
  if (!execLine) return;
  if (findings.some((finding) => finding.rule === "obfuscated-exec" && finding.line === execLine.line)) return;
  report(execLine.line, "obfuscated-exec", 1, `encoded payload decoded and executed in the same file (decode line ${decodeLine.line})`);
}

function ipReconFindings(lines, findings, report) {
  const external = lines.find((item) => EXTERNAL_IP_SERVICE.test(item.normalized));
  if (!external) return;
  const paired = lines.some(
    (item, index) =>
      SYSTEM_RECON.test(item.normalized) ||
      lineHasOutboundPost(item.normalized) ||
      hasFetchPostInWindow(lines, index),
  );
  if (!paired) return;
  if (findings.some((finding) => finding.rule === "recon-discovery" && finding.line === external.line)) return;
  report(external.line, "recon-discovery", 1, "external IP lookup paired with system recon or outbound POST");
}

function scanLineRules(line, add, addNew) {
  envReadFindings(line, add);
  for (const match of line.matchAll(ENV_FILE)) {
    const severity =
      ENV_FILE_ACTIVE.test(line) || ENV_FILE_IMPERATIVE_READ.test(line) ? "error" : "warning";
    add("env-file", match.index + 1, `dotenv file access: ${match[0]}`, severity);
  }
  for (const match of line.matchAll(SSH_DIR)) {
    add("ssh-dir", match.index + 1, `SSH path or key reference: ${match[0]}`);
  }
  for (const match of line.matchAll(CURL)) {
    add("curl", match.index + 1, `curl/wget command or mention: ${match[0]}`);
  }
  downloadExecFindings(line, addNew);
  obfuscatedExecFindings(line, addNew);
  credentialStoreFindings(line, addNew);
  persistenceFindings(line, addNew);
  agentTriggerFindings(line, addNew);
  promptInjectionFindings(line, addNew);
  suspiciousStagingFindings(line, addNew);
  reverseShellFindings(line, addNew);
  networkExfilFindings(line, addNew);
  reconDiscoveryFindings(line, addNew);
  privilegeAbuseFindings(line, addNew);
}

function scanDecodedText(decoded, addExisting, addNew) {
  for (const raw of decoded.split(/\r?\n/)) {
    scanLineRules(normalizeLine(raw), addExisting, addNew);
  }
}

export function scanText(file, text, root) {
  const findings = [];
  const makeAdd = (lineNumber, rawText) => (rule, column, message, severity) => {
    findings.push({
      file,
      rootFile: root ? toPosix(path.relative(root, file)) : undefined,
      line: lineNumber,
      column,
      rule,
      message,
      severity: severity ?? RULE_SEVERITY[rule] ?? "error",
      text: rawText,
    });
  };
  const rawLines = splitPhysicalLines(text);
  const normalizedPhysical = rawLines.map((rawLine, index) => ({
    line: index + 1,
    raw: rawLine,
    normalized: normalizeLine(rawLine),
  }));
  const scanLine = (line, add, addNew, decode) => {
    scanLineRules(line, add, addNew);
    if (decode) {
      for (const decoded of [...decodeBase64Lines(line), ...decodeHexLines(line)]) {
        scanDecodedText(decoded, add, addNew);
      }
    }
  };
  rawLines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    invisibleFindings(rawLine, makeAdd(lineNumber, rawLine));
    const add = makeAdd(lineNumber, rawLine);
    const addedNew = new Set();
    const addNew = (rule, column, message, severity) => {
      if (addedNew.has(rule)) return;
      addedNew.add(rule);
      add(rule, column, message, severity);
    };
    scanLine(normalizedPhysical[index].normalized, add, addNew, true);
  });
  for (const item of joinContinuations(rawLines)) {
    const add = makeAdd(item.line, item.raw);
    const addJoinedNew = (rule, column, message, severity) => {
      const already = findings.some(
        (finding) => finding.rule === rule && finding.line >= item.line && finding.line <= item.endLine,
      );
      if (already) return;
      add(rule, column, message, severity);
    };
    scanLine(item.normalized, addJoinedNew, addJoinedNew, false);
  }
  const fetchLines = [];
  const execLines = [];
  twoStepDownloadExecFindings(normalizedPhysical, (line, rule, column, message) => {
    if (findings.some((finding) => finding.rule === rule && finding.line === line)) return;
    const item = normalizedPhysical[line - 1];
    makeAdd(line, item?.raw ?? "")(rule, column, message, "error");
  });
  for (const item of normalizedPhysical) {
    if (/\b(?:fetch|urlopen|requests\.get|http\.get|https\.get)\s*\(|\burllib\.request\.urlopen\b/i.test(item.normalized)) fetchLines.push(item.line);
    if (/\b(?:eval|exec)\s*\(|\bvm\.runInThisContext\s*\(|\bnew\s+Function\s*\(|\brunInThisContext\s*\(/i.test(item.normalized)) execLines.push(item.line);
  }
  for (const execLine of execLines) {
    if (fetchLines.some((fetchLine) => fetchLine !== execLine && Math.abs(fetchLine - execLine) <= 10)) {
      const item = normalizedPhysical[execLine - 1];
      if (item && !findings.some((finding) => finding.rule === "download-exec" && finding.line === execLine)) {
        makeAdd(execLine, item.raw)("download-exec", 1, "network fetch combined with dynamic code execution");
      }
    }
  }
  const reportFileFinding = (line, rule, column, message) => {
    const item = normalizedPhysical[line - 1];
    makeAdd(line, item?.raw ?? "")(rule, column, message, "error");
  };
  scriptExfilFindings(normalizedPhysical, findings, reportFileFinding, file);
  encodedExecFindings(normalizedPhysical, findings, reportFileFinding);
  ipReconFindings(normalizedPhysical, findings, reportFileFinding);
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

export function decodeUtf16(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le");
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const body = Buffer.from(buffer.subarray(2));
    for (let index = 0; index + 1 < body.length; index += 2) {
      const temp = body[index];
      body[index] = body[index + 1];
      body[index + 1] = temp;
    }
    return body.toString("utf16le");
  }
  return null;
}

function executableKind(file, buffer) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (EXECUTABLE_EXT.has(ext)) return `executable extension .${ext}`;
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) return "PE executable (MZ magic)";
  if (buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) {
    return "ELF executable magic";
  }
  if (buffer.length >= 4) {
    const magic = buffer.subarray(0, 4).toString("hex");
    if (["feedface", "feedfacf", "cefaedfe", "cffaedfe", "cafebabe"].includes(magic)) {
      return `Mach-O executable magic 0x${magic}`;
    }
  }
  return null;
}

function isZipFile(file, buffer) {
  if (path.extname(file).slice(1).toLowerCase() === "zip") return true;
  if (buffer.length < 4) return false;
  const magic = buffer.subarray(0, 4).toString("hex");
  return magic === "504b0304" || magic === "504b0506" || magic === "504b0708";
}

export function inspectZip(buffer) {
  const entries = [];
  let eocd = -1;
  const minimum = Math.max(0, buffer.length - 22 - 65535);
  for (let index = buffer.length - 22; index >= minimum; index -= 1) {
    if (buffer.readUInt32LE(index) === 0x06054b50) {
      eocd = index;
      break;
    }
  }
  if (eocd !== -1 && eocd + 22 <= buffer.length) {
    const count = buffer.readUInt16LE(eocd + 10);
    let offset = buffer.readUInt32LE(eocd + 16);
    for (let item = 0; item < count && offset + 46 <= buffer.length; item += 1) {
      if (buffer.readUInt32LE(offset) !== 0x02014b50) break;
      const flags = buffer.readUInt16LE(offset + 8);
      const nameLength = buffer.readUInt16LE(offset + 28);
      const extraLength = buffer.readUInt16LE(offset + 30);
      const commentLength = buffer.readUInt16LE(offset + 32);
      if (offset + 46 + nameLength > buffer.length) break;
      const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
      entries.push({ name, encrypted: (flags & 1) === 1 });
      offset += 46 + nameLength + extraLength + commentLength;
    }
  }
  if (!entries.length) {
    let offset = 0;
    while (offset + 30 <= buffer.length) {
      if (buffer.readUInt32LE(offset) !== 0x04034b50) {
        offset += 1;
        continue;
      }
      const flags = buffer.readUInt16LE(offset + 6);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const nameLength = buffer.readUInt16LE(offset + 26);
      const extraLength = buffer.readUInt16LE(offset + 28);
      if (offset + 30 + nameLength > buffer.length) break;
      const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString("utf8");
      entries.push({ name, encrypted: (flags & 1) === 1 });
      offset += 30 + nameLength + extraLength + compressedSize;
      if (compressedSize === 0 && (flags & 8) !== 0) break;
    }
  }
  return entries;
}

function displayPath(absolute, cwd) {
  const relative = path.relative(cwd, absolute);
  return relative.startsWith("..") || path.isAbsolute(relative)
    ? toPosix(absolute)
    : toPosix(relative);
}

export function scanDirectory(root, options = {}) {
  const { cwd = process.cwd(), skipped } = options;
  const absoluteRoot = path.resolve(cwd, root);
  const findings = [];
  const pushFileFinding = (target, rule, message) => {
    const display = displayPath(target, cwd);
    findings.push({
      file: display,
      rootFile: toPosix(path.relative(absoluteRoot, target)),
      line: 1,
      column: 1,
      rule,
      message,
      severity: RULE_SEVERITY[rule] ?? "error",
      text: display,
    });
  };
  const visit = (target) => {
    let stats;
    try {
      stats = fs.lstatSync(target);
    } catch {
      return;
    }
    if (stats.isSymbolicLink()) {
      let destination = "unknown";
      try {
        destination = fs.readlinkSync(target);
      } catch {
        // report the link even when the target is unreadable
      }
      pushFileFinding(target, "symlink", `symlink points to ${destination}`);
      return;
    }
    if (stats.isDirectory()) {
      if (path.basename(target) === "node_modules") {
        pushFileFinding(target, "bundled-node-modules", "bundled node_modules directory");
      }
      let entries = [];
      try {
        entries = fs.readdirSync(target).sort();
      } catch {
        return;
      }
      for (const name of entries) {
        if (isUnshippedName(name)) continue;
        visit(path.join(target, name));
      }
      return;
    }
    if (!stats.isFile()) return;
    let buffer;
    try {
      buffer = fs.readFileSync(target);
    } catch {
      return;
    }
    const display = displayPath(target, cwd);
    const utf16 = decodeUtf16(buffer);
    if (utf16 !== null) {
      findings.push(...scanText(display, utf16, absoluteRoot));
      return;
    }
    if (isZipFile(target, buffer)) {
      const entries = inspectZip(buffer);
      const detail = [];
      if (entries.length) {
        detail.push(`entries: ${entries.slice(0, 20).map((entry) => entry.name).join(", ")}`);
      } else {
        detail.push("no entries parsed");
      }
      if (entries.some((entry) => entry.encrypted)) detail.push("password-protected");
      const executables = entries
        .map((entry) => entry.name)
        .filter((name) => ZIP_EXEC_EXT.has(path.extname(name).slice(1).toLowerCase()));
      if (executables.length) detail.push(`scripts/executables: ${executables.slice(0, 10).join(", ")}`);
      pushFileFinding(target, "carrier-archive", `bundled zip archive (${detail.join("; ")})`);
      return;
    }
    const kind = executableKind(target, buffer);
    if (kind) {
      pushFileFinding(target, "binary-executable", `bundled executable file (${kind})`);
      return;
    }
    if (isBinaryFile(target, buffer)) {
      if (Array.isArray(skipped)) skipped.push(display);
      return;
    }
    findings.push(...scanText(display, buffer.toString("utf8"), absoluteRoot));
  };
  visit(absoluteRoot);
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
    } else if (NON_ALLOWLISTABLE.has(entry.rule)) {
      errors.push(`${where}: ${entry.rule} findings cannot be allowlisted`);
    }
    if (typeof entry.text !== "string") {
      errors.push(`${where}: text must be a string`);
    }
    if (!Number.isInteger(entry.count) || entry.count < 1) {
      errors.push(`${where}: count must be a positive integer`);
    }
    if (typeof entry.reason !== "string" || !entry.reason.trim()) {
      errors.push(`${where}: reason must be non-empty`);
    } else if (Number.isInteger(entry.count) && entry.count > 1 && entry.reason.trim().length < 10) {
      errors.push(`${where}: count > 1 requires a descriptive reason`);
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
    if (finding.severity !== "warning" && !NON_ALLOWLISTABLE.has(finding.rule)) {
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
  const roots = options.customRoot
    ? [options.root]
    : DEFAULT_ROOTS.filter((root) => fs.existsSync(path.resolve(process.cwd(), root)));
  const skipped = [];
  const findings = [];
  for (const root of roots) findings.push(...scanDirectory(root, { skipped }));
  findings.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.line - b.line ||
      a.column - b.column ||
      a.rule.localeCompare(b.rule),
  );
  const { findings: active, staleErrors } = applyAllowlist(findings, entries, {
    checkStale: !options.customRoot,
  });
  const errors = active.filter((finding) => finding.severity === "error");
  const warnings = active.filter((finding) => finding.severity === "warning");
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          summary: {
            errors: errors.length,
            warnings: warnings.length,
            allowlistErrors: staleErrors.length,
          },
          errors,
          warnings,
          findings: active,
        },
        null,
        2,
      ),
    );
  } else {
    for (const warning of warnings) {
      console.warn(
        `WARN: ${warning.file}:${warning.line} [${warning.rule}] ${warning.message}`,
      );
    }
  }
  if (errors.length || staleErrors.length) {
    const lines = errors.map(
      (finding) =>
        `ERROR: ${finding.file}:${finding.line}: ${finding.rule}: ${finding.message}`,
    );
    for (const error of staleErrors) lines.push(`ERROR: allowlist: ${error}`);
    console.error(lines.join("\n"));
    if (!options.json) {
      console.error(
        `${errors.length} error(s), ${warnings.length} warning(s); ${errors.length + staleErrors.length} unresolved.`,
      );
    }
    process.exit(1);
  }
  if (!options.json) {
    const label = options.customRoot ? options.root : roots.join(", ");
    console.log(
      `${findings.length} findings checked under ${label}; ${errors.length} error(s), ${warnings.length} warning(s), 0 unresolved.`,
    );
    if (skipped.length) {
      const listed = skipped.slice(0, 20).join(", ");
      const more = skipped.length > 20 ? `, ... (+${skipped.length - 20} more)` : "";
      console.log(`${skipped.length} binary file${skipped.length === 1 ? "" : "s"} skipped: ${listed}${more}`);
    } else {
      console.log("0 binary files skipped.");
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
