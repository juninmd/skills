#!/usr/bin/env node
// Derive the audits a candidate must pass from its full diff against the merge base, and flag
// regression signals visible in the diff itself. It plans and flags; it never proves an audit passed.
// Usage: node audit-plan.mjs [--base <ref>] [--json]   (default: origin/HEAD, then main/master)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MAX_BUFFER = 64 * 1024 * 1024;
const SHOWN_PATHS = 3;

const DOC = /(^|\/)(docs?)\/|\.(md|mdx|rst|adoc)$/i;
const TEST = /(^|\/)(tests?|__tests__|spec|e2e)\/|[._-](test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$/i;
const SECRET_FILE = /(^|\/)(\.env(\.(?!example|sample|template)[^/]+)?|id_(rsa|dsa|ecdsa|ed25519)|[^/]+\.(pem|key|p12|pfx))$/i;

// Ordered audit catalogue: owner skill and the evidence that closes the ledger row.
export const AUDITS = [
  { id: "contracts", owner: "code-review (regression-review: Contracts)", evidence: "base vs head contract diff from a tool, every consumer listed, expand/migrate/contract step named",
    match: /openapi|swagger|\.(proto|graphql|gql|avsc)$|schema[^/]*\.json$|(^|\/)(api|routes?|controllers?|handlers?|cli|bin|events?)\/|(^|\/)(package\.json|pyproject\.toml|Cargo\.toml|go\.mod)$|\.env\.(example|sample|template)$|^(packages\/[^/]+\/)?(src\/)?(index\.[cm]?[jt]s|lib\.rs|[^/]+\/__init__\.py)$/i },
  { id: "migrations", owner: "data-engineering", evidence: "up, down, up on a disposable database; lock and backfill plan; EXPLAIN for changed hot queries",
    match: /(^|\/)(migrations?|alembic|db\/migrate)\/|\.sql$|schema\.prisma$/i },
  { id: "dependencies", owner: "security-ops (supply-chain) + code-review (compatibility)", evidence: "lockfile integrity and lock inventory, known CVEs, advisory and provenance scan, old-to-new changelog read",
    match: /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|poetry\.lock|uv\.lock|Pipfile\.lock|requirements[^/]*\.txt|Cargo\.lock|go\.sum|Gemfile\.lock|composer\.lock|packages\.lock\.json)$/i },
  { id: "security", owner: "security-ops", evidence: "authorization per resource and IDOR, SSRF, CORS, security headers, webhook signature and anti-replay, rate limit, SQLi and XSS, upload validation, secrets in frontend, logs or git; trust-boundary review of changed paths, secrets scan",
    match: /auth|login|session|secret|crypt|permission|polic(y|ies)|rbac|acl|oauth|jwt|passw|cors|csrf|sanitiz|middleware|upload|multipart|multer/i },
  { id: "ci-infra", owner: "security-ops + cloud-devops", evidence: "workflow lint, permissions diff, plan or dry-run output, rollback note",
    match: /(^|\/)\.github\/workflows\/|\.gitlab-ci|Jenkinsfile|(^|\/)Dockerfile|docker-compose|compose\.ya?ml$|(^|\/)(helm|charts|k8s|kustomize|deploy|infra|terraform)\/|\.tf$/i },
  { id: "ui", owner: "frontend-ui-audit", evidence: "captures per pr-evidence; app-tour GIF for a new or changed user-facing feature; keyboard, screen reader and contrast check",
    match: /\.(tsx|jsx|vue|svelte|astro|css|scss|sass|less|html)$/i },
  { id: "performance", owner: "performance-engineering", evidence: "before/after measurement against a budget or why the path is not hot; N+1, queries without pagination or limit, indexes, memory leaks and streams, payload size, CPU-bound vs I/O",
    match: /(^|\/)[^/]*(repositor|dao|query|queries|cache|worker|queue|cron|schedul|batch|stream)[^/]*$/i },
  { id: "resilience", owner: "backend-systems", evidence: "timeouts, retry with backoff and jitter, circuit breaker, idempotency keys, transaction and race handling",
    match: /webhook|http[-_/.]?client|api[-_/.]?client|(^|[/._-])clients?([/._-]|$)|integration|external|(^|[/._-])retr(?:y|ies)([/._-]|$)|(^|[/._-])(?:jobs?|workers?)([/._-]|$)|circuit|idempoten/i },
  { id: "observability", owner: "observability", evidence: "logs without secrets or PII, structured and async logs, alerts that fire on real signals, golden signals, cost and token budgets",
    match: /(^|[/._-])(?:logger|logging|telemetry|metrics?|alerts?|tracing|observability|instrumentation|logs?)([/._-]|$)|(^|[/._-])(?:llm|ai)([-_](?:usage|tokens?|costs?))?([/._-]|$)|token[-_]?(?:usage|budget)|(?:usage|budget)[-_]?tokens?|(^|[/._-])costs?([/._-]|$)/i },
];

const isRuntime = (p) => !DOC.test(p) && !TEST.test(p);

/** entries: [{ status: "A"|"M"|"D"|"R", path }] -> { audits, signals } */
export function classify(entries) {
  const audits = [];
  const runtime = entries.filter((e) => isRuntime(e.path));
  if (runtime.length) {
    audits.push({ id: "regression", owner: "test-engineering (regression-gate)", evidence: "same suite on base and head, zero green-to-red", paths: runtime.map((e) => e.path) });
    audits.push({ id: "smoke", owner: "finishing-dev (homologate for a live target)", evidence: "build plus start/health or --help output from the candidate", paths: runtime.map((e) => e.path) });
  }
  for (const audit of AUDITS) {
    const paths = entries.filter((e) => audit.match.test(e.path)).map((e) => e.path);
    if (paths.length) audits.push({ id: audit.id, owner: audit.owner, evidence: audit.evidence, paths });
  }
  const docs = entries.filter((e) => DOC.test(e.path));
  if (docs.length) audits.push({ id: "docs", owner: "documentation", evidence: "links and spelling checks; examples still run", paths: docs.map((e) => e.path) });

  const signals = [];
  const deletedTests = entries.filter((e) => e.status === "D" && TEST.test(e.path)).map((e) => e.path);
  if (deletedTests.length) signals.push({ level: "justify", text: `test files deleted: ${deletedTests.join(", ")}` });
  if (runtime.length && !entries.some((e) => TEST.test(e.path) && e.status !== "D")) signals.push({ level: "justify", text: "runtime code changed but no test file added or edited" });
  if (audits.some((a) => a.id === "contracts") && !docs.some((e) => /CHANGELOG|README|docs?\//i.test(e.path))) signals.push({ level: "justify", text: "contract surface changed with no README, CHANGELOG or docs edit" });
  const secrets = entries.filter((e) => e.status !== "D" && SECRET_FILE.test(e.path)).map((e) => e.path);
  if (secrets.length) signals.push({ level: "blocker", text: `secret-bearing file in candidate: ${secrets.join(", ")}` });
  return { audits, signals };
}

// scope: "test" = test files only (model.fit is not a focused test), "code" = not docs, "any" = every file.
const LINE_RULES = [
  { level: "blocker", scope: "test", text: "focused test (only/fit/fdescribe) added", re: /\b(it|test|describe|context)\.only\s*\(|(?<![.\w])(fit|fdescribe)\s*\(/ },
  { level: "blocker", scope: "code", text: "debugger breakpoint added", re: /^\s*debugger\s*;?\s*$|\bbreakpoint\(\)|pdb\.set_trace\(\)|binding\.pry\b/ },
  { level: "blocker", scope: "any", text: "merge conflict marker added", re: /^(<{7}|>{7})( |$)/ },
  { level: "justify", scope: "test", text: "test skipped", re: /\b(it|test|describe)\.skip\s*\(|\b(xit|xdescribe)\s*\(|@pytest\.mark\.skip|#\[ignore\]|\bt\.Skip\(/ },
];

/** diff: unified diff text -> signals for lines the candidate adds */
export function lineSignals(diff) {
  const hits = new Map();
  let file = "";
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith("+++ ")) { file = line.slice(4).replace(/^b\//, ""); continue; }
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    const added = line.slice(1);
    const inScope = { test: TEST.test(file), code: !DOC.test(file), any: true };
    for (const rule of LINE_RULES) {
      if (!inScope[rule.scope] || !rule.re.test(added)) continue;
      const files = hits.get(rule) ?? new Set();
      hits.set(rule, files.add(file));
    }
  }
  return [...hits].map(([rule, files]) => ({ level: rule.level, text: `${rule.text}: ${[...files].join(", ")}` }));
}

/** git --name-status -z output -> entries; renames keep the new path */
export function parseNameStatus(raw) {
  const parts = raw.split("\0").filter(Boolean);
  const entries = [];
  for (let i = 0; i < parts.length; i++) {
    const status = parts[i][0];
    if (status === "R" || status === "C") { entries.push({ status: "R", path: parts[i + 2] }); i += 2; }
    else { entries.push({ status, path: parts[i + 1] }); i += 1; }
  }
  return entries;
}

const git = (args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: MAX_BUFFER, stdio: ["ignore", "pipe", "pipe"] });
const DEFAULT_BASES = ["origin/HEAD", "origin/main", "origin/master", "main", "master"];

// A fresh clone often lacks origin/HEAD; fall back to the usual default branch names.
function resolveBase() {
  for (const ref of DEFAULT_BASES) {
    try { git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]); return ref; } catch { /* try the next name */ }
  }
  return DEFAULT_BASES[0];
}

function collect(base) {
  const root = git(["rev-parse", "--show-toplevel"]).trim();
  process.chdir(root); // diff paths are root-relative; ls-files would otherwise answer cwd-relative
  const mergeBase = git(["merge-base", base, "HEAD"]).trim();
  // Diff the merge base against the working tree: commits, staged and unstaged edits together.
  const entries = parseNameStatus(git(["diff", "--name-status", "-z", "-M", mergeBase]));
  let diff = git(["-c", "core.quotePath=false", "diff", "--no-color", "-U0", mergeBase]);
  for (const file of git(["ls-files", "--others", "--exclude-standard", "-z"]).split("\0").filter(Boolean)) {
    entries.push({ status: "A", path: file });
    const stat = fs.lstatSync(path.join(root, file));
    if (stat.isFile() && stat.size <= 1024 * 1024) diff += `\n+++ b/${file}\n${fs.readFileSync(file, "utf8").replace(/^/gm, "+")}`;
  }
  return { mergeBase, entries, diff };
}

function render({ mergeBase, entries, audits, signals }) {
  const rows = audits.map((a) => {
    const shown = a.paths.slice(0, SHOWN_PATHS).join(", ") + (a.paths.length > SHOWN_PATHS ? ` (+${a.paths.length - SHOWN_PATHS})` : "");
    return `| ${a.id} | ${a.owner} | ${a.evidence} | ${shown} |`;
  });
  return [
    `Audit plan for ${entries.length} changed file(s) since ${mergeBase.slice(0, 12)}`,
    "",
    "| Audit | Owner | Evidence that closes it | Triggered by |",
    "|---|---|---|---|",
    ...(rows.length ? rows : ["| (none) | | empty candidate | |"]),
    "",
    ...(signals.length ? signals.map((s) => `${s.level === "blocker" ? "BLOCKER" : "JUSTIFY"}: ${s.text}`) : ["No regression signals in the diff."]),
  ].join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf("--base");
  const base = at >= 0 ? args[at + 1] : resolveBase();
  if (!base || base.startsWith("-")) {
    console.error("usage: audit-plan.mjs [--base <ref>] [--json]");
    process.exit(2);
  }
  let collected;
  try {
    collected = collect(base);
  } catch (error) {
    console.error(`audit-plan: cannot diff against ${base}: ${String(error.stderr || error.message).trim()}`);
    process.exit(2);
  }
  const { audits, signals } = classify(collected.entries);
  signals.push(...lineSignals(collected.diff));
  const result = { ...collected, audits, signals };
  if (args.includes("--json")) console.log(JSON.stringify({ mergeBase: result.mergeBase, audits, signals }, null, 2));
  else console.log(render(result));
  process.exit(signals.some((s) => s.level === "blocker") ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
