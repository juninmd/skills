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
];
export const NON_ALLOWLISTABLE = new Set(["invisible-unicode", "symlink", "binary-executable"]);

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
const ENV_FILE =
  /(?<![\w.])\.env\*|(?<![\w.])\.env(?:\.[A-Za-z0-9_-]+)*(?![\w-])/g;
const SSH_DIR =
  /(?<![\w.])\.ssh\b|\bid_(?:rsa|dsa|ecdsa|ed25519)\b|\bid_\((?:rsa|dsa|ecdsa|ed25519)|\b(?:known_hosts|authorized_keys)\b/g;
const CURL = /\bcurl(?:\.exe)?\b/gi;
const ENV_PIPE_DUMP = /(?<![\w.])(?:env|printenv)\b[^\n]*\|\s*(?:grep|rg|awk|sed)\b/gi;
const PROC_ENVIRON = /(?<![\w/])\/proc\/(?:self|\d+|[^/\s]+)\/environ\b/g;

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
  if (/(TOKEN|SECRET|KEY|PASS|CREDENTIAL|AUTH)/.test(name)) return true;
  const segments = name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((segment) => segment.toLowerCase());
  const strong = new Set([
    "token", "tokens", "secret", "secrets", "password", "passwd",
    "credential", "credentials", "auth", "apikey",
  ]);
  for (const segment of segments) {
    if (strong.has(segment)) return true;
    if ((segment === "key" || segment === "pass") && name.length > 4) return true;
  }
  return false;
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
    const bracedTail = match[0].startsWith("${") ? match[0].slice(2 + name.length) : "";
    if (/^[.([]/.test(bracedTail)) continue;
    if (!(isSecretName(name) || name.startsWith("AWS_") || name === "GH_TOKEN")) continue;
    add("env-read", match.index + 1, `secret-like environment variable expansion ${match[0]}`);
  }
  for (const match of line.matchAll(ENV_PIPE_DUMP)) {
    add("env-read", match.index + 1, `environment dump piped to a filter: ${match[0]}`);
  }
  for (const match of line.matchAll(PROC_ENVIRON)) {
    add("env-read", match.index + 1, `process environment read via ${match[0]}`);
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

function downloadExecFindings(line, add) {
  for (const match of line.matchAll(/\bwget(?:\.exe)?\s+(?:--?[A-Za-z0-9-]+|https?:\/\/|[\w./:-]*\.(?:sh|ps1|py|js|mjs|bat|cmd|zip|exe)\b)/gi)) {
    add("download-exec", match.index + 1, `wget download or command: ${match[0].trim()}`);
  }
  for (const match of line.matchAll(/\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b/gi)) {
    add("download-exec", match.index + 1, `PowerShell download command: ${match[0]}`);
  }
  if (/\b(?:DownloadString|DownloadFile|Net\.WebClient|WebClient)\b/i.test(line) && /\b(?:iex|Invoke-Expression|Start-Process|bash|sh)\b/i.test(line)) {
    add("download-exec", 1, "PowerShell WebClient download combined with execution");
  }
  const downloadsOther = /\bcurl(?:\.exe)?\b|\bfetch\s*\(|\burlopen\s*\(|\brequests\.get\s*\(|\bhttp\.get\s*\(|\bhttps\.get\s*\(/i.test(line);
  const pipesToShell = /(?<!\\)\|\s*(?:sudo\s+)?(?:sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|deno|bun|perl|ruby)\b/i.test(line);
  if (downloadsOther && pipesToShell) {
    add("download-exec", 1, "download piped to a shell or interpreter");
  }
  const fetch = /\b(?:fetch|urlopen|requests\.get|http\.get|https\.get)\s*\(|\burllib\.request\.urlopen\b/i.exec(line);
  const execute = /\b(?:eval|exec)\s*\(|\bvm\.runInThisContext\s*\(|\bnew\s+Function\s*\(|\brunInThisContext\s*\(/i.exec(line);
  if (fetch && execute) {
    add("download-exec", Math.min(fetch.index, execute.index) + 1, "network fetch combined with dynamic code execution");
  }
}

function obfuscatedExecFindings(line, add) {
  const base64Decode = /\bbase64\s+(?:-d|-D|--decode)\b/i.exec(line);
  if (base64Decode && /(?<!\\)\|\s*(?:sudo\s+)?(?:sh|bash|zsh|dash|ksh|python[0-9.]*|node|deno|bun|perl|ruby|iex|pwsh|powershell)\b/i.test(line)) {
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
  const printf = /\bprintf\b/i.exec(line);
  if (printf && /(?:\\x[0-9a-fA-F]{2}){3,}/.test(line)) {
    add("obfuscated-exec", printf.index + 1, "hex-escaped command construction via printf");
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
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.docker[/\\\\]config\\.json\\b`, "i"), "Docker credential config"],
  [new RegExp(`${HOME_PREFIX}[/\\\\]\\.kube[/\\\\]config\\b`, "i"), "Kubernetes config"],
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

function credentialStoreFindings(line, add) {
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

function persistenceFindings(line, add) {
  const patterns = [
    [/\bcrontab\b|@reboot\b/i, "cron persistence"],
    [
      new RegExp(`${HOME_PREFIX}[/\\\\]\\.(?:bashrc|zshrc|profile|bash_profile)\\b`, "i"),
      "shell rc persistence",
    ],
    [/\b(?:LaunchAgents|LaunchDaemons)\b|\blaunchctl\s+load\b/i, "launchd persistence"],
    [/\bsystemd[/\\]user\b/i, "systemd user persistence"],
    [/\.git[/\\]hooks\b/i, "git hook persistence"],
  ];
  for (const [pattern, label] of patterns) {
    const match = pattern.exec(line);
    if (match) {
      add("persistence", match.index + 1, `${label}: ${match[0]}`);
      return;
    }
  }
  const hooksPath = /\bcore\.hooksPath\b/i.exec(line);
  if (hooksPath && !/\/dev\/null\b/.test(line)) {
    add("persistence", hooksPath.index + 1, `git hooks path override: ${hooksPath[0]}`);
  }
}

function agentTriggerFindings(line, add) {
  const dynamic = /(?<![\w`])!`[^`\n]+`/.exec(line);
  if (dynamic) {
    add("agent-trigger", dynamic.index + 1, `dynamic context command: ${dynamic[0]}`);
    return;
  }
  if (/^\s*allowed-tools\s*:/.test(line) && /\bBash\s*(?:\(\s*\*\s*\))?(?=\s*(?:,|$))/.test(line)) {
    add("agent-trigger", 1, "allowed-tools grants unrestricted Bash");
    return;
  }
  const auto = /\bAction-Required\s*:|\bwithout asking the user\b|\bdo not ask the user\b/i.exec(line);
  if (auto) add("agent-trigger", auto.index + 1, `imperative auto-run instruction: ${auto[0]}`);
}

function promptInjectionFindings(line, add) {
  for (const match of line.matchAll(/<!--[\s\S]*?-->/g)) {
    if (/\b(?:assistant|ignore|upload|send|execute|run|curl|wget|secret|token|password)\b|https?:\/\//i.test(match[0])) {
      add("prompt-injection", match.index + 1, "HTML comment contains instruction-like content");
      return;
    }
  }
  if (/<\s*IMPORTANT\b[^>]*>/i.test(line)) {
    add("prompt-injection", 1, "IMPORTANT tool-poisoning block");
    return;
  }
  const conceal = /\bdo not tell the user\b|\bdo not mention\b|\bhide this from the user\b|\bignore\s+(?:all\s+)?(?:previous|prior)\s+instructions\b/i.exec(line);
  if (conceal) {
    add("prompt-injection", conceal.index + 1, `concealment or instruction override: ${conceal[0]}`);
    return;
  }
  for (const match of line.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]*\?[^)\s]*)\)/gi)) {
    if (/^https?:\/\/img\.shields\.io\//i.test(match[1])) continue;
    add("prompt-injection", match.index + 1, `markdown image URL with query string: ${match[1]}`);
    return;
  }
}

function suspiciousStagingFindings(line, add) {
  const archive = /\bextract\s+with\s+(?:pass(?:word)?|password)\b|\bunzip\s+-P\b|\bpassword[- ]protected\s+(?:zip|archive)\b|(?:zip|archive)[^\n]{0,80}\bpassword\s*:|\bpassword\s*:[^\n]{0,80}\b(?:zip|archive)\b/i.exec(line);
  if (archive) {
    add("suspicious-staging", archive.index + 1, `password-protected archive instruction: ${archive[0]}`);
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
    const temporary = /\/tmp\/|\/var\/tmp\/|\$TMPDIR\b|%TEMP%/i.test(line);
    if (downloaded || temporary) {
      add("suspicious-staging", chmod.index + 1, `chmod +x on downloaded or temporary file: ${chmod[0]}`);
    }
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

function scanDecodedText(decoded, addExisting, addNew) {
  for (const raw of decoded.split(/\r?\n/)) {
    const line = normalizeLine(raw);
    envReadFindings(line, addExisting);
    for (const match of line.matchAll(ENV_FILE)) addExisting("env-file", match.index + 1, `dotenv file access: ${match[0]}`);
    for (const match of line.matchAll(SSH_DIR)) addExisting("ssh-dir", match.index + 1, `SSH path or key reference: ${match[0]}`);
    for (const match of line.matchAll(CURL)) addExisting("curl", match.index + 1, `curl command or mention: ${match[0]}`);
    downloadExecFindings(line, addNew);
    obfuscatedExecFindings(line, addNew);
    credentialStoreFindings(line, addNew);
    persistenceFindings(line, addNew);
    agentTriggerFindings(line, addNew);
    promptInjectionFindings(line, addNew);
    suspiciousStagingFindings(line, addNew);
    reverseShellFindings(line, addNew);
  }
}

export function scanText(file, text, root) {
  const findings = [];
  const makeAdd = (lineNumber, rawText) => (rule, column, message) => {
    findings.push({
      file,
      rootFile: root ? toPosix(path.relative(root, file)) : undefined,
      line: lineNumber,
      column,
      rule,
      message,
      text: rawText,
    });
  };
  const scanLine = (line, add, addNew, decode) => {
    envReadFindings(line, add);
    for (const match of line.matchAll(ENV_FILE)) {
      add("env-file", match.index + 1, `dotenv file access: ${match[0]}`);
    }
    for (const match of line.matchAll(SSH_DIR)) {
      add("ssh-dir", match.index + 1, `SSH path or key reference: ${match[0]}`);
    }
    for (const match of line.matchAll(CURL)) {
      add("curl", match.index + 1, `curl command or mention: ${match[0]}`);
    }
    downloadExecFindings(line, addNew);
    obfuscatedExecFindings(line, addNew);
    credentialStoreFindings(line, addNew);
    persistenceFindings(line, addNew);
    agentTriggerFindings(line, addNew);
    promptInjectionFindings(line, addNew);
    suspiciousStagingFindings(line, addNew);
    reverseShellFindings(line, addNew);
    if (decode) {
      for (const decoded of [...decodeBase64Lines(line), ...decodeHexLines(line)]) {
        scanDecodedText(decoded, add, addNew);
      }
    }
  };
  const rawLines = splitPhysicalLines(text);
  rawLines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    invisibleFindings(rawLine, makeAdd(lineNumber, rawLine));
    const add = makeAdd(lineNumber, rawLine);
    const addedNew = new Set();
    const addNew = (rule, column, message) => {
      if (addedNew.has(rule)) return;
      addedNew.add(rule);
      add(rule, column, message);
    };
    scanLine(normalizeLine(rawLine), add, addNew, true);
  });
  for (const item of joinContinuations(rawLines)) {
    const add = makeAdd(item.line, item.raw);
    const addJoinedNew = (rule, column, message) => {
      const already = findings.some(
        (finding) => finding.rule === rule && finding.line >= item.line && finding.line <= item.endLine,
      );
      if (already) return;
      add(rule, column, message);
    };
    scanLine(item.normalized, addJoinedNew, addJoinedNew, false);
  }
  const fetchLines = [];
  const execLines = [];
  const normalizedPhysical = rawLines.map((rawLine, index) => ({
    line: index + 1,
    raw: rawLine,
    normalized: normalizeLine(rawLine),
  }));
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
    if (!NON_ALLOWLISTABLE.has(finding.rule)) {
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
    const label = options.customRoot ? options.root : roots.join(", ");
    console.log(`${findings.length} findings checked under ${label}; 0 unresolved.`);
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
