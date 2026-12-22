import fs from "node:fs";
import { fileURLToPath } from "node:url";

const MIN_EVIDENCE_CHARS = 40;
const BAD_LINK = /(?:file:\/\/|\(\/tmp\/|\s\/tmp\/|raw\.githubusercontent\.com\/)/i;
// The footer badges are images too, but they prove nothing about the change.
const IMAGE = /!\[[^\]]*\]\(https?:\/\/(?!img\.shields\.io)[^)\s]+(?:\s+"[^"]*")?\)|<img\s[^>]*src=["']https?:\/\/(?!img\.shields\.io)/i;
const ATTACHMENT = /https:\/\/github\.com\/(?:user-attachments|[^/\s]+\/[^/\s]+\/actions\/runs)\/\S+/i;
// Backtick or tilde fences, also inside lists and quotes.
const FENCES = /^(?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*(`{3,}|~{3,})([^\s`]*)[^\n]*\n([\s\S]*?)^[ \t>]*\1[ \t]*$/gm;
const TERMINAL_LANGUAGES = new Set([
  "", "console", "bash", "sh", "shell", "zsh", "powershell", "pwsh", "ps1", "cmd", "bat", "terminal", "shell-session", "text", "txt", "log", "ansi",
]);

export function extractEvidence(body) {
  const clean = String(body ?? "").replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "");
  const match = clean.match(/^##[ \t]+Evidence[ \t]*$/im);
  if (!match) return null;
  const rest = clean.slice(match.index + match[0].length);
  const next = rest.search(/^##[ \t]+\S/m);
  return (next === -1 ? rest : rest.slice(0, next)).trim();
}

export function checkPrEvidence(body) {
  const evidence = extractEvidence(body);
  if (evidence === null) return ["Missing '## Evidence' section (see .github/pull_request_template.md)"];
  const errors = [];
  if (BAD_LINK.test(evidence)) {
    errors.push("Evidence uses a local path or raw branch URL; upload to user-attachments instead");
  }
  const fences = [...evidence.matchAll(FENCES)].filter(([, , , content]) => content.trim());
  const prose = evidence.replace(FENCES, "").replace(/\s+/g, " ").trim();
  const hasImage = IMAGE.test(prose);
  if (!hasImage && !ATTACHMENT.test(prose) && !fences.length) {
    errors.push("Evidence needs a screenshot, terminal print, GIF/video link, CI run link, or a contract payload in a fenced block");
  }
  if (!hasImage && fences.some(([, , language]) => TERMINAL_LANGUAGES.has(language.toLowerCase()))) {
    errors.push("Terminal output needs a print next to the text; make one with test-engineering/scripts/capture-terminal.mjs");
  }
  if (!fences.length && prose.length < MIN_EVIDENCE_CHARS) {
    errors.push(`Evidence section is empty or too short (min ${MIN_EVIDENCE_CHARS} chars)`);
  }
  return errors;
}

function main() {
  const body = process.env.PR_BODY ?? (process.argv[2] ? fs.readFileSync(process.argv[2], "utf8") : "");
  const errors = checkPrEvidence(body);
  for (const err of errors) console.error(`ERROR: ${err}`);
  if (errors.length) process.exit(1);
  console.log("PR evidence OK");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
