import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { generatePlugins, loadPluginConfig } from "./generate-plugins.mjs";
import { validatePlugin } from "./validate-plugin.mjs";

const manifest = { name: "sample-skills", description: "Sample plugin.", version: "1.2.3", license: "MIT", skills: ".agents/skills" };
const CONFIG = loadPluginConfig(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."));

function createRepo({ source = "./.agents", claude = {}, entry = {}, extraPlugins = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plugin-validator-"));
  const write = (file, value) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), JSON.stringify(value));
  };
  fs.mkdirSync(path.join(root, ".agents/skills"), { recursive: true });
  write("plugin.json", manifest);
  write(".agents/.claude-plugin/plugin.json", { name: "sample", description: "Sample plugin.", version: "1.2.3", license: "MIT", ...claude });
  write(".claude-plugin/marketplace.json", {
    name: "skills",
    owner: { name: "Owner" },
    plugins: [{ name: "sample", source, version: "1.2.3", ...entry }, ...extraPlugins],
  });
  return root;
}

const errorsOf = (root) => validatePlugin(root).join("\n");

test("a Claude plugin in a subdirectory that mirrors plugin.json passes", () => {
  assert.deepEqual(validatePlugin(createRepo()), []);
});

test("sourcing the repository root fails because install copies node_modules", () => {
  assert.match(errorsOf(createRepo({ source: "./" })), /must be a \.\/subdirectory/);
});

test("a source escaping the repository fails", () => {
  assert.match(errorsOf(createRepo({ source: "./../elsewhere" })), /must be a \.\/subdirectory/);
});

test("a backslash source that escapes the repository on Windows fails", () => {
  assert.match(errorsOf(createRepo({ source: String.raw`./.agents\..\..\outside` })), /must be a \.\/subdirectory/);
});

test("a source that resolves back to the repository root fails", () => {
  assert.match(errorsOf(createRepo({ source: "./.agents/.." })), /must be a \.\/subdirectory/);
});

test("a non-array plugins field reports an error instead of crashing validation", () => {
  const root = createRepo();
  fs.writeFileSync(path.join(root, ".claude-plugin/marketplace.json"), JSON.stringify({ name: "skills", owner: { name: "Owner" }, plugins: { sample: {} } }));
  assert.match(errorsOf(root), /'plugins' must be an array/);
});

test("a remote object source is allowed next to the local plugin", () => {
  const remote = { name: "remote", source: { source: "github", repo: "owner/repo" } };
  assert.deepEqual(validatePlugin(createRepo({ extraPlugins: [remote] })), []);
});

test("a release that drifts from plugin.json fails so every client ships the same version", () => {
  assert.match(errorsOf(createRepo({ claude: { version: "9.9.9" } })), /'version' differs/);
});

test("a marketplace entry whose name differs from its manifest fails because installs use that id", () => {
  assert.match(errorsOf(createRepo({ entry: { name: "other" } })), /differs from marketplace entry/);
});

test("a plugin root still rejects auto-applied client config files", () => {
  const root = createRepo();
  fs.writeFileSync(path.join(root, ".agents/settings.json"), "{}");
  assert.match(errorsOf(root), /must not ship 'settings\.json'/);
});

test("a missing marketplace fails", () => {
  const root = createRepo();
  fs.rmSync(path.join(root, ".claude-plugin"), { recursive: true });
  assert.match(errorsOf(root), /marketplace\.json is missing/);
});

test("modular plugins with contextual descriptions pass when version and license match", () => {
  const root = createRepo();
  const subPluginDir = path.join(root, "plugins/web");
  fs.mkdirSync(path.join(subPluginDir, ".claude-plugin"), { recursive: true });
  fs.mkdirSync(path.join(subPluginDir, "skills"), { recursive: true });
  fs.mkdirSync(path.join(subPluginDir, "agents"), { recursive: true });
  fs.writeFileSync(
    path.join(subPluginDir, ".claude-plugin/plugin.json"),
    JSON.stringify({ name: "sample-web", description: "Web-specific skills", version: "1.2.3", license: "MIT" })
  );

  const marketPath = path.join(root, ".claude-plugin/marketplace.json");
  const market = JSON.parse(fs.readFileSync(marketPath, "utf8"));
  market.plugins.push({
    name: "sample-web",
    source: "./plugins/web",
    description: "Web-specific skills",
    version: "1.2.3",
  });
  fs.writeFileSync(marketPath, JSON.stringify(market));

  assert.deepEqual(validatePlugin(root), []);
});


function repoWithGeneratedPlugins() {
  const root = createRepo();
  fs.writeFileSync(
    path.join(root, ".agents", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "juninmd", description: manifest.description, version: manifest.version, license: manifest.license })
  );
  fs.mkdirSync(path.join(root, ".agents"), { recursive: true });
  fs.writeFileSync(path.join(root, ".agents", "plugins.yaml"), YAML.stringify(CONFIG));
  for (const context of Object.values(CONFIG.contexts)) {
    for (const skill of context.skills) {
      const dir = path.join(root, ".agents", "skills", skill, "references");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "procedure.md"), `canonical ${skill}`);
    }
  }
  generatePlugins(root, { log: () => {} });
  return root;
}

test("generated plugins that reproduce from .agents pass", () => {
  assert.deepEqual(validatePlugin(repoWithGeneratedPlugins()), []);
});

test("a generated skill that drifted from .agents fails", () => {
  const root = repoWithGeneratedPlugins();
  fs.appendFileSync(path.join(root, "plugins", "core", "skills", "starting-dev", "references", "procedure.md"), "drift");
  assert.match(validatePlugin(root).join("\n"), /differs from \.agents\/skills/);
});

test("a generated skill that no context maps fails", () => {
  const root = repoWithGeneratedPlugins();
  fs.mkdirSync(path.join(root, "plugins", "core", "skills", "ghost"), { recursive: true });
  assert.match(validatePlugin(root).join("\n"), /plugins\/core\/skills\/ghost is not in plugins\.yaml/);
});

test("a context skill missing from the generated plugins fails", () => {
  const root = repoWithGeneratedPlugins();
  fs.rmSync(path.join(root, "plugins", "web", "skills", "frontend-engineering"), { recursive: true });
  assert.match(validatePlugin(root).join("\n"), /plugins\/web\/skills\/frontend-engineering is missing/);
});
test("a generated manifest whose description drifted from plugins.yaml fails", () => {
  const root = repoWithGeneratedPlugins();
  const file = path.join(root, "plugins", "web", ".claude-plugin", "plugin.json");
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  fs.writeFileSync(file, JSON.stringify({ ...manifest, description: "stale text" }));
  assert.match(validatePlugin(root).join("\n"), /plugins\/web\/\.claude-plugin\/plugin\.json 'description' is stale/);
});

test("a marketplace entry whose description drifted from plugins.yaml fails", () => {
  const root = repoWithGeneratedPlugins();
  const file = path.join(root, ".claude-plugin", "marketplace.json");
  const market = JSON.parse(fs.readFileSync(file, "utf8"));
  market.plugins = market.plugins.map((entry) =>
    entry.name === "juninmd-web" ? { ...entry, description: "stale text" } : entry,
  );
  fs.writeFileSync(file, JSON.stringify(market));
  assert.match(validatePlugin(root).join("\n"), /marketplace\.json description for 'juninmd-web' is stale/);
});

test("a generated context directory that is no longer a plugins.yaml key fails", () => {
  const root = repoWithGeneratedPlugins();
  fs.mkdirSync(path.join(root, "plugins", "legacy", "skills"), { recursive: true });
  assert.match(validatePlugin(root).join("\n"), /plugins\/legacy\/ is not a plugins\.yaml context/);
});

test("a repository without a catalog skips the generated-tree comparison", () => {
  const root = createRepo();
  fs.mkdirSync(path.join(root, "plugins", "core", "skills", "stale"), { recursive: true });
  assert.deepEqual(validatePlugin(root), []);
});

test("an Antigravity manifest that drifted from plugins.yaml fails", () => {
  const root = repoWithGeneratedPlugins();
  const file = path.join(root, "plugins", "web", ".antigravity-plugin", "plugin.json");
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  fs.writeFileSync(file, JSON.stringify({ ...manifest, displayName: "stale" }));
  assert.match(validatePlugin(root).join("\n"), /plugins\/web\/\.antigravity-plugin\/plugin\.json 'displayName' is stale/);
});

test("a Codex marketplace path that differs from the Claude marketplace fails", () => {
  const root = repoWithGeneratedPlugins();
  const file = path.join(root, ".agents", "plugins", "marketplace.json");
  const codex = JSON.parse(fs.readFileSync(file, "utf8"));
  codex.plugins = codex.plugins.map((entry) => (entry.name === "juninmd-web" ? { ...entry, source: { source: "local", path: "./elsewhere" } } : entry));
  fs.writeFileSync(file, JSON.stringify(codex));
  assert.match(validatePlugin(root).join("\n"), /\.agents\/plugins\/marketplace\.json path for 'juninmd-web' differs/);
});

test("opencode/contexts.json that drifted from plugins.yaml fails", () => {
  const root = repoWithGeneratedPlugins();
  const file = path.join(root, "opencode", "contexts.json");
  const contexts = JSON.parse(fs.readFileSync(file, "utf8"));
  contexts.plugins[CONFIG.contexts.web.name] = ["frontend-engineering"];
  fs.writeFileSync(file, JSON.stringify(contexts));
  assert.match(validatePlugin(root).join("\n"), /opencode\/contexts\.json is stale/);
});

test("README and docs tables must match the generator output", () => {
  const root = repoWithGeneratedPlugins();
  const markers = "<!-- plugins:table:start -->\n<!-- plugins:table:end -->\n<!-- contexts:table:start -->\n<!-- contexts:table:end -->\n";
  for (const file of ["README.md", "docs/getting-started.md"]) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), `# sample\n\n${markers}`);
  }
  generatePlugins(root, { log: () => {} });
  assert.deepEqual(validatePlugin(root), []);
  fs.writeFileSync(path.join(root, "README.md"), `# sample\n\n<!-- plugins:table:start -->\n<!-- plugins:table:end -->\n`);
  assert.match(validatePlugin(root).join("\n"), /README\.md plugins table is stale/);
});

function repoWithReadmeContextTable() {
  const root = repoWithGeneratedPlugins();
  fs.writeFileSync(
    path.join(root, "README.md"),
    "# sample\n\n<!-- plugins:table:start -->\n<!-- plugins:table:end -->\n<!-- contexts:table:start -->\n<!-- contexts:table:end -->\n",
  );
  generatePlugins(root, { log: () => {} });
  return root;
}

test("a stale per-context count is reported with the plugin id and fix", () => {
  const root = repoWithReadmeContextTable();
  const file = path.join(root, "README.md");
  const stale = fs.readFileSync(file, "utf8").replace(
    /(\| `juninmd-core` \| )\d+( \|)/,
    (_, before, after) => `${before}12${after}`,
  );
  fs.writeFileSync(file, stale);
  const errors = validatePlugin(root).join("\n");
  assert.match(
    errors,
    /README\.md context table: juninmd-core says 12 skills, \.agents\/plugins\.yaml has 17; run pnpm run plugins:generate/,
  );
});

test("missing context table markers fail validation", () => {
  const root = repoWithGeneratedPlugins();
  fs.writeFileSync(path.join(root, "README.md"), "# sample\n\n| Context | Plugin id | Skills |\n");
  assert.match(validatePlugin(root).join("\n"), /README\.md is missing the contexts table markers; run pnpm run plugins:generate/);
});

test("a missing context table row fails validation", () => {
  const root = repoWithReadmeContextTable();
  const file = path.join(root, "README.md");
  const missing = fs.readFileSync(file, "utf8").replace(/\| Core workflow \| `juninmd-core` \| \d+ \|\n/, "");
  fs.writeFileSync(file, missing);
  assert.match(validatePlugin(root).join("\n"), /README\.md context table is missing row for juninmd-core/);
});
