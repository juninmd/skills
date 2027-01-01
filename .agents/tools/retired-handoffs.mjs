import fs from "node:fs";
import path from "node:path";
import { collectMarkdown } from "./check-links.mjs";

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A procedure link is valid; a call to its former skill name is no longer executable.
export function findRetiredHandoffs(text, migrations) {
  const errors = [];
  let fence;
  for (const [index, source] of text.split(/\r?\n/).entries()) {
    const marker = source.match(/^\s*(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1][0];
      else if (marker[1][0] === fence) fence = undefined;
      continue;
    }
    const line = source.replace(/\[[^\]]*\]\([^)]+\)/g, "").replace(/https?:\/\/\S+/g, "");
    for (const [name, owner] of Object.entries(migrations)) {
      const token = escapeRegExp(name);
      const invocation = new RegExp(`(?<![\\w/.-])[/$]${token}(?![\\w/-]|\\.\\w)`);
      const bare = new RegExp(`(?<![\\w/.-])${token}(?![\\w/-]|\\.\\w)`);
      if (invocation.test(line) || (!fence && bare.test(line))) {
        errors.push({ name, owner, line: index + 1 });
      }
    }
  }
  return errors;
}

export function checkRetiredHandoffs(agentsRoot) {
  const migrationFile = path.join(agentsRoot, "retired-skills.json");
  if (!fs.existsSync(migrationFile)) return [];
  let migrations;
  try {
    migrations = JSON.parse(fs.readFileSync(migrationFile, "utf8"));
  } catch (error) {
    return [`retired-skills.json: ${error.message}`];
  }
  if (!migrations || typeof migrations !== "object" || Array.isArray(migrations)) {
    return ["retired-skills.json: expected a retired-name to owner object"];
  }
  const errors = [];
  const skillsRoot = path.join(agentsRoot, "skills");
  const skillNames = fs.existsSync(skillsRoot) ? fs.readdirSync(skillsRoot) : [];
  for (const [name, owner] of Object.entries(migrations)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || typeof owner !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(owner)) {
      errors.push(`retired-skills.json: invalid migration '${name}'`);
      continue;
    }
    if (!fs.existsSync(path.join(agentsRoot, "skills", owner, "SKILL.md"))) {
      errors.push(`retired-skills.json: '${name}' has missing owner '${owner}'`);
    }
    if (fs.existsSync(path.join(agentsRoot, "skills", name, "SKILL.md"))) {
      errors.push(`retired-skills.json: '${name}' is still an active skill`);
    }
    // A procedure moved by a later split must follow its file, or the map routes to a skill that lost it.
    const holders = skillNames.filter((skill) =>
      fs.existsSync(path.join(agentsRoot, "skills", skill, "references", `${name}.md`)));
    if (holders.length && !holders.includes(owner)) {
      errors.push(`retired-skills.json: '${name}' maps to '${owner}' but its procedure lives in ${holders.join(", ")}`);
    }
  }
  const files = collectMarkdown(["AGENTS.md", "skills"], agentsRoot);
  for (const file of files) {
    for (const { name, owner, line } of findRetiredHandoffs(fs.readFileSync(file, "utf8"), migrations)) {
      errors.push(`${path.relative(agentsRoot, file)}:${line}: retired skill '${name}'; link its procedure or route to '${owner}'`);
    }
  }

  // Reader-facing docs route by skill name too, and a retired name there sends readers nowhere.
  // Dated review and proposal records name retired skills as history, so they are not scanned.
  const repoRoot = path.dirname(agentsRoot);
  const historical = new Set([
    "docs/practice-review-2026-10.md",
    "docs/skill-maximization-plan.md",
    "docs/skill-tiers-and-stacks-proposal.md",
  ]);
  const docFiles = [
    path.join(repoRoot, "README.md"),
    ...collectMarkdown(["docs"], repoRoot),
  ].filter((file) => fs.existsSync(file))
    .filter((file) => !historical.has(path.relative(repoRoot, file).split(path.sep).join("/")))
    .filter((file) => !path.relative(repoRoot, file).split(path.sep).join("/").startsWith("docs/evidence/"));
  for (const file of docFiles) {
    const label = path.relative(repoRoot, file).split(path.sep).join("/");
    for (const { name, owner, line } of findRetiredHandoffs(fs.readFileSync(file, "utf8"), migrations)) {
      errors.push(`${label}:${line}: retired skill '${name}'; link its procedure or route to '${owner}'`);
    }
  }
  return errors;
}
