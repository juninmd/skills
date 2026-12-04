// Instruction files (AGENTS.md, CLAUDE.md) must not name a skill.
//
// Skills are routed by their own descriptions. A name in an instruction file is
// a second routing table that goes stale on every rename or retirement.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILLS_ROOT = ".agents/skills";
const INSTRUCTION_FILES = new Set(["AGENTS.md", "CLAUDE.md"]);
const EXCLUDED = /^(plugins|node_modules)\//;

// Only a whole backticked token counts; paths, commands, and prose do not.
export function findSkillMentions(text, skillNames) {
  const names = new Set(skillNames);
  const hits = [];
  text.split(/\r?\n/).forEach((line, index) => {
    for (const [, token] of line.matchAll(/`([^`]+)`/g)) {
      if (names.has(token)) hits.push({ name: token, line: index + 1 });
    }
  });
  return hits;
}

export function listInstructionFiles(cwd = process.cwd()) {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd, encoding: "utf8", maxBuffer: 1 << 26 });
  return tracked
    .split("\0")
    .filter((file) => INSTRUCTION_FILES.has(path.posix.basename(file)) && !EXCLUDED.test(file));
}

export function checkInstructions(cwd = process.cwd()) {
  const skillNames = fs
    .readdirSync(path.join(cwd, SKILLS_ROOT), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const files = listInstructionFiles(cwd);
  const errors = [];
  for (const file of files) {
    const text = fs.readFileSync(path.join(cwd, file), "utf8");
    for (const { name, line } of findSkillMentions(text, skillNames)) {
      errors.push(`${file}:${line}: names skill ${name}`);
    }
  }
  return { errors, files: files.length };
}

function main() {
  const { errors, files } = checkInstructions();
  if (errors.length) {
    console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
    process.exit(1);
  }
  console.log(`${files} instruction files, none names a skill.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
