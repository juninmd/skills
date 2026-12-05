import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const AGENTS_ROOT = path.join(REPO_ROOT, ".agents");
const SKILLS_ROOT = path.join(AGENTS_ROOT, "skills");
const PLUGINS_DIR = path.join(REPO_ROOT, "plugins");

export const PLUGIN_CONTEXTS = {
  core: {
    name: "juninmd-core",
    displayName: "JuninMD Core Workflow",
    description: "Core software development lifecycle: planning, onboarding, git, review, refactoring, testing, CI healing, and documentation.",
    keywords: ["workflow", "planning", "code-review", "refactoring", "git", "testing", "ci", "documentation"],
    skills: [
      "starting-dev",
      "finishing-dev",
      "ci-healing",
      "homologate",
      "git-workflow",
      "requirements-planning",
      "code-review",
      "refactoring",
      "test-engineering",
      "documentation",
      "readme-standard",
    ],
  },
  web: {
    name: "juninmd-web",
    displayName: "JuninMD Web & Mobile",
    description: "Frontend, mobile, desktop, and design engineering: React, Next.js, Vite, Tailwind, Web Vitals, React Native, Flutter, Android, iOS Swift, Tauri, motion, and 3D.",
    keywords: ["frontend", "react", "nextjs", "web-vitals", "react-native", "flutter", "android", "ios", "swift", "tauri", "electron", "animation", "threejs"],
    skills: [
      "frontend-engineering",
      "web-vitals",
      "frontend-ui-audit",
      "motion-design",
      "react-native-expo",
      "flutter",
      "android-native",
      "ios-engineering",
      "electron-desktop",
      "tauri-desktop",
      "stack-selection",
      "motion-video",
      "threejs",
      "3d-models",
    ],
  },
  backend: {
    name: "juninmd-backend",
    displayName: "JuninMD Backend & Data",
    description: "Backend services, APIs, auth, databases, and architecture: Node, Python, Rust, Go, .NET, package management, tooling, and modding.",
    keywords: ["backend", "api", "auth", "database", "sql", "architecture", "typescript", "python", "rust", "go", "dotnet", "packages", "cli"],
    skills: [
      "backend-systems",
      "typescript",
      "rust-engineering",
      "go-engineering",
      "python-engineering",
      "dotnet-engineering",
      "auth-and-identity",
      "data-engineering",
      "software-architecture",
      "package-management",
      "tooling-dev",
      "bot-engineering",
      "goldsrc-modding",
    ],
  },
  devops: {
    name: "juninmd-devops",
    displayName: "JuninMD Cloud & DevOps",
    description: "Cloud infrastructure, CI/CD, containers, observability, product analytics, performance, FinOps, automated releases, and security.",
    keywords: ["cloud", "devops", "kubernetes", "docker", "ci-cd", "observability", "finops", "security", "performance"],
    skills: [
      "cloud-devops",
      "observability",
      "product-analytics",
      "performance-engineering",
      "ci-speed",
      "finops-cost",
      "security-ops",
      "release-autoupdate",
    ],
  },
  ai: {
    name: "juninmd-ai",
    displayName: "JuninMD AI & Agents",
    description: "AI agent architecture, MCP servers, AI evals, subagent orchestration, skill authoring, research, local dubbing, and AI radar.",
    keywords: ["ai", "agents", "mcp", "evals", "subagents", "skills", "radar", "llm", "dubbing"],
    skills: [
      "agent-engineering",
      "mcp-server",
      "ai-evals",
      "agent-orchestration",
      "skill-authoring",
      "web-research",
      "rea",
      "radar-ia",
      "peer-benchmark",
      "x-post-reading",
      "local-dubbing",
    ],
  },
};

function copyDirectory(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === "__pycache__") continue; // interpreter cache, never shipped
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// The partition must match the skills on disk exactly: a rename that lands in
// `.agents/skills` without a context here used to ship stale `plugins/` output.
export function validatePartition(root = REPO_ROOT, contexts = PLUGIN_CONTEXTS) {
  const skillsRoot = path.join(root, ".agents", "skills");
  const available = new Set(
    fs
      .readdirSync(skillsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name),
  );
  const assigned = new Map();
  for (const [key, context] of Object.entries(contexts)) {
    for (const skill of context.skills) {
      if (!available.has(skill)) {
        throw new Error(`Context '${key}' references non-existent skill: ${skill}`);
      }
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
  if (missing.length > 0) {
    throw new Error(`Skills not mapped to any plugin context: ${missing.join(", ")}`);
  }
  return assigned.size;
}

export function generatePlugins(root = REPO_ROOT) {
  const totalMappedSkills = validatePartition(root);
  const rootManifest = JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8"));
  const version = rootManifest.version;
  const license = rootManifest.license;
  const author = rootManifest.author;

  const pluginsDir = path.join(root, "plugins");
  const resolvedRoot = path.resolve(root);
  const resolvedPlugins = path.resolve(pluginsDir);
  if (!resolvedPlugins.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Refusing to remove generated plugins outside the provided root: ${resolvedPlugins}`);
  }
  fs.rmSync(resolvedPlugins, { recursive: true, force: true });
  fs.mkdirSync(pluginsDir, { recursive: true });

  const marketplacePlugins = [
    {
      name: "juninmd",
      source: "./.agents",
      description: `Complete bundle: all ${totalMappedSkills} production-grade engineering skills.`,
      version,
    },
  ];

  for (const [key, ctx] of Object.entries(PLUGIN_CONTEXTS)) {
    const contextDir = path.join(pluginsDir, key);
    const claudeDir = path.join(contextDir, ".claude-plugin");
    const skillsDest = path.join(contextDir, "skills");

    fs.mkdirSync(claudeDir, { recursive: true });
    fs.mkdirSync(skillsDest, { recursive: true });

    // 1. Copy designated skills
    for (const skill of ctx.skills) {
      copyDirectory(path.join(root, ".agents", "skills", skill), path.join(skillsDest, skill));
    }

    // 2. Write plugin.json for the context
    const pluginJson = {
      name: ctx.name,
      displayName: ctx.displayName,
      description: ctx.description,
      version,
      author,
      homepage: rootManifest.homepage,
      repository: rootManifest.repository,
      license,
      keywords: ctx.keywords,
    };
    fs.writeFileSync(
      path.join(claudeDir, "plugin.json"),
      JSON.stringify(pluginJson, null, 2) + "\n"
    );

    // 3. Register in marketplace
    marketplacePlugins.push({
      name: ctx.name,
      source: `./plugins/${key}`,
      description: ctx.description,
      version,
    });
  }

  // Write updated marketplace.json
  const marketplacePath = path.join(root, ".claude-plugin", "marketplace.json");
  const marketplace = JSON.parse(fs.readFileSync(marketplacePath, "utf8"));
  marketplace.plugins = marketplacePlugins;
  fs.writeFileSync(marketplacePath, JSON.stringify(marketplace, null, 2) + "\n");

  console.log(
    `Generated ${Object.keys(PLUGIN_CONTEXTS).length} contextual plugins (${totalMappedSkills} skills partitioned) alongside master 'juninmd' bundle.`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generatePlugins();
}
