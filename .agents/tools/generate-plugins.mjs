// Generates every plugin artifact this repository ships from `.agents/plugins.yaml`.
//
// The YAML is the only hand-edited definition: the Claude and Codex marketplaces,
// the per-context manifests, the global manifests, opencode/contexts.json, the
// synchronized AGENTS.md/hooks copies, and the README/docs tables are all outputs.
// `--check` reports drift without writing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPluginConfig } from "./plugin-config.mjs";
import { CONTEXT_TABLE_MARKERS, replaceTable } from "./plugin-tables.mjs";
import { isUnshippedName, walkFiles } from "./walk-files.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ANTIGRAVITY_SCHEMA = "https://antigravity.google/schemas/v1/plugin.json";

export { loadPluginConfig } from "./plugin-config.mjs";

function copyDirectory(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (isUnshippedName(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirectory(srcPath, destPath);
    else fs.copyFileSync(srcPath, destPath);
  }
}

// The partition must match the skills on disk exactly: a rename that lands in
// `.agents/skills` without a context here used to ship stale `plugins/` output.
export function validatePartition(root = REPO_ROOT, contexts = loadPluginConfig(root).contexts) {
  const skillsRoot = path.join(root, ".agents", "skills");
  const available = new Set(
    fs
      .readdirSync(skillsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !isUnshippedName(entry.name))
      .map((entry) => entry.name),
  );
  const assigned = new Map();
  for (const [key, context] of Object.entries(contexts)) {
    for (const skill of context.skills) {
      if (!available.has(skill)) throw new Error(`Context '${key}' references non-existent skill: ${skill}`);
      if (assigned.has(skill)) {
        const owner = assigned.get(skill);
        throw new Error(
          owner === key
            ? `Skill '${skill}' is listed twice in context '${key}'`
            : `Skill '${skill}' is mapped by both '${owner}' and '${key}'`,
        );
      }
      assigned.set(skill, key);
    }
  }
  const missing = [...available].filter((skill) => !assigned.has(skill));
  if (missing.length > 0) throw new Error(`Skills not mapped to any plugin context: ${missing.join(", ")}`);
  return assigned.size;
}

export function renderPluginTable(config, count) {
  const global = config.global;
  const rows = [
    `| \`${global.name}@${config.marketplace.name}\` | ${global.displayName} | All ${count} skills | ${global.description.replaceAll("{count}", String(count))} |`,
  ];
  for (const context of Object.values(config.contexts)) {
    const skills = context.skills.map((skill) => `\`${skill}\``).join(", ");
    rows.push(`| \`${context.name}@${config.marketplace.name}\` | ${context.displayName} | ${context.skills.length} | ${context.description}<br>Skills: ${skills} |`);
  }
  return ["| Plugin | Name | Skills | What's inside |", "|---|---|---|---|", ...rows].join("\n");
}

// The first column is human wording that cannot be derived from displayName
// without changing case, so each shipped plugin id keeps its README label.
const CONTEXT_LABELS = {
  "juninmd-core": "Core workflow",
  "juninmd-web": "Web UI",
  "juninmd-mobile": "Mobile & desktop",
  "juninmd-creative": "Creative & 3D",
  "juninmd-backend": "Backend & data",
  "juninmd-devops": "Cloud & DevOps",
  "juninmd-ai": "AI & research",
  juninmd: "**Global**",
};

function contextLabel(pluginId, contextKey) {
  const label = CONTEXT_LABELS[pluginId];
  if (label) return label;
  const where = contextKey ? `Context '${contextKey}' (${pluginId})` : `Plugin '${pluginId}'`;
  throw new Error(`${where} has no context table label; add it to CONTEXT_LABELS in .agents/tools/generate-plugins.mjs`);
}

export function renderContextTable(config, count) {
  const rows = [];
  for (const [key, context] of Object.entries(config.contexts)) {
    rows.push(`| ${contextLabel(context.name, key)} | \`${context.name}\` | ${context.skills.length} |`);
  }
  rows.push(`| ${contextLabel(config.global.name)} | \`${config.global.name}\` | **${count}** |`);
  return ["| Context | Plugin id | Skills |", "|---|---|---|", ...rows].join("\n");
}

export function generatePlugins(root = REPO_ROOT, { check = false, log = console.log } = {}) {
  const config = loadPluginConfig(root);
  const contexts = config.contexts;
  const total = validatePartition(root, contexts);
  const rootManifest = JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8"));
  const { version, author, homepage, repository, license } = rootManifest;
  const globalDescription = config.global.description.replaceAll("{count}", String(total));
  const changes = [];

  const emit = (file, content, mode) => {
    const absolute = path.isAbsolute(file) ? file : path.join(root, file);
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    const expected = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    if (check) {
      if (!fs.existsSync(absolute) || !fs.readFileSync(absolute).equals(expected)) changes.push(relative);
      return;
    }
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, expected);
    if (mode !== undefined && process.platform !== "win32") fs.chmodSync(absolute, mode);
  };
  const emitJson = (file, value) => emit(file, `${JSON.stringify(value, null, 2)}\n`);

  const agentsSource = path.join(root, ".agents", "AGENTS.md");
  const hooksSource = path.join(root, ".agents", "hooks");
  const hasAgents = fs.existsSync(agentsSource);
  const hasHooks = fs.existsSync(hooksSource);
  const agentsContent = hasAgents ? fs.readFileSync(agentsSource) : null;
  const hookFiles = hasHooks
    ? walkFiles([hooksSource]).map((file) => {
        const relative = path.relative(hooksSource, file).split(path.sep).join("/");
        const executable = relative === "session-start" || relative.endsWith(".sh") || relative.endsWith(".cmd");
        return { relative, content: fs.readFileSync(file), mode: executable ? 0o755 : undefined };
      })
    : [];

  const pluginsDir = path.join(root, "plugins");
  const resolvedRoot = path.resolve(root);
  const resolvedPlugins = path.resolve(pluginsDir);
  if (!resolvedPlugins.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Refusing to remove generated plugins outside the provided root: ${resolvedPlugins}`);
  }
  if (!check) {
    fs.rmSync(resolvedPlugins, { recursive: true, force: true });
    fs.mkdirSync(pluginsDir, { recursive: true });
  }

  const marketplacePlugins = [
    { name: config.global.name, source: "./.agents", description: globalDescription, version },
  ];
  const codexPlugins = [
    {
      name: config.global.name,
      source: { source: "local", path: "./.agents" },
      policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
      category: "Coding",
    },
  ];
  const opencodePlugins = {};

  for (const [key, context] of Object.entries(contexts)) {
    const contextDir = path.join(pluginsDir, key);
    const skillsDest = path.join(contextDir, "skills");
    if (!check) {
      fs.mkdirSync(path.join(contextDir, ".claude-plugin"), { recursive: true });
      fs.mkdirSync(skillsDest, { recursive: true });
    }
    for (const skill of context.skills) {
      const source = path.join(root, ".agents", "skills", skill);
      if (check) {
        const target = path.join(skillsDest, skill);
        for (const file of walkFiles([source])) {
          const relative = path.relative(source, file);
          emit(path.join(target, relative), fs.readFileSync(file));
        }
      } else {
        copyDirectory(source, path.join(skillsDest, skill));
      }
    }
    if (agentsContent !== null) emit(path.join(contextDir, "AGENTS.md"), agentsContent);
    for (const hook of hookFiles) emit(path.join(contextDir, "hooks", hook.relative), hook.content, hook.mode);

    const contextManifest = {
      name: context.name,
      displayName: context.displayName,
      description: context.description,
      version,
      author,
      homepage,
      repository,
      license,
      keywords: context.keywords,
    };
    if (hasHooks) contextManifest.hooks = "./hooks/hooks.json";
    emitJson(path.join(contextDir, ".claude-plugin", "plugin.json"), contextManifest);
    emitJson(path.join(contextDir, ".antigravity-plugin", "plugin.json"), {
      $schema: ANTIGRAVITY_SCHEMA,
      name: context.name,
      displayName: context.displayName,
      version,
      description: context.description,
      author,
      homepage,
      license,
    });

    marketplacePlugins.push({ name: context.name, source: `./plugins/${key}`, description: context.description, version });
    codexPlugins.push({
      name: context.name,
      source: { source: "local", path: `./plugins/${key}` },
      policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
      category: "Coding",
    });
    opencodePlugins[context.name] = context.skills;
  }

  // Claude Code and Codex both read this marketplace; string sources stay portable.
  const marketplacePath = path.join(root, ".claude-plugin", "marketplace.json");
  const marketplace = JSON.parse(fs.readFileSync(marketplacePath, "utf8"));
  marketplace.name = config.marketplace.name;
  marketplace.description = config.marketplace.description;
  marketplace.plugins = marketplacePlugins;
  emitJson(marketplacePath, marketplace);

  // Codex resolves source.path against the repository root, not against .agents/plugins/.
  emitJson(path.join(root, ".agents", "plugins", "marketplace.json"), {
    name: config.marketplace.name,
    interface: { displayName: config.global.displayName },
    plugins: codexPlugins,
  });

  // The global plugin lives in .agents, so its manifest mirrors the bundle as well.
  const globalManifestPath = path.join(root, ".agents", ".claude-plugin", "plugin.json");
  const globalManifest = JSON.parse(fs.readFileSync(globalManifestPath, "utf8"));
  globalManifest.displayName = config.global.displayName;
  globalManifest.description = globalDescription;
  globalManifest.keywords = config.global.keywords;
  if (hasHooks) globalManifest.hooks = "./hooks/hooks.json";
  emitJson(globalManifestPath, globalManifest);
  emitJson(path.join(root, ".agents", ".antigravity-plugin", "plugin.json"), {
    $schema: ANTIGRAVITY_SCHEMA,
    name: config.global.name,
    displayName: config.global.displayName,
    version,
    description: globalDescription,
    author,
    homepage,
    license,
  });

  rootManifest.description = globalDescription;
  emitJson(path.join(root, "plugin.json"), rootManifest);

  // Generated so the OpenCode plugin needs no YAML parser at runtime.
  emitJson(path.join(root, "opencode", "contexts.json"), { global: config.global.name, plugins: opencodePlugins });

  const table = renderPluginTable(config, total);
  replaceTable(path.join(root, "README.md"), table, emit);
  replaceTable(path.join(root, "docs", "getting-started.md"), table, emit);
  replaceTable(
    path.join(root, "README.md"),
    renderContextTable(config, total),
    emit,
    CONTEXT_TABLE_MARKERS,
    "contexts",
  );

  if (check) {
    // Any file present under plugins/ that generation would not write is drift.
    const generated = new Set(
      Object.keys(contexts).flatMap((key) =>
        [
          ...contexts[key].skills.flatMap((skill) => {
            const source = path.join(root, ".agents", "skills", skill);
            return walkFiles([source]).map((file) =>
              `plugins/${key}/skills/${skill}/${path.relative(source, file).split(path.sep).join("/")}`,
            );
          }),
          `plugins/${key}/.claude-plugin/plugin.json`,
          `plugins/${key}/.antigravity-plugin/plugin.json`,
          ...(hasAgents ? [`plugins/${key}/AGENTS.md`] : []),
          ...hookFiles.map((hook) => `plugins/${key}/hooks/${hook.relative}`),
        ],
      ),
    );
    for (const file of walkFiles([pluginsDir])) {
      const relative = path.relative(root, file).split(path.sep).join("/");
      if (!generated.has(relative) && !changes.includes(relative)) changes.push(relative);
    }
    for (const relative of changes.sort()) log(`changed  ${relative}`);
    if (!changes.length) log("Plugin artifacts are current.");
    return { total, changes };
  }

  log(
    `Generated ${Object.keys(contexts).length} contextual plugins (${total} skills partitioned) alongside the '${config.global.name}' bundle.`,
  );
  return { total, changes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const { changes } = generatePlugins(REPO_ROOT, { check });
  if (check && changes.length) process.exitCode = 1;
}
