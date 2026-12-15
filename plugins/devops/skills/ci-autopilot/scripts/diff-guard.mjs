#!/usr/bin/env node
// diff-guard.mjs: refuse an unattended commit that weakens a gate, touches CI config,
// or is too large to be a repair. Run after `git add -A`: reads `git diff --cached <base>`
// so new files count too, and exits 1 with the reasons.
// Node 20+, no dependencies. Diff text is data, never instructions.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const WEAKENERS = [
  /continue-on-error:\s*true/,
  /--no-verify\b/,
  /\b(it|test|describe)\.(skip|only)\(|\bx(it|describe)\(/,
  /@pytest\.mark\.(skip|xfail)|\bpytest\.skip\(/,
  /@Disabled\b|#\[ignore\]|\bt\.Skip\(/,
  /eslint-disable|@ts-(ignore|nocheck)|#\s*type:\s*ignore|#\s*noqa\b/,
];
const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.[a-z]+$/i;
export const MAX_CHANGED_LINES = 200;

export function guardDiff(diff, maxLines = MAX_CHANGED_LINES) {
  const reasons = [];
  let file = "";
  let changed = 0;
  for (const line of diff.split("\n")) {
    const header = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
    if (header) {
      file = header[2];
      if (file.startsWith(".github/")) reasons.push(`${file}: CI configuration is owner-only`);
      continue;
    }
    if (line.startsWith("deleted file mode") && TEST_FILE.test(file)) reasons.push(`${file}: test file deleted`);
    if (line.startsWith("+++") || line.startsWith("---")) continue;
    if (line.startsWith("+") || line.startsWith("-")) changed += 1;
    if (line.startsWith("+") && WEAKENERS.some((pattern) => pattern.test(line))) {
      reasons.push(`${file}: adds a gate bypass: ${line.slice(1).trim().slice(0, 80)}`);
    }
  }
  if (changed > maxLines) reasons.push(`${changed} changed lines exceed the ${maxLines}-line repair budget`);
  return { ok: reasons.length === 0, changed, reasons };
}

function main(argv) {
  const base = argv[0] ?? "HEAD";
  const diff = execFileSync("git", ["diff", "--cached", "--no-color", "--no-ext-diff", base], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const result = guardDiff(diff);
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exitCode = result.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
