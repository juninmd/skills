// Process, staging and report orchestration for skill-evaluator.mjs. Head is
// staged from tracked plus untracked non-ignored files, base from its tracked
// files, under the same "skills" parent so paths and findings compare cleanly.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SKILLEVALUATOR_VERSION,
  SKILLS_PREFIX,
  diffFindings,
  extractFindings,
  filterNewSkillFindings,
  overallStatus,
  qualityOf,
  renderRegressionSummary,
  renderReportSummary,
  selectSkillNames,
  severityAtLeast,
  severityCounts,
} from "./skill-evaluator-lib.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PARALLEL = 4;
const isCache = (name) => name === "__pycache__" || name.endsWith(".pyc");
const tail = (text, limit = 1200) => String(text ?? "").trim().slice(-limit);

export function resolveEvaluator(env = process.env) {
  const exists = (command) => {
    const result = spawnSync(command, ["--version"], { stdio: "ignore" });
    return !result.error || result.error.code !== "ENOENT";
  };
  if (env.SKILLEVALUATOR_BIN) {
    if (!exists(env.SKILLEVALUATOR_BIN)) {
      throw new Error(`SKILLEVALUATOR_BIN is not executable: ${env.SKILLEVALUATOR_BIN}`);
    }
    return { command: env.SKILLEVALUATOR_BIN, args: [], label: env.SKILLEVALUATOR_BIN };
  }
  if (exists("skillevaluator")) return { command: "skillevaluator", args: [], label: "skillevaluator" };
  if (exists("uvx")) {
    const args = ["--from", `skillevaluator==${SKILLEVALUATOR_VERSION}`, "skillevaluator"];
    return { command: "uvx", args, label: `uvx ${args.join(" ")}` };
  }
  throw new Error(
    `SkillEvaluator ${SKILLEVALUATOR_VERSION} not found. Install with "uv tool install skillevaluator==${SKILLEVALUATOR_VERSION}" ` +
      `or "pipx install skillevaluator==${SKILLEVALUATOR_VERSION}", or set SKILLEVALUATOR_BIN.`,
  );
}

function gitRaw(args, cwd = REPO_ROOT) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 26 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${tail(result.stderr || result.stdout)}`);
  return result.stdout ?? "";
}
const git = (args, cwd = REPO_ROOT) => gitRaw(args, cwd).trim();
const gitZ = (args, cwd = REPO_ROOT) => gitRaw(args, cwd).split("\0").filter(Boolean);

function listAvailableSkills(root = REPO_ROOT) {
  const skillsRoot = path.join(root, SKILLS_PREFIX);
  return fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsRoot, entry.name, "SKILL.md")))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export function copySkillFiles(sourceRoot, skill, destSkillDir, { includeUntracked = false } = {}) {
  const prefix = `${SKILLS_PREFIX}/${skill}`;
  const args = includeUntracked
    ? ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", prefix]
    : ["ls-files", "-z", "--", prefix];
  let copied = 0;
  for (const file of gitZ(args, sourceRoot)) {
    const relative = path.posix.relative(prefix, file);
    if (!relative || relative.startsWith("..") || relative.split("/").some(isCache)) continue;
    const source = path.join(sourceRoot, file);
    if (!fs.existsSync(source) || fs.lstatSync(source).isDirectory()) continue;
    const dest = path.join(destSkillDir, ...relative.split("/"));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(source, dest);
    fs.chmodSync(dest, fs.statSync(source).mode);
    copied += 1;
  }
  return copied;
}

function stageReportSkills(root, skills) {
  const skillsRoot = path.join(root, "stage", "skills");
  for (const skill of skills) {
    const dest = path.join(skillsRoot, skill);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(path.join(REPO_ROOT, SKILLS_PREFIX, skill), dest, {
      recursive: true,
      filter: (source) => !isCache(path.basename(source)),
    });
  }
  return skillsRoot;
}

function runProcess(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout = tail(stdout + chunk, 4000)));
    child.stderr.on("data", (chunk) => (stderr = tail(stderr + chunk, 4000)));
    child.on("error", (error) => resolve({ error, status: null, stdout, stderr }));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  let failure = null;
  const runner = async () => {
    while (!failure) {
      const index = next++;
      if (index >= items.length) return;
      try {
        results[index] = await worker(items[index]);
      } catch (error) {
        failure ??= error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
  if (failure) throw failure;
  return results;
}

async function scanSkill(evaluator, skill, skillDir, reportDir) {
  fs.rmSync(reportDir, { recursive: true, force: true });
  fs.mkdirSync(reportDir, { recursive: true });
  const args = [...evaluator.args, "tier1", skillDir, "--no-llm", "-r", "json", "-o", reportDir];
  const result = await runProcess(evaluator.command, args);
  if (result.error) throw new Error(`Failed to start ${evaluator.label}: ${result.error.message}`);
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`${skill}: SkillEvaluator exited ${result.status}: ${tail(result.stderr || result.stdout)}`);
  }
  const reportFile = path.join(reportDir, "skillevaluator-tier1.json");
  try {
    return JSON.parse(fs.readFileSync(reportFile, "utf8"));
  } catch (error) {
    throw new Error(`${skill}: missing or invalid report ${reportFile}: ${error.message} ${tail(result.stderr)}`);
  }
}

function appendSummary(file, markdown) {
  const resolved = path.resolve(file);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.appendFileSync(resolved, `${markdown.trimEnd()}\n`);
}

export async function runReport(opts, evaluator) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "skillevaluator-"));
  try {
    const available = listAvailableSkills();
    const selected = selectSkillNames({ available, requested: opts.skills });
    const staged = stageReportSkills(temp, available);
    const reportsRoot = opts.outputDir ? path.resolve(opts.outputDir) : path.join(temp, "reports");
    const tasks = selected.map((skill) => ({
      skill,
      skillDir: path.join(staged, skill),
      reportDir: path.join(reportsRoot, skill),
    }));
    const scanned = await mapPool(tasks, PARALLEL, async (task) => ({
      ...task,
      report: await scanSkill(evaluator, task.skill, task.skillDir, task.reportDir),
    }));
    const rows = scanned.map(({ skill, report }) => ({
      skill,
      status: overallStatus(report),
      ...severityCounts(report),
      quality: qualityOf(report),
    }));
    console.log("Skill | Status | Critical | High | Medium | Low | Info | Quality");
    for (const row of rows) {
      console.log(
        `${row.skill} | ${row.status} | ${row.critical} | ${row.high} | ${row.medium} | ${row.low} | ${row.info} | ${row.quality}`,
      );
    }
    const count = (status) => rows.filter((row) => row.status === status).length;
    const summary =
      `${rows.length} skills: ${count("passed")} passed, ${count("failed")} failed, ` +
      `${count("incomplete")} incomplete.`;
    console.log(`\n${summary}`);
    if (opts.outputDir) console.log(`Reports written to ${reportsRoot}`);
    if (opts.summary) appendSummary(opts.summary, renderReportSummary(rows, summary));
    return opts.strict && rows.some((row) => row.status !== "passed") ? 1 : 0;
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function findingLine(finding, blocking, minSeverity) {
  const prefix = blocking ? "" : `(below ${minSeverity}) `;
  const count = finding.count > 1 ? ` (x${finding.count})` : "";
  return `  ${prefix}[${finding.severity}] ${finding.skill}: ${finding.category}/${finding.check} — ${finding.file || "(skill)"} — ${finding.message}${count}`;
}

export async function runRegression(opts, evaluator) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "skillevaluator-"));
  const worktreeDir = path.join(temp, "base-worktree");
  let worktreeAdded = false;
  try {
    const available = listAvailableSkills();
    const changedPaths = opts.changed
      ? [
          ...git(["diff", "--name-only", opts.base, "--", SKILLS_PREFIX]).split(/\r?\n/).filter(Boolean),
          ...git(["ls-files", "--others", "--exclude-standard", "--", SKILLS_PREFIX]).split(/\r?\n/).filter(Boolean),
        ]
      : [];
    const selected = selectSkillNames({ available, requested: opts.skills, changed: opts.changed, changedPaths });
    const reportsBase = opts.outputDir ? path.resolve(opts.outputDir, "base") : path.join(temp, "reports", "base");
    const reportsHead = opts.outputDir ? path.resolve(opts.outputDir, "head") : path.join(temp, "reports", "head");
    const details = [];
    const tasks = [];
    if (selected.length) {
      git(["worktree", "add", "--detach", worktreeDir, opts.base]);
      worktreeAdded = true;
    }
    for (const skill of selected) {
      const headStage = path.join(temp, "staging", "head", skill, "skills", skill);
      if (!copySkillFiles(REPO_ROOT, skill, headStage, { includeUntracked: true })) {
        throw new Error(`${skill}: no files to stage`);
      }
      const baseStage = path.join(temp, "staging", "base", skill, "skills", skill);
      const existedInBase = copySkillFiles(worktreeDir, skill, baseStage) > 0;
      details.push({ skill, headStage, baseStage: existedInBase ? baseStage : null });
      tasks.push({ side: "head", skill, stage: headStage, reportDir: path.join(reportsHead, skill) });
      if (existedInBase) {
        tasks.push({ side: "base", skill, stage: baseStage, reportDir: path.join(reportsBase, skill) });
      }
    }
    if (details.some((info) => !info.baseStage)) {
      for (const skill of listAvailableSkills(worktreeDir)) {
        const stage = path.join(temp, "staging", "catalog", skill, "skills", skill);
        if (!copySkillFiles(worktreeDir, skill, stage)) continue;
        tasks.push({
          side: "catalog",
          skill,
          stage,
          reportDir: path.join(reportsBase, "catalog", skill),
        });
      }
    }
    const scanned = await mapPool(tasks, PARALLEL, async (task) => ({
      ...task,
      report: await scanSkill(evaluator, task.skill, task.stage, task.reportDir),
    }));
    const bySide = new Map(scanned.map((item) => [`${item.side}:${item.skill}`, item.report]));
    const catalogFindings = scanned
      .filter((item) => item.side === "catalog")
      .flatMap((item) => extractFindings(item.report, item.stage, item.skill));
    const added = [];
    const preexisting = [];
    const removed = [];
    const incomplete = [];
    for (const info of details) {
      const baseReport = bySide.get(`base:${info.skill}`);
      const headReport = bySide.get(`head:${info.skill}`);
      const headFindings = extractFindings(headReport, info.headStage, info.skill);
      if (!info.baseStage) {
        const filtered = filterNewSkillFindings(headFindings, catalogFindings);
        added.push(...filtered.added);
        preexisting.push(...filtered.preexisting);
      } else {
        const baseFindings = extractFindings(baseReport, info.baseStage, info.skill);
        const diff = diffFindings(baseFindings, headFindings);
        added.push(...diff.added);
        removed.push(...diff.removed);
      }
      const baseStatus = baseReport ? overallStatus(baseReport) : null;
      const headStatus = overallStatus(headReport);
      if (headStatus === "incomplete" && baseStatus !== "incomplete") {
        incomplete.push({ skill: info.skill, baseStatus, headStatus });
      }
    }
    const blocking = added.filter((finding) => severityAtLeast(finding.severity, opts.minSeverity));
    const failed = blocking.length > 0 || incomplete.length > 0;

    console.log(`SkillEvaluator regression: ${opts.base} -> working tree (Tier 1, no LLM)`);
    console.log(`Evaluated skills (${selected.length}): ${selected.length ? selected.join(", ") : "none"}`);
    if (added.length) {
      console.log(`\nNew findings (${blocking.length} blocking at >= ${opts.minSeverity}):`);
      for (const finding of added) {
        console.log(findingLine(finding, severityAtLeast(finding.severity, opts.minSeverity), opts.minSeverity));
      }
    } else {
      console.log("\nNew findings: none");
    }
    if (preexisting.length) {
      console.log(`\nPre-existing in base catalog (informational, ${preexisting.length}):`);
      for (const finding of preexisting) console.log(findingLine(finding, true, opts.minSeverity));
    }
    if (removed.length) {
      console.log(`\nFixed findings (informational, ${removed.length}):`);
      for (const finding of removed) console.log(findingLine(finding, true, opts.minSeverity));
    }
    if (incomplete.length) {
      console.log("\nNew incomplete scans:");
      for (const item of incomplete) {
        console.log(`  ${item.skill}: ${item.baseStatus ?? "absent"} -> ${item.headStatus}`);
      }
    }
    console.log(`\nSkillEvaluator regression check ${failed ? "FAILED" : "OK"}`);

    if (opts.summary) {
      const markdown = renderRegressionSummary({
        base: opts.base,
        selected,
        minSeverity: opts.minSeverity,
        added,
        blocking,
        preexisting,
        removed,
        incomplete,
        failed,
      });
      appendSummary(opts.summary, markdown);
    }
    return failed ? 1 : 0;
  } finally {
    if (worktreeAdded) {
      spawnSync("git", ["worktree", "remove", "--force", worktreeDir], { cwd: REPO_ROOT, stdio: "ignore" });
    }
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
