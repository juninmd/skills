import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PLUGIN_CONTEXTS, validatePartition } from "./generate-plugins.mjs";
import { walkFiles } from "./walk-files.mjs";

const SHARED_FIELDS = ["version", "description", "license"];
// Components a consumer's Claude Code would auto-apply; this plugin ships skills only.
const FORBIDDEN_AT_PLUGIN_ROOT = ["settings.json", ".mcp.json", ".lsp.json", "hooks"];

function readJson(file, label, errors) {
  if (!fs.existsSync(file)) {
    errors.push(`${label} is missing`);
    return undefined;
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    errors.push(`${label} is invalid JSON: ${error.message}`);
    return undefined;
  }
}

// Claude Code copies a local source into its plugin cache, so it must be a self-contained
// subdirectory: the repo root would drag node_modules (pnpm symlinks fail on Windows).
function validateLocalEntry(root, manifest, entry, errors) {
  const pluginRoot = path.resolve(root, entry.source);
  const relative = path.relative(path.resolve(root), pluginRoot);
  // Resolve with the host path rules: on Windows a backslash would otherwise slip past a posix-only check.
  if (!entry.source.startsWith("./") || entry.source.includes("\\") || !relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    errors.push(`marketplace.json source for '${entry.name}' must be a ./subdirectory, not the repository root`);
    return;
  }
  const claude = readJson(path.join(pluginRoot, ".claude-plugin", "plugin.json"), `${entry.source}/.claude-plugin/plugin.json`, errors);
  if (!claude) return;
  if (claude.name !== entry.name) errors.push(`Claude plugin name '${claude.name}' differs from marketplace entry '${entry.name}'`);
  if (entry.version && entry.version !== claude.version) {
    errors.push(`marketplace.json version '${entry.version}' differs from Claude plugin '${claude.version}'`);
  }
  const sharedFields = entry.name === manifest.name || entry.name === "juninmd"
    ? SHARED_FIELDS
    : ["version", "license"];
  for (const field of sharedFields) {
    if (claude[field] !== manifest[field]) errors.push(`Claude plugin '${field}' differs from plugin.json`);
  }
  if (!claude.description || typeof claude.description !== "string" || !claude.description.trim()) {
    errors.push(`Claude plugin '${entry.name}' is missing a valid 'description'`);
  }
  if (!fs.existsSync(path.join(pluginRoot, "skills"))) errors.push("Claude plugin source has no skills/ directory");
  for (const name of FORBIDDEN_AT_PLUGIN_ROOT) {
    if (fs.existsSync(path.join(pluginRoot, name))) errors.push(`Claude plugin root must not ship '${name}'`);
  }
}

function validateClaudeMarketplace(root, manifest, errors) {
  const marketplace = readJson(path.join(root, ".claude-plugin", "marketplace.json"), ".claude-plugin/marketplace.json", errors);
  if (!marketplace) return;
  for (const field of ["name", "owner", "plugins"]) {
    if (!marketplace[field]) errors.push(`marketplace.json is missing '${field}'`);
  }
  if (!Array.isArray(marketplace.plugins)) {
    errors.push("marketplace.json 'plugins' must be an array");
    return;
  }
  const local = marketplace.plugins.filter((entry) => typeof entry?.source === "string");
  if (!local.length) errors.push("marketplace.json has no local plugin entry");
  for (const entry of local) validateLocalEntry(root, manifest, entry, errors);
}

function relativeFiles(dir) {
  return walkFiles([dir], { skip: ["__pycache__"] }).map((file) => path.relative(dir, file).split(path.sep).join("/"));
}

function compareSkillTree(sourceDir, targetDir, label, errors) {
  const source = new Set(relativeFiles(sourceDir));
  const target = new Set(relativeFiles(targetDir));
  for (const file of source) if (!target.has(file)) errors.push(`${label}/${file} is missing; run pnpm run plugins:generate`);
  for (const file of target) if (!source.has(file)) errors.push(`${label}/${file} is stale; run pnpm run plugins:generate`);
  for (const file of source) {
    if (!target.has(file)) continue;
    if (!fs.readFileSync(path.join(sourceDir, file)).equals(fs.readFileSync(path.join(targetDir, file)))) {
      errors.push(`${label}/${file} differs from .agents/skills; run pnpm run plugins:generate`);
    }
  }
}

// Generated packaging is only trustworthy when it reproduces: a skill rename in
// .agents that skips PLUGIN_CONTEXTS leaves plugins/ shipping retired skills.
export function validateGeneratedPlugins(root, errors) {
  const pluginsRoot = path.join(root, "plugins");
  const sourceSkills = path.join(root, ".agents", "skills");
  // Fixtures and non-catalog repositories have no skills to reproduce; the other
  // validators already require a populated catalog from this repository.
  const catalogued =
    fs.existsSync(sourceSkills) &&
    fs.readdirSync(sourceSkills, { withFileTypes: true }).some((entry) => entry.isDirectory());
  if (!fs.existsSync(pluginsRoot) || !catalogued) return;
  try {
    validatePartition(root);
  } catch (error) {
    errors.push(error.message);
    return;
  }

  const marketplace = readJson(
    path.join(root, ".claude-plugin", "marketplace.json"),
    ".claude-plugin/marketplace.json",
    errors,
  );
  const marketplacePlugins = Array.isArray(marketplace?.plugins) ? marketplace.plugins : [];

  const generated = fs
    .readdirSync(pluginsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  for (const key of generated) {
    if (!(key in PLUGIN_CONTEXTS)) {
      errors.push(`plugins/${key}/ is not a PLUGIN_CONTEXTS key; run pnpm run plugins:generate`);
    }
  }

  for (const [key, context] of Object.entries(PLUGIN_CONTEXTS)) {
    const pluginManifest = readJson(
      path.join(pluginsRoot, key, ".claude-plugin", "plugin.json"),
      `plugins/${key}/.claude-plugin/plugin.json`,
      errors,
    );
    if (pluginManifest) {
      for (const field of ["name", "displayName", "description"]) {
        if (pluginManifest[field] !== context[field]) {
          errors.push(`plugins/${key}/.claude-plugin/plugin.json '${field}' is stale; run pnpm run plugins:generate`);
        }
      }
      if (JSON.stringify(pluginManifest.keywords) !== JSON.stringify(context.keywords)) {
        errors.push(`plugins/${key}/.claude-plugin/plugin.json 'keywords' are stale; run pnpm run plugins:generate`);
      }
    }
    const marketEntry = marketplacePlugins.find((entry) => entry?.name === context.name);
    if (!marketEntry) {
      errors.push(`marketplace.json is missing '${context.name}'; run pnpm run plugins:generate`);
    } else if (marketEntry.description !== context.description) {
      errors.push(`marketplace.json description for '${context.name}' is stale; run pnpm run plugins:generate`);
    }

    const skillsDir = path.join(pluginsRoot, key, "skills");
    const present = fs.existsSync(skillsDir)
      ? fs.readdirSync(skillsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
      : [];
    for (const skill of present) {
      if (!context.skills.includes(skill)) {
        errors.push(`plugins/${key}/skills/${skill} is not in PLUGIN_CONTEXTS; run pnpm run plugins:generate`);
      }
    }
    for (const skill of context.skills) {
      const target = path.join(skillsDir, skill);
      if (!fs.existsSync(target)) {
        errors.push(`plugins/${key}/skills/${skill} is missing; run pnpm run plugins:generate`);
        continue;
      }
      compareSkillTree(path.join(root, ".agents", "skills", skill), target, `plugins/${key}/skills/${skill}`, errors);
    }
  }
}

export function validatePlugin(root) {
  const errors = [];
  const manifest = readJson(path.join(root, "plugin.json"), "plugin.json", errors);
  if (!manifest) return errors;
  for (const field of ["name", "description", "version", "license", "skills"]) {
    if (!manifest[field]) errors.push(`plugin.json is missing '${field}'`);
  }
  for (const field of ["skills", "agents"]) {
    if (manifest[field] && !fs.existsSync(path.join(root, manifest[field]))) {
      errors.push(`plugin.json '${field}' path does not exist: ${manifest[field]}`);
    }
  }
  validateClaudeMarketplace(root, manifest, errors);
  validateGeneratedPlugins(root, errors);
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = validatePlugin(process.cwd());
  if (errors.length) {
    console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
    process.exit(1);
  }
  console.log("Plugin manifests valid.");
}
