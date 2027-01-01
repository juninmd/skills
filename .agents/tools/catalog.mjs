import fs from "node:fs";
import path from "node:path";
import { listSkills } from "./skill-metadata.mjs";

export const CATALOG_START = "<!-- skill-catalog:start -->";
export const CATALOG_END = "<!-- skill-catalog:end -->";

export function summarize(description) {
  // Trigger phrases steer model routing; the catalog row describes scope for humans.
  const normalized = description
    .replace(/\s+/g, " ")
    .replace(/^\s*Trigger on\b[^:]*:\s*/i, "")
    .replace(/\s*Trigger on .*$/i, "")
    .trim();
  const useFor = normalized.match(/\bUse for (.+?)(?:\.$|$)/i)?.[1];
  const summary = useFor ?? normalized.split(/\.(?=\s|$)/)[0];
  // "Use when ..." opens a routing clause; the row itself should describe the scope.
  const scope = summary.replace(/^Use (?:when|for)\s+/i, "").trim();
  return scope === summary.trim() ? scope : scope.charAt(0).toUpperCase() + scope.slice(1);
}

export function renderCatalog(skills) {
  const rows = skills.map(
    ({ name, metadata }) => `| \`${name}\` | ${summarize(metadata.description)} |`,
  );
  return [
    CATALOG_START,
    "| Skill | Use it for |",
    "|---|---|",
    ...rows,
    CATALOG_END,
  ].join("\n");
}

export function replaceCatalog(readme, catalog) {
  const pattern = new RegExp(`${CATALOG_START}[\\s\\S]*?${CATALOG_END}`);
  if (!pattern.test(readme)) {
    throw new Error("README is missing skill catalog markers");
  }
  return readme.replace(pattern, catalog);
}

export function loadCatalog(root = process.cwd()) {
  return renderCatalog(listSkills(path.join(root, ".agents", "skills")));
}

// Every file carrying catalog markers; docs/skills/index.md is optional so tests can use a bare README.
export function catalogFiles(root = process.cwd()) {
  return ["README.md", path.join("docs", "skills", "index.md")]
    .map((file) => path.join(root, file))
    .filter((file, index) => index === 0 || fs.existsSync(file));
}

export function writeCatalog(root = process.cwd()) {
  const catalog = loadCatalog(root);
  for (const file of catalogFiles(root)) {
    fs.writeFileSync(file, replaceCatalog(fs.readFileSync(file, "utf8"), catalog));
  }
}
