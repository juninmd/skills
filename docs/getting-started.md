# Getting Started

## Install via symlink

The supported install links one checkout into every client, so edits in the repository are live without a reinstall. Instruction, command, and agent files are links; client config files that the client rewrites are merged into real files instead.

```bash
git clone https://github.com/juninmd/skills && cd skills
node .agents/tools/install.mjs --dry-run   # show the plan
node .agents/tools/install.mjs all         # or: claude | codex | agy | opencode | cursor | copilot
```

| Client | Skills | Instructions | Config |
|---|---|---|---|
| Claude Code | `~/.claude/skills/<name>` | `~/.claude/CLAUDE.md` | merged into `~/.claude/settings.json`, plus `~/.claude/commands/` and `~/.claude/agents/` |
| Codex | `~/.codex/skills/<name>` or `$CODEX_HOME/skills/<name>` | `~/.codex/AGENTS.md` or `$CODEX_HOME/AGENTS.md` | merged into `~/.codex/config.toml` (`$CODEX_HOME/config.toml` when set) |
| Antigravity (agy) | `~/.gemini/config/skills/<name>` | `~/.gemini/GEMINI.md` | — |
| opencode | `~/.config/opencode/skills/<name>` | `~/.config/opencode/AGENTS.md` | `~/.config/opencode/agents/<name>.md` |
| Cursor | `~/.cursor/skills/<name>` | — | — |
| Copilot CLI | `~/.copilot/skills/<name>` | — | — |

Existing real instruction files are renamed to `*.bak-<timestamp>` before linking. Links that point at retired skills are pruned. `--no-config` links skills and instructions only. On Windows, skill directories become junctions (no privilege needed); file links need Developer Mode or an elevated shell. Without it, `CLAUDE.md` and `GEMINI.md` get a one-line `@path` import stub that tracks the repo the same way; config merge writes a regular file and needs no symlink privilege.

Codex `config.toml` and Claude `settings.json` are never symlinked: the installer merges its template into the real file. TOML keys live in a `# BEGIN juninmd-skills managed config` block, and JSON key paths are recorded in a `settings.json.juninmd-managed.json` sidecar, so `codex plugin add` and Claude's own writes stay in your user portion. Keys and tables you already have are left alone. A symlinked config from an older install is migrated to a regular file with a `config.toml.juninmd-symlink.bak` backup. `node .agents/tools/install.mjs --uninstall-config` removes only the managed config and leaves skills, instructions, plugin state, and your comments intact. Antigravity and opencode link no mutable JSON/TOML config (`opencode.json` is not linked), so they have nothing to merge.

## OpenCode plugin

An OpenCode v2 plugin in `opencode/` registers every skill and the read-only review agent on load, so no symlinks are needed:

```jsonc
// ~/.config/opencode/opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/skills"]
}
```

```bash
opencode plugin add github:juninmd/skills   # or install the repository as a package
opencode debug agents                       # code-review is registered as a subagent
```

The plugin does not add operating instructions; run `node .agents/tools/install.mjs opencode` when you also want `~/.config/opencode/AGENTS.md`.

## Plugins

Every client reads the same generated catalogs: `.claude-plugin/marketplace.json` (Claude Code and Codex), `.agents/plugins/marketplace.json` (Codex), and one directory per context under `plugins/`. Generated plugins also carry a synchronized `AGENTS.md` and `hooks/` directory; Claude Code runs the `SessionStart` hook to deliver that `AGENTS.md` as additional context.

<!-- plugins:table:start -->
| Plugin | Name | Skills | What's inside |
|---|---|---|---|
| `juninmd@skills` | JuninMD All Skills | All 67 skills | For one install that covers everything: all 67 skills from the seven context plugins (workflow, web, mobile, creative, backend, DevOps, AI). Install it instead of them, never with them. |
| `juninmd-core@skills` | JuninMD Core Workflow | 19 | For prompt verification, planning, innovation waves, and delivery: AGENTS.md, PRDs, worktrees, code review, systematic debugging, refactoring, Vitest/pytest, CI healing, docs, and stack picks.<br>Skills: `starting-dev`, `prompt-verification`, `finishing-dev`, `pr-footer-badges-evidence`, `ci-healing`, `homologate`, `git-workflow`, `requirements-planning`, `code-review`, `refactoring`, `test-engineering`, `systematic-debugging`, `documentation`, `readme-standard`, `app-tour`, `stack-selection`, `opportunity-prototype`, `feature-innovation`, `qa-tester` |
| `juninmd-web@skills` | JuninMD Web UI | 5 | For web interfaces: React, Next.js, Vite, Tailwind, WCAG 2.2, visual craft, OKLCH, forms, UI audit and declutter passes, motion, Core Web Vitals, bundle budgets, and Manifest V3 extensions.<br>Skills: `frontend-engineering`, `web-vitals`, `frontend-ui-audit`, `motion-design`, `browser-extension` |
| `juninmd-mobile@skills` | JuninMD Mobile & Desktop | 5 | For mobile and desktop apps: React Native/Expo, Flutter, Kotlin Compose, Electron IPC, and Tauri 2 commands and capabilities.<br>Skills: `react-native-expo`, `flutter`, `android-native`, `electron-desktop`, `tauri-desktop` |
| `juninmd-creative@skills` | JuninMD Creative & 3D | 5 | For 3D and media work: Three.js/R3F scenes, Blender/VRM/GLB assets, GoldSrc maps and AMX Mod X, frame-by-frame video, and Qwen3-TTS dubbing.<br>Skills: `threejs`, `3d-models`, `goldsrc-modding`, `motion-video`, `local-dubbing` |
| `juninmd-backend@skills` | JuninMD Backend & Data | 12 | For services and data: NestJS/FastAPI, TypeScript, Python, Rust, Go, .NET, OAuth/OIDC, PostgreSQL, architecture, pnpm/uv, CLIs, and scheduled bots.<br>Skills: `backend-systems`, `typescript`, `python-engineering`, `rust-engineering`, `go-engineering`, `dotnet-engineering`, `auth-and-identity`, `data-engineering`, `software-architecture`, `package-management`, `tooling-dev`, `bot-engineering` |
| `juninmd-devops@skills` | JuninMD Cloud & DevOps | 11 | For shipping and operations: GitHub Actions, Docker, Kubernetes, Terraform, OpenTelemetry, analytics, profiling, CI speed, CI autopilot, FinOps, security and whole-codebase audits, and Tauri releases.<br>Skills: `cloud-devops`, `observability`, `product-analytics`, `performance-engineering`, `ci-speed`, `ci-autopilot`, `finops-cost`, `security-ops`, `codebase-audit`, `release-autoupdate`, `k3s-environment` |
| `juninmd-ai@skills` | JuninMD AI & Research | 10 | For agents and research: MCP servers, evals, subagent orchestration, SKILL.md authoring, live web research, REA reverse engineering, AI radar, peer benchmarks, and X posts.<br>Skills: `agent-engineering`, `mcp-server`, `ai-evals`, `agent-orchestration`, `skill-authoring`, `web-research`, `rea`, `radar-ia`, `peer-benchmark`, `x-post-reading` |
<!-- plugins:table:end -->

Install the global bundle **or** one or more context plugins, never both in the same client.

### Claude Code

```bash
claude plugin marketplace add juninmd/skills
claude plugin install juninmd-web@skills
claude plugin install juninmd@skills          # global alternative
claude plugin marketplace update skills
```

### Codex

```bash
codex plugin marketplace add juninmd/skills
codex plugin list
codex plugin add juninmd-web@skills
codex plugin marketplace upgrade skills
```

### Antigravity CLI (agy)

```bash
agy plugin install https://github.com/juninmd/skills/tree/master/plugins/web
agy plugin install https://github.com/juninmd/skills/tree/master/.agents      # global
agy plugin list
```

### OpenCode 2

```bash
opencode plugin add github:juninmd/skills     # global: all skills
```

Contexts use the object form, with the ids from `opencode/contexts.json` in `options.plugins`:

```jsonc
// ~/.config/opencode/opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "github:juninmd/skills",
      "options": { "plugins": ["juninmd-web", "juninmd-backend"] }
    }
  ]
}
```

### Symlink installer

```bash
node .agents/tools/install.mjs --list-plugins
node .agents/tools/install.mjs codex --plugin juninmd-web
node .agents/tools/install.mjs --check
node .agents/tools/install.mjs --doctor
node .agents/tools/install.mjs --doctor --json
node .agents/tools/install.mjs --uninstall-config
```

`--doctor` checks each client's skill links, plugin registration and manifests, instruction integrity against `.agents/AGENTS.md`, and managed config blocks. It reports `ok`, `warn`, or `error` with a remediation hint and exits 1 when any check is an error; `--json` prints only the structured report.

Claude Code copies plugins into `~/.claude/plugins/cache`, so run `claude plugin marketplace update skills` and reinstall to pick up repo edits. Updates follow the default branch unpinned: read the diff before updating. One install method per client: while a plugin from this repo is installed, `install.mjs claude` removes the skill links that point into this repo and skips creating new ones, so no skill loads twice. To switch back, run `claude plugin uninstall <plugin>`, then `node .agents/tools/install.mjs claude`. The [plugin migration guide](./plugins-v2-migration.md) lists the 2.0.0 moves.

## Install by copy

```bash
npx skills add juninmd/skills --list                    # preview the catalog
npx skills add juninmd/skills --skill backend-systems   # copy one skill
```

Copies do not follow the repository and do not include the repository operating instructions.

## Invoke

Skills activate from their frontmatter description or explicitly:

```text
/backend-systems
/observability
/test-engineering
/starting-dev
```

## Skill Structure

```text
.agents/skills/<name>/
├── SKILL.md
└── references/
```

`SKILL.md` holds the discovery description, preflight, numbered workflow, a decision table, a real command block, stop conditions, rules, and a checklist. Detailed knowledge stays in `references/` and is loaded only when relevant.

## Frontmatter

```yaml
---
name: your-skill-name
description: |
  What the skill does and the concrete tasks or contexts where it should be used.
license: MIT
metadata:
  version: 1.0.0
compatibility: any notes on required tools or platforms
---
```

Allowed fields: `name`, `description`, `license`, `allowed-tools`, `metadata`, `compatibility`. The name must equal the folder name.

## Validate

```bash
pnpm install --frozen-lockfile
pnpm run validate
pnpm run docs:build
```

The gate checks frontmatter, required sections, token budgets, routing evals, retired skill names, catalog consistency, spelling, local links, and validator tests.
