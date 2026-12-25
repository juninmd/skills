import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPluginConfig, renderContextTable, renderPluginTable, validatePartition } from "./generate-plugins.mjs";
import { checkContextTable, checkTable } from "./plugin-tables.mjs";
import { walkFiles } from "./walk-files.mjs";

const SHARED_FIELDS = ["version", "description", "license"];
// Components a consumer's Claude Code would auto-apply. Hooks are limited to the
// synchronized SessionStart hook validated below; other root config stays out.
const FORBIDDEN_AT_PLUGIN_ROOT = ["settings.json", ".mcp.json", ".lsp.json"];
const ANTIGRAVITY_SCHEMA = "https://antigravity.google/schemas/v1/plugin.json";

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
  return walkFiles([dir]).map((file) => path.relative(dir, file).split(path.sep).join("/"));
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

function compareHookTree(sourceDir, targetDir, label, errors) {
  if (!fs.existsSync(targetDir)) {
    errors.push(`${label} is missing; run pnpm run plugins:generate`);
    return;
  }
  const source = new Set(relativeFiles(sourceDir));
  const target = new Set(relativeFiles(targetDir));
  for (const file of source) if (!target.has(file)) errors.push(`${label}/${file} is missing; run pnpm run plugins:generate`);
  for (const file of target) if (!source.has(file)) errors.push(`${label}/${file} is stale; run pnpm run plugins:generate`);
  for (const file of source) {
    if (!target.has(file)) continue;
    if (!fs.readFileSync(path.join(sourceDir, file)).equals(fs.readFileSync(path.join(targetDir, file)))) {
      errors.push(`${label}/${file} differs from .agents/hooks; run pnpm run plugins:generate`);
    }
  }
}

function compareAgentsCopy(root, pluginRoot, label, errors) {
  const source = path.join(root, ".agents", "AGENTS.md");
  const target = path.join(pluginRoot, "AGENTS.md");
  if (!fs.existsSync(source)) {
    if (fs.existsSync(target)) errors.push(`${label}/AGENTS.md is stale because .agents/AGENTS.md is missing; run pnpm run plugins:generate`);
    return;
  }
  if (!fs.existsSync(target)) {
    errors.push(`${label}/AGENTS.md is missing; run pnpm run plugins:generate`);
  } else if (!fs.readFileSync(source).equals(fs.readFileSync(target))) {
    errors.push(`${label}/AGENTS.md differs from .agents/AGENTS.md; run pnpm run plugins:generate`);
  }
}

function validateHookSource(hooksSource, errors) {
  const hooksJson = readJson(path.join(hooksSource, "hooks.json"), ".agents/hooks/hooks.json", errors);
  if (hooksJson) {
    const entries = hooksJson.hooks?.SessionStart;
    if (!Array.isArray(entries) || entries.length === 0) {
      errors.push(".agents/hooks/hooks.json must define a SessionStart hook");
    } else {
      const commands = entries.flatMap((entry) => (Array.isArray(entry?.hooks) ? entry.hooks : []));
      if (!commands.some((command) => command?.type === "command" && typeof command.command === "string" && command.command.includes("run-hook.cmd"))) {
        errors.push(".agents/hooks/hooks.json must run hooks/run-hook.cmd");
      }
    }
  }
  for (const file of ["run-hook.cmd", "session-start", "session-start.mjs"]) {
    if (!fs.existsSync(path.join(hooksSource, file))) errors.push(`.agents/hooks/${file} is missing`);
  }
}

// Generated packaging is only trustworthy when it reproduces: a skill rename in
// .agents that skips the YAML leaves plugins/ shipping retired skills.
export function validateGeneratedPlugins(root, errors) {
  const pluginsRoot = path.join(root, "plugins");
  const sourceSkills = path.join(root, ".agents", "skills");
  // Fixtures and non-catalog repositories have no skills to reproduce; the other
  // validators already require a populated catalog from this repository.
  const catalogued =
    fs.existsSync(sourceSkills) &&
    fs.readdirSync(sourceSkills, { withFileTypes: true }).some((entry) => entry.isDirectory());
  if (!fs.existsSync(pluginsRoot) || !catalogued) return;
  let config;
  try {
    config = loadPluginConfig(root);
    validatePartition(root, config.contexts);
  } catch (error) {
    errors.push(error.message);
    return;
  }
  const contexts = config.contexts;
  const count = Object.values(contexts).reduce((total, context) => total + context.skills.length, 0);
  const globalDescription = config.global.description.replaceAll("{count}", String(count));
  const agentsSource = path.join(root, ".agents", "AGENTS.md");
  const hooksSource = path.join(root, ".agents", "hooks");
  const hasAgents = fs.existsSync(agentsSource);
  const hasHooks = fs.existsSync(hooksSource);
  if (hasHooks) validateHookSource(hooksSource, errors);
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
    if (!(key in contexts)) errors.push(`plugins/${key}/ is not a plugins.yaml context; run pnpm run plugins:generate`);
  }

  for (const [key, context] of Object.entries(contexts)) {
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
      if (hasHooks && pluginManifest.hooks !== "./hooks/hooks.json") {
        errors.push(`plugins/${key}/.claude-plugin/plugin.json 'hooks' is stale; run pnpm run plugins:generate`);
      }
    }
    if (hasAgents) compareAgentsCopy(root, path.join(pluginsRoot, key), `plugins/${key}`, errors);
    else if (fs.existsSync(path.join(pluginsRoot, key, "AGENTS.md"))) {
      errors.push(`plugins/${key}/AGENTS.md is stale because .agents/AGENTS.md is missing; run pnpm run plugins:generate`);
    }
    if (hasHooks) compareHookTree(hooksSource, path.join(pluginsRoot, key, "hooks"), `plugins/${key}/hooks`, errors);
    else if (fs.existsSync(path.join(pluginsRoot, key, "hooks"))) {
      errors.push(`plugins/${key}/hooks is stale because .agents/hooks is missing; run pnpm run plugins:generate`);
    }
    const antigravity = readJson(
      path.join(pluginsRoot, key, ".antigravity-plugin", "plugin.json"),
      `plugins/${key}/.antigravity-plugin/plugin.json`,
      errors,
    );
    if (antigravity) {
      const expected = {
        $schema: ANTIGRAVITY_SCHEMA,
        name: context.name,
        displayName: context.displayName,
        version: pluginManifest?.version,
        description: context.description,
        homepage: pluginManifest?.homepage,
        license: pluginManifest?.license,
        author: JSON.stringify(pluginManifest?.author),
      };
      for (const [field, value] of Object.entries(expected)) {
        const actual = field === "author" ? JSON.stringify(antigravity.author) : antigravity[field];
        if (actual !== value) {
          errors.push(`plugins/${key}/.antigravity-plugin/plugin.json '${field}' is stale; run pnpm run plugins:generate`);
        }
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
        errors.push(`plugins/${key}/skills/${skill} is not in plugins.yaml; run pnpm run plugins:generate`);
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

  validateCodexMarketplace(root, config, marketplace, errors);
  validateGlobalManifests(root, config, globalDescription, marketplace, errors);
  validateOpencodeContexts(root, config, errors);
  checkTable(root, path.join(root, "README.md"), renderPluginTable(config, count), errors);
  checkTable(root, path.join(root, "docs", "getting-started.md"), renderPluginTable(config, count), errors);
  try {
    checkContextTable(root, path.join(root, "README.md"), renderContextTable(config, count), errors);
  } catch (error) {
    errors.push(error.message);
  }
}

function validateCodexMarketplace(root, config, marketplace, errors) {
  const codex = readJson(path.join(root, ".agents", "plugins", "marketplace.json"), ".agents/plugins/marketplace.json", errors);
  if (!codex) return;
  if (codex.name !== config.marketplace.name) errors.push(".agents/plugins/marketplace.json 'name' is stale; run pnpm run plugins:generate");
  if (codex.interface?.displayName !== config.global.displayName) {
    errors.push(".agents/plugins/marketplace.json 'interface.displayName' is stale; run pnpm run plugins:generate");
  }
  const entries = Array.isArray(codex.plugins) ? codex.plugins : [];
  const claudeEntries = Array.isArray(marketplace?.plugins) ? marketplace.plugins : [];
  if (entries.length !== claudeEntries.length) {
    errors.push(".agents/plugins/marketplace.json plugin count differs from marketplace.json; run pnpm run plugins:generate");
  }
  for (const claudeEntry of claudeEntries) {
    const entry = entries.find((candidate) => candidate?.name === claudeEntry.name);
    if (!entry) {
      errors.push(`.agents/plugins/marketplace.json is missing '${claudeEntry.name}'; run pnpm run plugins:generate`);
      continue;
    }
    const source = typeof entry.source === "string" ? entry.source : entry.source?.path;
    if (source !== claudeEntry.source) {
      errors.push(`.agents/plugins/marketplace.json path for '${claudeEntry.name}' differs from marketplace.json; run pnpm run plugins:generate`);
    }
  }
  for (const entry of entries) {
    if (!claudeEntries.some((claudeEntry) => claudeEntry.name === entry?.name)) {
      errors.push(`.agents/plugins/marketplace.json has extra '${entry?.name}'; run pnpm run plugins:generate`);
    }
  }
}

function validateGlobalManifests(root, config, globalDescription, marketplace, errors) {
  const globalManifest = readJson(path.join(root, ".agents", ".claude-plugin", "plugin.json"), ".agents/.claude-plugin/plugin.json", errors);
  if (globalManifest) {
    if (globalManifest.displayName !== config.global.displayName) {
      errors.push(".agents/.claude-plugin/plugin.json 'displayName' is stale; run pnpm run plugins:generate");
    }
    if (globalManifest.description !== globalDescription) {
      errors.push(".agents/.claude-plugin/plugin.json 'description' is stale; run pnpm run plugins:generate");
    }
    if (JSON.stringify(globalManifest.keywords) !== JSON.stringify(config.global.keywords)) {
      errors.push(".agents/.claude-plugin/plugin.json 'keywords' are stale; run pnpm run plugins:generate");
    }
    if (fs.existsSync(path.join(root, ".agents", "hooks")) && globalManifest.hooks !== "./hooks/hooks.json") {
      errors.push(".agents/.claude-plugin/plugin.json 'hooks' is stale; run pnpm run plugins:generate");
    }
  }
  const rootManifest = readJson(path.join(root, "plugin.json"), "plugin.json", errors);
  if (rootManifest && rootManifest.description !== globalDescription) {
    errors.push("plugin.json 'description' differs from the global plugin description; run pnpm run plugins:generate");
  }
  const globalEntry = marketplace?.plugins?.find((entry) => entry?.name === config.global.name);
  if (globalEntry && globalEntry.description !== globalDescription) {
    errors.push(`marketplace.json description for '${config.global.name}' is stale; run pnpm run plugins:generate`);
  }
  const antigravity = readJson(path.join(root, ".agents", ".antigravity-plugin", "plugin.json"), ".agents/.antigravity-plugin/plugin.json", errors);
  if (antigravity) {
    const expected = {
      $schema: ANTIGRAVITY_SCHEMA,
      name: config.global.name,
      displayName: config.global.displayName,
      version: rootManifest?.version,
      description: globalDescription,
      homepage: rootManifest?.homepage,
      license: rootManifest?.license,
      author: JSON.stringify(rootManifest?.author),
    };
    for (const [field, value] of Object.entries(expected)) {
      const actual = field === "author" ? JSON.stringify(antigravity.author) : antigravity[field];
      if (actual !== value) errors.push(`.agents/.antigravity-plugin/plugin.json '${field}' is stale; run pnpm run plugins:generate`);
    }
  }
}

function validateOpencodeContexts(root, config, errors) {
  const contexts = readJson(path.join(root, "opencode", "contexts.json"), "opencode/contexts.json", errors);
  if (!contexts) return;
  const expected = {
    global: config.global.name,
    plugins: Object.fromEntries(Object.values(config.contexts).map((context) => [context.name, context.skills])),
  };
  if (JSON.stringify(contexts) !== JSON.stringify(expected)) {
    errors.push("opencode/contexts.json is stale; run pnpm run plugins:generate");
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
