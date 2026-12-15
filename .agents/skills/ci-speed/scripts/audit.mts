// `audit`: static clues in workflow files, each mapped to a row of causes.md. No network.
// Prints file, line, row and a fixed message, never the line's text (it can hold secrets).
import fs from "node:fs";
import path from "node:path";
import { die } from "./stats.mts";

export type Clue = { file: string; line: number; row: number; clue: string };

const indent = (s: string): number => s.length - s.trimStart().length;
const isCode = (s: string): boolean => s.trim() !== "" && !s.trim().startsWith("#");

// Line ranges [start, end) of the children of a key, by indentation.
function block(lines: string[], start: number): number {
  const base = indent(lines[start]);
  let i = start + 1;
  while (i < lines.length && (!isCode(lines[i]) || indent(lines[i]) > base)) i++;
  return i;
}

function stepClues(lines: string[], s: number, e: number, add: (i: number, row: number, clue: string) => void): void {
  const text = lines.slice(s, e).join("\n");
  const setup = /uses:\s*actions\/setup-(node|python|java|go)@/.exec(text);
  if (setup && setup[1] === "go" && /^\s*cache:\s*false\b/m.test(text)) add(s, 22, "setup-go cache turned off");
  else if (setup && setup[1] !== "go" && !/^\s*cache:/m.test(text)) {
    add(s, 22, `setup-${setup[1]} without a cache input${setup[1] === "node" ? " (auto only when package.json packageManager names npm)" : ""}`);
  }
  const docker = /docker\/build-push-action@|docker (buildx )?build\b/.test(text);
  if (docker && !/cache-from/.test(text)) add(s, 23, "Docker build without cache-from");
  for (let i = s; i < e; i++) {
    const l = lines[i];
    if (!isCode(l)) continue;
    if (/^\s*fetch-depth:\s*['"]?0['"]?\s*$/.test(l)) add(i, 9, "checkout fetches full history (fetch-depth: 0)");
    if (/\b(cargo|go) install\b/.test(l)) add(i, 10, "tool compiled on every run; a prebuilt release may exist");
    if (/^\s*continue-on-error:\s*true\b/.test(l) || /\|\|\s*true\b/.test(l)) add(i, 16, "failure hidden (continue-on-error or || true)");
  }
}

function jobClues(lines: string[], s: number, e: number, add: (i: number, row: number, clue: string) => void): void {
  const own = indent(lines[s]) + 2;
  const keys = lines.slice(s + 1, e).filter((l) => isCode(l) && indent(l) === own).map((l) => l.trim());
  const reusable = keys.some((k) => k.startsWith("uses:"));
  if (!reusable && !keys.some((k) => k.startsWith("timeout-minutes:"))) add(s, 24, "job without timeout-minutes (default 360)");
  const code = lines.slice(s, e).map((l, i) => [l, s + i] as const).filter(([l]) => isCode(l));
  const bun = code.find(([l]) => /uses:\s*oven-sh\/setup-bun@/.test(l));
  if (bun && !code.some(([l]) => /\.bun\/install\/cache/.test(l))) add(bun[1], 22, "setup-bun has no cache input and nothing caches ~/.bun/install/cache");
  const builds = code.filter(([l]) => /docker\/build-push-action@|docker (buildx )?build\b/.test(l));
  if (builds.length > 1 && !code.some(([l]) => /^\s*(-\s+)?if:/.test(l))) add(builds[0][1], 28, `${builds.length} image builds in one job, none gated on what changed`);
  for (let i = s + 1; i < e; i++) {
    if (/^\s*max-parallel:/.test(lines[i])) add(i, 19, "matrix max-parallel caps concurrent jobs");
    if (!/^\s*steps:\s*$/.test(lines[i])) continue;
    const end = block(lines, i);
    let j = i + 1;
    while (j < end) {
      if (!/^\s*-\s/.test(lines[j])) { j++; continue; }
      const stepIndent = indent(lines[j]);
      let k = j + 1;
      while (k < end && (!isCode(lines[k]) || indent(lines[k]) > stepIndent)) k++;
      stepClues(lines, j, k, add);
      j = k;
    }
    i = end - 1;
  }
}

export function auditText(file: string, text: string): Clue[] {
  const lines = text.split(/\r?\n/);
  const out: Clue[] = [];
  const add = (i: number, row: number, clue: string) => out.push({ file, line: i + 1, row, clue });
  const jobsAt = lines.findIndex((l) => /^jobs:\s*$/.test(l));
  const head = jobsAt < 0 ? lines : lines.slice(0, jobsAt);
  const onAt = head.findIndex((l) => /^["']?(on|true)["']?:/.test(l));
  if (onAt >= 0) {
    const on = head.slice(onAt, block(head, onAt)).join("\n");
    const onCode = on.split("\n").filter(isCode).map((l) => l.replace(/\s#.*$/, ""));
    const pr = onCode.some((l) => /\bpull_request(_target)?\b/.test(l));
    if (pr && !head.some((l) => /^concurrency:/.test(l))) add(onAt, 7, "pull_request workflow without a concurrency group");
    if (pr) head.forEach((l, i) => i > onAt && /^\s+paths(-ignore)?:/.test(l) && add(i, 20, "paths filter: a required check would stay pending (review only)"));
    const push = onCode.some((l) => /\bpush\b/.test(l));
    const scan = lines.some((l) => isCode(l) && /gitleaks|trufflehog|security-scan/i.test(l));
    if (push && scan && !head.some((l) => /^concurrency:/.test(l))) add(onAt, 27, "push-triggered secret scan without a concurrency group: a newer push's scan covers the older one");
  }
  if (jobsAt < 0) return out;
  const jobs = block(lines, jobsAt);
  for (let i = jobsAt + 1; i < jobs; i++) {
    if (!isCode(lines[i]) || indent(lines[i]) !== 2) continue;
    const e = block(lines, i);
    jobClues(lines, i, e, add);
    i = e - 1;
  }
  return out;
}

export function cmdAudit(a: { dir: string; json?: boolean }): void {
  if (!fs.existsSync(a.dir) || !fs.statSync(a.dir).isDirectory()) die(`no workflow folder at ${a.dir}`);
  const files = fs.readdirSync(a.dir).filter((f) => /\.ya?ml$/.test(f)).sort();
  const clues = files.flatMap((f) => auditText(path.join(a.dir, f), fs.readFileSync(path.join(a.dir, f), "utf8")));
  if (a.json) {
    console.log(JSON.stringify(clues));
    return;
  }
  for (const c of clues) console.log(`${c.file}:${c.line}  row ${c.row}  ${c.clue}`);
  console.log(`${clues.length} clues, not causes: confirm each row in causes.md with split numbers before a fix`);
}
