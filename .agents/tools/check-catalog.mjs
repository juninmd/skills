import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATALOG_END, CATALOG_START, catalogFiles, loadCatalog, replaceCatalog, summarize } from "./catalog.mjs";
import { listSkills } from "./skill-metadata.mjs";

// Ratchet on catalog breadth, moved 25 -> 35 so skills that straddle two
// domains can be split, then 35 -> 36 for readme-standard, then 36 -> 37 for
// x-post-reading, all at the owner's request. 37 -> 38 for portkill (cross-
// platform port freeing as its own decision domain, owner request, the
// original portkill repository was folded into this skill). 38 -> 39 for
// homologate (finishing-dev and observability already reference it, so the
// catalog was under-counted). 39 -> 40 for peer-benchmark (compare the
// current repo to peers with benchmarks; radar-ia is a digest and web-research
// a single-fact lookup, owner request). 40 -> 50 so performance-engineering
// can split into itself and vitals-and-cost (web vitals and spend), owner
// request. Past it, merge or retire a skill.
// 60 -> 61 for systematic-debugging (general bug/failure investigation between
// observability evidence, test flakes, and safe refactoring).
// 61 -> 62 for prompt-verification (pre-spec check of existing code, PRs/issues,
// dependencies, and current external sources before planning or coding).
// 62 -> 63 for pr-footer-badges-evidence (PR footer model/harness badges and
// pinned before/after visual evidence, owner request).
// 63 -> 64 for qa-tester (use the whole product locally as its user, then fix and
// show it; homologate proves one known change on a live target, owner request).
// 64 -> 65 for browser-extension (Manifest V3 extension surfaces, permissions,
// CSP, service-worker lifecycle, and message contracts; not a web page skill).
// 65 -> 66 for codebase-audit (periodic whole-codebase and new-model-generation
// audit ledger; per-PR audits stay in finishing-dev, owner request).
// 66 -> 67 for app-tour (scripted GIF of every feature in the running app, called
// by finishing-dev; readme-standard owns the page around it, owner request).
export const MAX_SKILLS = 67;

export function checkCatalog(root = process.cwd(), maxSkills = MAX_SKILLS) {
  const readmePath = path.join(root, "README.md");
  const readme = fs.readFileSync(readmePath, "utf8");
  const skills = listSkills(path.join(root, ".agents", "skills"));
  const errors = [];

  if (skills.length > maxSkills) {
    errors.push(`catalog has ${skills.length} skills, over the ${maxSkills}-skill ceiling; merge or retire one`);
  }

  if (!readme.includes(`${skills.length} skills`)) {
    errors.push(`README must state the current count: ${skills.length} skills`);
  }

  for (const { name, metadata } of skills) {
    if (!summarize(metadata.description).trim()) {
      errors.push(
        `catalog summary for ${name} is empty; write the skill scope before or after the "Trigger on" clause in .agents/skills/${name}/SKILL.md, then run pnpm run catalog:generate`,
      );
    }
  }

  // Check the committed rows, so a hand edit or an older generator cannot leave a routing phrase in the catalog.
  for (const file of catalogFiles(root)) {
    const text = fs.readFileSync(file, "utf8");
    const start = text.indexOf(CATALOG_START);
    const end = text.indexOf(CATALOG_END);
    if (start === -1 || end === -1 || end < start) continue;
    const offset = text.slice(0, start).split("\n").length - 1;
    for (const [index, line] of text.slice(start, end).split("\n").entries()) {
      const row = line.match(/^\|\s*`([^`]+)`\s*\|\s*(.*?)\s*\|\s*$/);
      const phrase = row?.[2].match(/^(Use when|Use for|Trigger on)\b/i)?.[1];
      if (phrase) {
        const label = path.relative(root, file).split(path.sep).join("/");
        errors.push(
          `${label}:${offset + index + 1}: catalog summary for ${row[1]} starts with the routing phrase '${phrase}'; summaries describe scope, run pnpm run catalog:generate`,
        );
      }
    }
  }

  const catalog = loadCatalog(root);
  for (const file of catalogFiles(root)) {
    const text = file === readmePath ? readme : fs.readFileSync(file, "utf8");
    try {
      if (replaceCatalog(text, catalog) !== text) {
        errors.push(`${path.relative(root, file)} skill catalog is stale; run pnpm run catalog:generate`);
      }
    } catch (error) {
      errors.push(`${path.relative(root, file)}: ${error.message}`);
    }
  }

  return errors;
}

function main() {
  const errors = checkCatalog();
  if (errors.length) {
    console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
    process.exit(1);
  }

  console.log("README skill catalog is current.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
