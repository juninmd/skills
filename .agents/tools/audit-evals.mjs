// Audit the routing eval corpus for contracts between files.
//
// run-evals scores prompts against descriptions; this gate checks that the eval
// files agree with each other. A prompt may be positive for one skill, every
// negative must name the sibling that owns it, and no boundary may contradict a
// positive claim elsewhere in the catalog. Deterministic and offline.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCases } from "./run-evals.mjs";
import { listSkillDirectoryNames } from "./skill-metadata.mjs";

export const MAX_TOP_K = 5;

export function normalizePrompt(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function readPrompt(item) {
  if (typeof item === "string") return { prompt: item, object: null };
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return { prompt: null, object: null };
  }
  return { prompt: item.prompt, object: item };
}

function validateEntry(entry, stats, errors) {
  const { file, data } = entry;
  const expected = file.replace(/\.json$/, "");
  if (typeof data?.skill_name !== "string" || data.skill_name !== expected) {
    errors.push(`${file}: skill_name '${data?.skill_name}' must equal the file name '${expected}'`);
    return null;
  }
  const trigger = data.trigger;
  if (!trigger || typeof trigger !== "object" || Array.isArray(trigger)) {
    errors.push(`${file}: trigger must be an object with positive and negative arrays`);
    return null;
  }
  stats.files += 1;
  const claims = [];
  for (const kind of ["positive", "negative"]) {
    const list = trigger[kind];
    if (!Array.isArray(list)) {
      errors.push(`${file}: trigger.${kind} must be an array`);
      continue;
    }
    list.forEach((item, index) => {
      const where = `${file}: trigger.${kind}[${index}]`;
      const { prompt, object } = readPrompt(item);
      if (typeof prompt !== "string" || !prompt.trim()) {
        errors.push(`${where}: prompt must be a non-empty string`);
        return;
      }
      let owner = null;
      if (kind === "negative") {
        if (typeof object?.owner !== "string" || !object.owner.trim()) {
          errors.push(`${where}: negative prompt must name its owning skill in 'owner'`);
          return;
        }
        owner = object.owner.trim();
        if (owner === data.skill_name) {
          errors.push(`${where}: negative prompt names its own skill '${owner}' as owner`);
          return;
        }
        stats.negativeOwners += 1;
      } else {
        const topK = object?.top_k;
        if (topK !== undefined && (!Number.isInteger(topK) || topK < 1 || topK > MAX_TOP_K)) {
          errors.push(`${where}: top_k must be an integer from 1 to ${MAX_TOP_K}`);
          return;
        }
        stats.positives += 1;
      }
      if (kind === "negative") stats.negatives += 1;
      const key = normalizePrompt(prompt);
      if (!key) {
        errors.push(`${where}: prompt has no searchable tokens`);
        return;
      }
      stats.prompts += 1;
      claims.push({ kind, skill: data.skill_name, owner, prompt, where, key });
    });
  }
  return claims;
}

export function auditEvals(entries, { skillNames = null } = {}) {
  const errors = [];
  const stats = { files: 0, prompts: 0, positives: 0, negatives: 0, negativeOwners: 0 };
  const known = skillNames ? new Set(skillNames) : null;
  const byPrompt = new Map();
  const seenFiles = new Set();

  for (const entry of entries) {
    if (seenFiles.has(entry.file)) {
      errors.push(`${entry.file}: listed twice`);
      continue;
    }
    seenFiles.add(entry.file);
    if (entry.parseError) {
      errors.push(`${entry.file}: invalid JSON: ${entry.parseError}`);
      continue;
    }
    const claims = validateEntry(entry, stats, errors);
    if (!claims) continue;
    for (const claim of claims) {
      if (known && !known.has(claim.skill)) {
        errors.push(`${claim.where}: no skill named '${claim.skill}' exists`);
      }
      if (claim.kind === "negative" && known && !known.has(claim.owner)) {
        errors.push(`${claim.where}: owner '${claim.owner}' is not a known skill`);
      }
      if (!byPrompt.has(claim.key)) byPrompt.set(claim.key, []);
      byPrompt.get(claim.key).push(claim);
    }
  }

  for (const claims of byPrompt.values()) {
    const label = JSON.stringify(claims[0].prompt);
    const seen = new Map();
    for (const claim of claims) {
      const slot = `${claim.skill}:${claim.kind}`;
      if (seen.has(slot)) {
        errors.push(`${claim.where}: duplicate ${claim.kind} prompt ${label} (also at ${seen.get(slot)})`);
      } else {
        seen.set(slot, claim.where);
      }
    }

    const positives = claims.filter((claim) => claim.kind === "positive");
    const negatives = claims.filter((claim) => claim.kind === "negative");
    const positiveSkills = [...new Set(positives.map((claim) => claim.skill))];
    if (positiveSkills.length > 1) {
      errors.push(`prompt ${label} is positive for multiple skills: ${positiveSkills.join(", ")}`);
    }
    for (const claim of negatives) {
      for (const positive of positives) {
        if (positive.skill === claim.skill) {
          errors.push(`${claim.where}: prompt ${label} is both positive and negative for '${claim.skill}'`);
        } else if (positive.skill !== claim.owner) {
          errors.push(
            `${claim.where}: boundary claims ${label} belongs to '${claim.owner}', ` +
              `but it is positive for '${positive.skill}' at ${positive.where}`,
          );
        }
      }
    }
    const owners = [...new Set(negatives.map((claim) => claim.owner).filter(Boolean))];
    if (owners.length > 1) {
      errors.push(`prompt ${label} has conflicting negative owners: ${owners.join(", ")}`);
    }
  }

  return { errors, stats };
}

export function auditFromDisk(agentsRoot) {
  const root = path.resolve(agentsRoot);
  const entries = loadCases(path.join(root, "evals"));
  const skillNames = listSkillDirectoryNames(path.join(root, "skills"));
  return auditEvals(entries, { skillNames });
}

export function formatAudit(report) {
  const { stats } = report;
  const summary =
    `eval audit: ${stats.files} files, ${stats.prompts} prompts ` +
    `(${stats.positives} positive, ${stats.negatives} negative)`;
  if (!report.errors.length) return `${summary}\nAudit OK: no duplicate, contradictory, or unowned prompts.`;
  return [`${summary}`, ...report.errors.map((error) => `ERROR: ${error}`)].join("\n");
}

export function parseCliArgs(argv) {
  const options = { agentsRoot: ".agents", json: false, help: false };
  const positionals = [];
  for (const arg of argv) {
    if (arg === "--json") options.json = true;
    else if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg.startsWith("--")) throw new Error(`unknown option: ${arg}`);
    else positionals.push(arg);
  }
  if (positionals.length > 1) throw new Error(`unexpected argument: ${positionals[1]}`);
  if (positionals.length === 1) options.agentsRoot = positionals[0];
  return options;
}

function printHelp() {
  console.log(`Usage: node .agents/tools/audit-evals.mjs [options] [agents-root]

Audits routing eval files for duplicate, contradictory, and unowned prompts.

Options:
  --json        Print the audit result as JSON
  -h, --help    Show this help

Exit codes: 0 clean, 1 audit errors, 2 usage error.`);
}

function main() {
  let options;
  try {
    options = parseCliArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`ERROR: ${error.message}\nRun with --help for usage.`);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    printHelp();
    return;
  }
  let report;
  try {
    report = auditFromDisk(options.agentsRoot);
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else console.log(formatAudit(report));
  if (report.errors.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
