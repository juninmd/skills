#!/usr/bin/env node
// Validate a codebase audit findings file and render a prioritized ledger.
// Usage: node render-ledger.mjs <findings.json> [--check|--json]
// Exit codes: 0 ok, 1 invalid input or schema, 2 usage or unreadable file.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ERRORS = 100;

export const SEVERITIES = Object.freeze(["critical", "high", "medium", "low"]);
export const STATUSES = Object.freeze(["open", "fixed", "accepted"]);
export const OWNERS = Object.freeze([
  "security-ops",
  "performance-engineering",
  "observability",
  "finops-cost",
  "data-engineering",
  "backend-systems",
  "software-architecture",
  "test-engineering",
  "cloud-devops",
  "agent-engineering",
  "auth-and-identity",
  "package-management",
]);

const SEVERITY_RANK = Object.freeze({ critical: 0, high: 1, medium: 2, low: 3 });
const REQUIRED_STRINGS = ["id", "title", "severity", "owner", "area", "impact", "remediation"];

export const USAGE = [
  "Usage: node render-ledger.mjs <findings.json> [--check|--json]",
  "",
  "Validate a codebase audit findings JSON file and render a prioritized Markdown ledger.",
  "",
  "Options:",
  "  --check      validate only and print a short summary",
  "  --json       print the normalized, severity-sorted findings array",
  "  -h, --help   show this help",
].join("\n");

const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

export function validateFindings(data) {
  const errors = [];
  const push = (message) => {
    if (errors.length < MAX_ERRORS) errors.push(message);
  };
  if (!Array.isArray(data)) {
    push("top level must be an array of finding objects");
    return errors;
  }
  const seenIds = new Map();
  data.forEach((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      push(`record ${index}: must be an object`);
      return;
    }
    const id = isNonEmptyString(record.id) ? record.id : null;
    const where = id === null ? `record ${index}` : `record ${index} (id ${JSON.stringify(id)})`;
    for (const field of REQUIRED_STRINGS) {
      if (!isNonEmptyString(record[field])) {
        push(`${where}: missing or invalid required field '${field}' (nonempty string)`);
      }
    }
    if (isNonEmptyString(record.severity) && !SEVERITIES.includes(record.severity)) {
      push(`${where}: invalid severity '${record.severity}' (allowed: ${SEVERITIES.join(", ")})`);
    }
    if (isNonEmptyString(record.owner) && !OWNERS.includes(record.owner)) {
      push(`${where}: invalid owner '${record.owner}' (not in allowed owners)`);
    }
    if (record.status !== undefined && !STATUSES.includes(record.status)) {
      push(`${where}: invalid status '${record.status}' (allowed: ${STATUSES.join(", ")})`);
    }
    if (!Array.isArray(record.evidence) || record.evidence.length === 0) {
      push(`${where}: evidence must be a nonempty array of nonempty strings`);
    } else if (record.evidence.some((item) => !isNonEmptyString(item))) {
      push(`${where}: evidence must contain only nonempty strings`);
    }
    if (id !== null) {
      if (seenIds.has(id)) {
        push(`${where}: duplicate id '${id}' (first at record ${seenIds.get(id)})`);
      } else {
        seenIds.set(id, index);
      }
    }
  });
  return errors;
}

function normalizeFinding(record) {
  return {
    id: record.id,
    title: record.title,
    severity: record.severity,
    owner: record.owner,
    area: record.area,
    impact: record.impact,
    remediation: record.remediation,
    evidence: Array.isArray(record.evidence) ? [...record.evidence] : [],
    status: record.status ?? "open",
  };
}

function compareIds(left, right) {
  const a = String(left);
  const b = String(right);
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function prioritizeFindings(findings) {
  return findings
    .map(normalizeFinding)
    .sort((left, right) => {
      const rank = (SEVERITY_RANK[left.severity] ?? SEVERITIES.length) - (SEVERITY_RANK[right.severity] ?? SEVERITIES.length);
      return rank || compareIds(left.id, right.id);
    });
}

const inline = (value) => String(value).replace(/\r?\n/g, " ").trim();
const cell = (value) => inline(value).replaceAll("|", "\\|");

export function renderMarkdown(findings) {
  const ordered = prioritizeFindings(findings);
  const counts = SEVERITIES.map((severity) => `${severity}: ${ordered.filter((finding) => finding.severity === severity).length}`);
  const lines = [
    "# Codebase Audit Findings Ledger",
    "",
    `Summary: ${ordered.length} findings (${counts.join(", ")})`,
    "",
  ];
  if (ordered.length === 0) {
    lines.push("No findings recorded.");
    return lines.join("\n");
  }
  lines.push("| ID | Severity | Area | Owner | Status | Finding |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const finding of ordered) {
    lines.push(`| ${cell(finding.id)} | ${cell(finding.severity)} | ${cell(finding.area)} | ${cell(finding.owner)} | ${cell(finding.status)} | ${cell(finding.title)} |`);
  }
  lines.push("", "## Details", "");
  for (const finding of ordered) {
    lines.push(`### ${cell(finding.id)}: ${cell(finding.title)}`, "");
    lines.push(`- **Severity:** ${cell(finding.severity)}`);
    lines.push(`- **Owner:** ${cell(finding.owner)}`);
    lines.push(`- **Area:** ${cell(finding.area)}`);
    lines.push(`- **Status:** ${cell(finding.status)}`);
    lines.push("- **Evidence:**");
    for (const item of finding.evidence) lines.push(`  - ${inline(item)}`);
    lines.push(`- **Impact:** ${inline(finding.impact)}`);
    lines.push(`- **Remediation:** ${inline(finding.remediation)}`);
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

function parseArgs(argv) {
  const options = { file: null, check: false, json: false, help: false };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--check") options.check = true;
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("-")) return { error: `unknown option: ${arg}` };
    else if (options.file) return { error: `unexpected extra argument: ${arg}` };
    else options.file = arg;
  }
  if (!options.help && !options.file) return { error: "missing findings file" };
  if (options.check && options.json) return { error: "use only one of --check or --json" };
  return options;
}

export function main(argv = process.argv.slice(2), io = { log: console.log, error: console.error }) {
  const options = parseArgs(argv);
  if (options.error) {
    io.error(`ERROR: ${options.error}\n${USAGE}`);
    return 2;
  }
  if (options.help) {
    io.log(USAGE);
    return 0;
  }
  let stats;
  try {
    stats = fs.statSync(options.file);
  } catch {
    io.error(`ERROR: ${options.file}: cannot be read`);
    return 2;
  }
  if (!stats.isFile()) {
    io.error(`ERROR: ${options.file}: not a regular file`);
    return 2;
  }
  if (stats.size > MAX_BYTES) {
    io.error(`ERROR: ${options.file}: ${stats.size} bytes exceeds the ${MAX_BYTES}-byte limit`);
    return 1;
  }
  let text;
  try {
    text = fs.readFileSync(options.file, "utf8");
  } catch {
    io.error(`ERROR: ${options.file}: cannot be read`);
    return 2;
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    io.error(`ERROR: ${options.file}: invalid JSON: ${error.message}`);
    return 1;
  }
  const errors = validateFindings(data);
  if (errors.length > 0) {
    for (const message of errors) io.error(`ERROR: ${message}`);
    if (errors.length === MAX_ERRORS) io.error(`ERROR: output capped at ${MAX_ERRORS} messages`);
    return 1;
  }
  if (options.check) {
    io.log(`findings ok: ${data.length} records`);
    return 0;
  }
  if (options.json) {
    io.log(JSON.stringify(prioritizeFindings(data), null, 2));
    return 0;
  }
  io.log(renderMarkdown(data));
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
