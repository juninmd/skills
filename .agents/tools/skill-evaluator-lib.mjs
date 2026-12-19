// Pure selection and finding-normalization logic for the SkillEvaluator gate,
// kept separate from process/worktree orchestration so tests stay offline.

import path from "node:path";

export const SKILLEVALUATOR_VERSION = "1.5.0";
export const SEVERITIES = ["info", "low", "medium", "high", "critical"];
export const SKILLS_PREFIX = ".agents/skills";

export function normalizeMessage(message) {
  return String(message ?? "").replace(/\s+/g, " ").trim();
}

export function normalizeFindingPath(filePath, skillDir) {
  let value = String(filePath ?? "").replace(/\\/g, "/");
  if (!value) return "";
  if (path.isAbsolute(value) || /^[A-Za-z]:\//.test(value)) {
    value = path.relative(path.resolve(skillDir), path.resolve(value)).split(path.sep).join("/");
  }
  return value.replace(/^\.\//, "");
}

export function findingKey({ category, check, severity, file, message }) {
  return JSON.stringify([
    String(category ?? ""),
    String(check ?? ""),
    String(severity ?? "").toLowerCase(),
    String(file ?? ""),
    normalizeMessage(message),
  ]);
}

export function patternKey({ category, check, severity, message }) {
  return JSON.stringify([
    String(category ?? ""),
    String(check ?? ""),
    String(severity ?? "").toLowerCase(),
    normalizeMessage(message),
  ]);
}

export function filterNewSkillFindings(headFindings, catalogFindings) {
  const accepted = new Set(catalogFindings.map(patternKey));
  const added = [];
  const preexisting = [];
  for (const finding of headFindings) {
    if (accepted.has(patternKey(finding))) preexisting.push(finding);
    else added.push(finding);
  }
  return { added, preexisting };
}

export function extractFindings(report, skillDir, skill = "") {
  const findings = [];
  for (const group of report?.finding_groups ?? []) {
    const base = {
      skill,
      category: String(group.category ?? ""),
      check: String(group.check_name ?? ""),
      severity: String(group.severity ?? "").toLowerCase(),
      message: normalizeMessage(group.message),
    };
    for (const occurrence of group.occurrences ?? []) {
      const file = normalizeFindingPath(occurrence.file_path, skillDir);
      const finding = { ...base, file };
      findings.push({ ...finding, key: findingKey(finding) });
    }
  }
  return findings;
}

export function severityAtLeast(severity, minimum) {
  return (
    SEVERITIES.indexOf(String(severity).toLowerCase()) >=
    SEVERITIES.indexOf(String(minimum).toLowerCase())
  );
}

function countFindings(list) {
  const counts = new Map();
  for (const finding of list) {
    const key = finding.key ?? findingKey(finding);
    const entry = counts.get(key) ?? { finding: { ...finding, key }, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  return counts;
}

export function diffFindings(baseFindings, headFindings) {
  const base = countFindings(baseFindings);
  const head = countFindings(headFindings);
  const added = [];
  for (const [key, { finding, count }] of head) {
    const delta = count - (base.get(key)?.count ?? 0);
    if (delta > 0) added.push({ ...finding, count: delta });
  }
  const removed = [];
  for (const [key, { finding, count }] of base) {
    const delta = count - (head.get(key)?.count ?? 0);
    if (delta > 0) removed.push({ ...finding, count: delta });
  }
  const order = (a, b) =>
    (a.skill ?? "").localeCompare(b.skill ?? "") ||
    SEVERITIES.indexOf(b.severity) - SEVERITIES.indexOf(a.severity) ||
    a.key.localeCompare(b.key);
  return { added: added.sort(order), removed: removed.sort(order) };
}

export function changedSkillNames(paths) {
  const names = new Set();
  for (const raw of paths) {
    const file = String(raw).replace(/\\/g, "/").replace(/^\.\//, "");
    const match = file.match(/^\.agents\/skills\/([^/]+)\//);
    if (match) names.add(match[1]);
  }
  return [...names].sort();
}

export function selectSkillNames({ available, requested = [], changed = false, changedPaths = [] }) {
  const known = new Set(available);
  const unknown = requested.filter((name) => !known.has(name));
  if (unknown.length) throw new Error(`Unknown skill(s): ${unknown.join(", ")}`);
  let names = requested.length ? [...requested] : [...available];
  if (changed) {
    const changedSet = new Set(changedSkillNames(changedPaths));
    names = names.filter((name) => changedSet.has(name));
  }
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

export function overallStatus(report) {
  return report?.overall_status ?? (report?.overall_passed ? "passed" : "failed");
}

export function severityCounts(report) {
  const counts = report?.severity_counts ?? {};
  const raw = report?.finding_counts?.raw_by_severity ?? {};
  return {
    critical: counts.critical ?? 0,
    high: counts.high ?? 0,
    medium: counts.medium ?? 0,
    low: counts.low ?? 0,
    info: raw.info ?? counts.info ?? 0,
  };
}

export function qualityOf(report) {
  const summary = Array.isArray(report?.quality_summary) ? report.quality_summary[0] : report?.quality_summary;
  const score = summary?.overall_score ?? summary?.score;
  if (score === undefined || score === null) return "-";
  return summary.grade ? `${score} (${summary.grade})` : String(score);
}

export function renderReportSummary(rows, summary) {
  return [
    "### SkillEvaluator Tier 1 report",
    "",
    summary,
    "",
    "| Skill | Status | Critical | High | Medium | Low | Info | Quality |",
    "|---|---|---:|---:|---:|---:|---:|---:|",
    ...rows.map(
      (r) =>
        `| \`${r.skill}\` | ${r.status} | ${r.critical} | ${r.high} | ${r.medium} | ${r.low} | ${r.info} | ${r.quality} |`,
    ),
  ].join("\n");
}

export function renderRegressionSummary({
  base,
  selected,
  minSeverity,
  added,
  blocking,
  preexisting = [],
  removed,
  incomplete,
  failed,
}) {
  const lines = [
    "### SkillEvaluator regression check (Tier 1, no LLM)",
    "",
    `- Base: \`${base}\``,
    `- Evaluated skills: ${selected.length}${selected.length ? ` (${selected.join(", ")})` : ""}`,
    `- New findings: ${added.length} (${blocking.length} blocking at >= ${minSeverity})`,
    `- Pre-existing in base catalog (informational): ${preexisting.length}`,
    `- Fixed findings: ${removed.length}`,
    `- Incomplete regressions: ${incomplete.length}`,
    `- Result: **${failed ? "FAILED" : "OK"}**`,
  ];
  if (blocking.length) {
    lines.push("", "| Severity | Skill | Check | File | Message |", "|---|---|---|---|---|");
    for (const f of blocking) {
      lines.push(
        `| ${f.severity} | \`${f.skill}\` | ${f.category}/${f.check} | ${f.file} | ${f.message.replace(/\|/g, "\\|")} |`,
      );
    }
  }
  if (preexisting.length) {
    lines.push("", "Pre-existing in base catalog (informational):", "");
    for (const f of preexisting) {
      lines.push(
        `- [${f.severity}] \`${f.skill}\`: ${f.category}/${f.check} — ${f.file || "(skill)"} — ${f.message}`,
      );
    }
  }
  for (const item of incomplete) {
    lines.push("", `Incomplete scan regression: \`${item.skill}\` (${item.baseStatus ?? "absent"} -> ${item.headStatus})`);
  }
  return lines.join("\n");
}

export function parseArgs(argv) {
  const opts = {
    skills: [],
    changed: false,
    base: null,
    minSeverity: "low",
    outputDir: null,
    summary: null,
    strict: false,
    help: false,
  };
  const next = (flag, index) => {
    if (index + 1 >= argv.length) throw new Error(`${flag} requires a value`);
    return argv[index + 1];
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--changed") opts.changed = true;
    else if (arg === "--strict") opts.strict = true;
    else if (arg === "--") continue;
    else if (arg === "--skill") opts.skills.push(next(arg, i++));
    else if (arg === "--base") opts.base = next(arg, i++);
    else if (arg === "--min-severity") opts.minSeverity = next(arg, i++).toLowerCase();
    else if (arg === "--output-dir") opts.outputDir = next(arg, i++);
    else if (arg === "--summary") opts.summary = next(arg, i++);
    else throw new Error(`Unknown option: ${arg}`);
  }
  if (!SEVERITIES.includes(opts.minSeverity)) {
    throw new Error(`Invalid --min-severity: ${opts.minSeverity} (use ${SEVERITIES.join(", ")})`);
  }
  if (opts.changed && !opts.base) throw new Error("--changed requires --base <ref>");
  return opts;
}
