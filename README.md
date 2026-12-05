<div align="center">

# Engineering Skills · Evidence First

[![Validate](https://github.com/juninmd/skills/actions/workflows/validate.yml/badge.svg)](https://github.com/juninmd/skills/actions/workflows/validate.yml)
[![Security Scan](https://github.com/juninmd/skills/actions/workflows/security.yml/badge.svg)](https://github.com/juninmd/skills/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-8b5cf6.svg)](#plugins-claude-code-codex-antigravity-opencode)
[![Agent Skills Spec](https://img.shields.io/badge/spec-Agent_Skills-black.svg)](https://agentskills.io)
[![MCP Standard](https://img.shields.io/badge/MCP-standard-10b981.svg)](https://modelcontextprotocol.io)

**57 skills · enterprise operating instructions**

*Production engineering workflows for AI coding assistants: discover intent, execute surgical changes, and prove with reproducible evidence.*

[🧭 Skill catalog](#skill-catalog) · [🚀 Get started](#get-started) · [🤖 Multi-agent ecosystem](#autonomous-multi-agent-ecosystem) · [📐 Lifecycle](#where-each-skill-fits-in-the-cycle) · [📜 Standards](#specifications-and-standards) · [🛡️ Quality checks](#quality-checks) · [🤝 Contributing](#contributing)

<br/>

```bash
git clone https://github.com/juninmd/skills && cd skills && node .agents/tools/install.mjs --dry-run all   # preview, then drop --dry-run
```

<img src="./docs/public/images/hero.gif" alt="Animated demo: a request is routed to the right skill, runs preflight, reproduce, patch and verify steps, then shows the catalog statistics" width="100%" />

</div>

---

## From request to evidence

<div align="center">
  <img src="./docs/public/images/progressive-disclosure.svg" alt="Progressive disclosure architecture comparing monolithic prompts with lightweight on-demand procedures" width="100%" />
</div>

```mermaid
flowchart LR
    R([Request]) --> D["Discover<br/>a short description<br/>selects the domain"]
    D --> E["Execute<br/>workflow plus the<br/>references it needs"]
    E --> V["Verify<br/>commands, failure cases,<br/>stop conditions"]
    V --> P([Evidence])
```

Each skill covers a whole domain instead of a single trick. Its main workflow stays short; detailed procedures live beside it in `references/` and load only when the task needs them.

<table>
<tr>
<td width="33%" valign="top">

**🧭 Routed, not recited**

A one-line description picks the domain. No instruction file has to name a skill for it to load.

</td>
<td width="33%" valign="top">

**📦 Loaded on demand**

Short workflows up front, deep references beside them. Token budgets are enforced in CI.

</td>
<td width="33%" valign="top">

**✅ Done means proven**

Workflows end in a check you run: a test, a smoke command, or an explicit stop condition.

</td>
</tr>
</table>

## What it is

A catalog of 57 engineering skills plus shared operating instructions for AI coding assistants (Claude Code, Codex, Antigravity, opencode, Cursor, Copilot CLI). It is for engineers who want an assistant to follow a domain workflow and stop with evidence instead of improvising. Each skill is a short `SKILL.md` with deeper procedures in `references/`, and the repository ships the validators that keep that contract honest.

### Features

- **57 domain skills** under `.agents/skills/`, routed by a one-line description.
- **Symlink installer** (`.agents/tools/install.mjs`) that links one checkout into six clients.
- **Plugins for four clients**: one global bundle and seven context bundles, listed in `.claude-plugin/marketplace.json` and the Codex marketplace.
- **Validators** in `.agents/tools/`: frontmatter, catalog, token budgets, routing evals, approved domains, and links.
- **Documentation site** built with VitePress from `docs/`.

![Documentation site home page rendered from docs/, showing the hero, three feature cards, quick setup, and example routing](docs/screenshot.png)

## Get started

Requirements: Node.js 18 or newer for the installer. The checks and the docs site also need pnpm `>=10.34.5 <11`; CI runs Node 24.

Pick **one** install method per client.

| Method | Clients | Stays in sync with the repo | Includes operating instructions |
|---|---|---|---|
| [Symlink install](#symlink-install) | Claude Code, Codex, Antigravity, opencode, Cursor, Copilot CLI | yes for skills and instructions; configs on rerun | instructions (client configs are merged into real files; Cursor and Copilot CLI: skills only) |
| [Plugins](#plugins-claude-code-codex-antigravity-opencode) | Claude Code, Codex, Antigravity, OpenCode | after `marketplace update` and reinstall (OpenCode: live) | — |
| [OpenCode plugin](#opencode-plugin) | opencode | yes, live (reads the checkout) | — |
| [Skills CLI](#skills-cli) | any client the CLI supports | no, files are copied | no |

### Symlink install

One canonical checkout, linked into every client. Edits in the repo are live everywhere; nothing is copied.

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

> [!NOTE]
> Instruction files link to [`.agents/AGENTS.md`](.agents/AGENTS.md); existing real files are renamed to `*.bak-<timestamp>` first. Codex `config.toml` and Claude `settings.json` are never symlinked: the installer merges the repo template into the real file (a marked `juninmd-skills managed config` block for TOML, an installer-recorded key-path sidecar for JSON) and omits keys and tables you already have, so the client can write its own plugin and project state without touching the checkout. `--no-config` skips both config merges. After a symlink install, run `node .agents/tools/install.mjs --uninstall-config` to remove only the managed config; skills and instructions are left alone.

<details>
<summary><b>What the installer changes, and Windows specifics</b></summary>

<br/>

- Configs are tuned for low token use: collapsed skill listings, bounded tool output, 1h prompt cache, auto-compact.
- Codex `[plugins.*]` and `[projects.*]` tables stay in your user portion; the installer never copies or manages them.
- Links to retired skills are pruned on every run.
- On Windows, skill directories become junctions, which need no privilege. File links need Developer Mode or an elevated shell. Without either, `CLAUDE.md` and `GEMINI.md` get a one-line `@path` import stub that tracks the repo the same way. Config merge writes a regular file, so it works without symlink privileges.

</details>

### Claude Code slash commands and subagents

The Claude Code install also links six commands, `/spec`, `/plan`, `/build`, `/test`, `/review` and `/ship`, and two read-only subagents, `code-reviewer` and `security-auditor`, from [`.agents/clients/claude/`](.agents/clients/claude/). `/review` runs two passes (spec, then quality) and prefers the subagents so each pass starts with fresh context. The commands do not name skills; routing still picks them by description.

### Plugins (Claude Code, Codex, Antigravity, OpenCode)

Every client reads the same generated plugins: one directory per context under `plugins/`, listed in [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json) for Claude Code and in [`.agents/plugins/marketplace.json`](.agents/plugins/marketplace.json) for Codex (which also accepts the Claude file). Antigravity installs a plugin directory straight from its GitHub URL, and OpenCode loads the repository as one package filtered by `options.plugins`. Install the global bundle **or** one or more context plugins, never both in the same client.

<!-- plugins:table:start -->
| Plugin | Name | Skills | What's inside |
|---|---|---|---|
| `juninmd@skills` | JuninMD All Skills | All 58 skills | For one install that covers everything: all 58 skills from the seven context plugins (workflow, web, mobile, creative, backend, DevOps, AI). Install it instead of them, never with them. |
| `juninmd-core@skills` | JuninMD Core Workflow | 12 | For planning, implementation, review, and delivery: AGENTS.md onboarding, PRDs, git worktrees, code review, refactoring, Vitest/pytest, CI healing, docs, and stack picks.<br>Skills: `starting-dev`, `finishing-dev`, `ci-healing`, `homologate`, `git-workflow`, `requirements-planning`, `code-review`, `refactoring`, `test-engineering`, `documentation`, `readme-standard`, `stack-selection` |
| `juninmd-web@skills` | JuninMD Web UI | 4 | For web interfaces: React, Next.js, Vite, Tailwind, WCAG, LCP/INP/CLS, Lighthouse, UI audits, and motion with springs and reduced-motion paths.<br>Skills: `frontend-engineering`, `web-vitals`, `frontend-ui-audit`, `motion-design` |
| `juninmd-mobile@skills` | JuninMD Mobile & Desktop | 6 | For mobile and desktop apps: React Native/Expo, Flutter, Kotlin Compose, Swift/SwiftUI, Electron IPC, and Tauri 2 commands and capabilities.<br>Skills: `react-native-expo`, `flutter`, `android-native`, `ios-engineering`, `electron-desktop`, `tauri-desktop` |
| `juninmd-creative@skills` | JuninMD Creative & 3D | 5 | For 3D and media work: Three.js/R3F scenes, Blender/VRM/GLB assets, GoldSrc maps and AMX Mod X, frame-by-frame video, and Qwen3-TTS dubbing.<br>Skills: `threejs`, `3d-models`, `goldsrc-modding`, `motion-video`, `local-dubbing` |
| `juninmd-backend@skills` | JuninMD Backend & Data | 12 | For services and data: NestJS/FastAPI, TypeScript, Python, Rust, Go, .NET, OAuth/OIDC, PostgreSQL, architecture, pnpm/uv, CLIs, and scheduled bots.<br>Skills: `backend-systems`, `typescript`, `python-engineering`, `rust-engineering`, `go-engineering`, `dotnet-engineering`, `auth-and-identity`, `data-engineering`, `software-architecture`, `package-management`, `tooling-dev`, `bot-engineering` |
| `juninmd-devops@skills` | JuninMD Cloud & DevOps | 9 | For shipping and operations: GitHub Actions, Docker, Kubernetes, Terraform, OpenTelemetry, analytics, profiling, CI speed, FinOps, security audits, and Tauri releases.<br>Skills: `cloud-devops`, `observability`, `product-analytics`, `performance-engineering`, `ci-speed`, `finops-cost`, `security-ops`, `release-autoupdate`, `k3s-environment` |
| `juninmd-ai@skills` | JuninMD AI & Research | 10 | For agents and research: MCP servers, evals, subagent orchestration, SKILL.md authoring, live web research, REA reverse engineering, AI radar, peer benchmarks, and X posts.<br>Skills: `agent-engineering`, `mcp-server`, `ai-evals`, `agent-orchestration`, `skill-authoring`, `web-research`, `rea`, `radar-ia`, `peer-benchmark`, `x-post-reading` |
<!-- plugins:table:end -->

**Claude Code**

```bash
claude plugin marketplace add juninmd/skills
claude plugin install juninmd-web@skills
claude plugin install juninmd@skills          # global alternative
claude plugin marketplace update skills
```

**Codex**

```bash
codex plugin marketplace add juninmd/skills
codex plugin list
codex plugin add juninmd-web@skills
codex plugin marketplace upgrade skills
```

**Antigravity CLI (agy)**

```bash
agy plugin install https://github.com/juninmd/skills/tree/master/plugins/web
agy plugin install https://github.com/juninmd/skills/tree/master/.agents      # global
agy plugin list
```

**OpenCode 2**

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

**Symlink installer**

```bash
node .agents/tools/install.mjs --list-plugins
node .agents/tools/install.mjs codex --plugin juninmd-web
node .agents/tools/install.mjs --check
```

Global XOR context per client: `juninmd` alone covers every skill, while context plugins combine freely. Use one install method per client. While any plugin from this marketplace is installed, `install.mjs claude` removes the skill links that point into this repo and skips creating new ones, so no skill loads twice. To switch back, run `claude plugin uninstall juninmd-web@skills`, then `node .agents/tools/install.mjs claude`. The [plugin migration guide](docs/plugins-v2-migration.md) lists what moved in 2.0.0.

> [!IMPORTANT]
> Claude Code copies plugins into `~/.claude/plugins/cache`. To pick up repo edits, run `claude plugin marketplace update skills` and reinstall. Updates follow the default branch unpinned, so read the diff before updating.

### OpenCode plugin

[`opencode/`](opencode/README.md) is an OpenCode v2 plugin. On load it registers every skill under `.agents/skills/` and the read-only review agent from `.agents/clients/opencode/agents/`, so OpenCode needs no symlinks and edits in the checkout apply on `/reload`.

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

The plugin cannot add operating instructions; run `node .agents/tools/install.mjs opencode` when you also want `~/.config/opencode/AGENTS.md`. When both methods register the same id, only one copy loads, so you can migrate without unpicking links.

### Skills CLI

```bash
npx skills add juninmd/skills --list                    # inspect the catalog
npx skills add juninmd/skills --skill backend-systems   # copy one domain
```

The CLI copies files; it does not track the repo or install the repository operating instructions.

### Usage examples

The installer honors `HOME` and `CODEX_HOME` (Codex config defaults to `$HOME/.codex`). Its flags are `--dry-run`, `--no-config`, `--uninstall-config`, `--check`, `--list-plugins`, and `--plugin <id>`. A dated capture from 2026-10-23 lives in [`docs/terminal.txt`](docs/terminal.txt); the counts and the client behavior it shows are from that date.

```bash
# 1. Preview the links for one client; nothing is written
node .agents/tools/install.mjs --dry-run opencode
# ... one "link" line per skill, then the instruction links, then the config merge
# Planned 57 skills into opencode.

# 2. Validate every skill's frontmatter and required sections
pnpm run skills:validate
# 57 skills valid.

# 3. Confirm the README and docs catalog match the skill descriptions
pnpm run catalog:check
# README skill catalog is current.
```

The installer has no `--help` flag: unknown `--` flags are rejected, and with no client named it targets all six. Always start with `--dry-run`.

## Pick a starting point

| | Your task | Start with |
|---|---|---|
| 🧭 | Understand an unfamiliar repository or clarify a request | [starting-dev](.agents/skills/starting-dev/SKILL.md) |
| 🛠️ | Build a service or endpoint | [backend-systems](.agents/skills/backend-systems/SKILL.md) |
| 🎨 | Build an accessible web interface | [frontend-engineering](.agents/skills/frontend-engineering/SKILL.md) |
| 🔎 | Investigate failures and incidents | [observability](.agents/skills/observability/SKILL.md) |
| 🧐 | Review a change or simplify code | [code-review](.agents/skills/code-review/SKILL.md) |
| 🔐 | Audit credentials and trust boundaries | [security-ops](.agents/skills/security-ops/SKILL.md) |
| 🚢 | Ship a finished branch as a PR | [finishing-dev](.agents/skills/finishing-dev/SKILL.md) |

## Consolidated skill ownership

Review and security work belongs to `code-review` and `security-ops`; planning belongs to `requirements-planning`; repository orientation and implementation execution belong to `starting-dev`. See the [custom-agent migration map](docs/migration-agents-to-skills.md) for the complete mapping.

### Enterprise operating guardrails

All skills operate under four non-negotiable hats with explicit veto priority:

1. **SecOps (Veto)**: Zero secrets in git/logs, least-privilege tokens, OWASP Top 10 defenses, supply chain integrity.
2. **QA (Proof)**: Every behavior change requires a failing reproduction before patching; flaky tests are treated as broken.
3. **DevOps (Ship)**: Every deployable change includes a rollback plan, health check, and passing automated pipeline.
4. **SWE (Build)**: Surgical diffs, no N+1 queries, bounded loops, paginated responses, and SOLID principles.

## Where each skill fits in the cycle

<details>
<summary><b>Open the lifecycle map: which domain owns each stage</b></summary>


You never invoke a skill by name: a one-line description routes the request. What
follows is *when* each domain owns the work, so you can tell whether the right one
picked up the task, and name it yourself when it did not.

<div align="center">
  <img src="./docs/public/images/skills-workflow-pipeline.svg" alt="The 7-stage engineering lifecycle from decide, frame, build, prove, review, ship, to operate" width="100%" />
</div>

```mermaid
flowchart LR
    A["1 · Decide<br/>stack-selection<br/>software-architecture"] --> B["2 · Frame<br/>requirements-planning<br/>starting-dev · web-research"]
    B --> C["3 · Build<br/>backend · packages · frontend<br/>mobile · ios · data · tooling"]
    C --> D["4 · Prove<br/>test-engineering<br/>performance-engineering"]
    D --> E["5 · Review<br/>code-review<br/>security-ops"]
    E --> F["6 · Ship<br/>finishing-dev<br/>git-workflow · cloud-devops · release-autoupdate"]
    F --> G["7 · Operate<br/>observability<br/>documentation"]
    G -->|regression, incident, next ask| B
```

| Stage | You are about to | Skill | It leaves behind |
|---|---|---|---|
| **1 · Decide** | Pick a language, runtime, framework, database, or replace a dependency | [`stack-selection`](.agents/skills/stack-selection/SKILL.md) | The pick, the rejected alternative, and the condition that reverses it |
| | Draw module boundaries, a domain model, or an ADR | [`software-architecture`](.agents/skills/software-architecture/SKILL.md) | Boundaries and dependency directions |
| **2 · Frame** | Turn a vague ask into acceptance criteria, a PRD, a finish line, or vertical slices | [`requirements-planning`](.agents/skills/requirements-planning/SKILL.md) | Criteria you can test against |
| | Onboard to an unfamiliar repo, write AGENTS.md, run the research-prototype-plan loop | [`starting-dev`](.agents/skills/starting-dev/SKILL.md) | A map of the codebase and a plan |
| | Verify a claim, a version, or prior art before committing to it | [`web-research`](.agents/skills/web-research/SKILL.md) | Cited, dated evidence |
| **3 · Build** | Write a service, endpoint, or background job | [`backend-systems`](.agents/skills/backend-systems/SKILL.md) | Working code and its contract |
| | Add, upgrade, or migrate packages, lockfiles, pnpm workspaces, or uv projects | [`package-management`](.agents/skills/package-management/SKILL.md) | A reproducible install and a clean lockfile |
| | Write web UI, components, or layout | [`frontend-engineering`](.agents/skills/frontend-engineering/SKILL.md) | An accessible, state-complete interface |
| | Write a React Native or Expo screen | [`react-native-expo`](.agents/skills/react-native-expo/SKILL.md) | A screen that survives lifecycle and permissions |
| | Write a Flutter screen or feature | [`flutter`](.agents/skills/flutter/SKILL.md) | Predictable rebuilds and a profiled release build |
| | Write native Android in Kotlin and Compose | [`android-native`](.agents/skills/android-native/SKILL.md) | A release build that passes Play vitals |
| | Write Swift, SwiftUI, UIKit, Metal, or WidgetKit code | [`ios-engineering`](.agents/skills/ios-engineering/SKILL.md) | Native code that follows the platform guidelines |
| | Write queries, schema, or migrations | [`data-engineering`](.agents/skills/data-engineering/SKILL.md) | A reversible migration and a checked query plan |
| | Build a CLI, generator, or internal automation | [`tooling-dev`](.agents/skills/tooling-dev/SKILL.md) | A non-interactive tool with honest exit codes |
| | Build agents, MCP servers, or their system prompts | [`agent-engineering`](.agents/skills/agent-engineering/SKILL.md) | Tool schemas, bounded loops, and a failure matrix |
| | Fan work out to subagents, verify their claims, or run a long unattended task | [`agent-orchestration`](.agents/skills/agent-orchestration/SKILL.md) | Per-unit evidence and a task file |
| | Write, split, or tune a skill and its routing evals | [`skill-authoring`](.agents/skills/skill-authoring/SKILL.md) | A skill that wins its own prompts |
| **4 · Prove** | Add or repair tests, eliminate a flake | [`test-engineering`](.agents/skills/test-engineering/SKILL.md) | A test that fails for the right reason |
| | Chase latency, memory, Core Web Vitals, or spend | [`performance-engineering`](.agents/skills/performance-engineering/SKILL.md) | Before and after against a budget |
| **5 · Review** | Review a diff adversarially, or simplify working code | [`code-review`](.agents/skills/code-review/SKILL.md) | Findings with file, line, and impact |
| | Audit secrets, permissions, dependencies, trust boundaries | [`security-ops`](.agents/skills/security-ops/SKILL.md) | The threat surface and the safer fix |
| **6 · Ship** | Prepare and open the pull request with its evidence | [`finishing-dev`](.agents/skills/finishing-dev/SKILL.md) | A PR body carrying screenshots and payloads |
| | Rebase, recover a commit, resolve a conflict, tag a release | [`git-workflow`](.agents/skills/git-workflow/SKILL.md) | A verified remote SHA |
| | CI, containers, infrastructure, rollout | [`cloud-devops`](.agents/skills/cloud-devops/SKILL.md) | A pipeline and a rollback path |
| | Multi-platform releases, artifact signing, updater manifests | [`release-autoupdate`](.agents/skills/release-autoupdate/SKILL.md) | Signed binaries and updater manifest |
| **7 · Operate** | Instrument, read a trace, diagnose an incident | [`observability`](.agents/skills/observability/SKILL.md) | Log, metric, alert, runbook |
| | Write the README, diagram, or API reference the change requires | [`documentation`](.agents/skills/documentation/SKILL.md) | Docs that match the shipped behavior |

Seven skills sit outside the cycle and load whenever their subject appears:
[`radar-ia`](.agents/skills/radar-ia/SKILL.md) for AI ecosystem digests,
[`bot-engineering`](.agents/skills/bot-engineering/SKILL.md) for scheduled scraper and notification bots,
[`3d-models`](.agents/skills/3d-models/SKILL.md) and [`threejs`](.agents/skills/threejs/SKILL.md)
for 3D assets and scenes, [`goldsrc-modding`](.agents/skills/goldsrc-modding/SKILL.md),
[`motion-video`](.agents/skills/motion-video/SKILL.md) for code-rendered motion graphics,
and [`local-dubbing`](.agents/skills/local-dubbing/SKILL.md) for local Qwen3-TTS voice dubbing.

Every skill body opens with a **Not this skill** line naming the neighbors that own
the work it does not. When a handoff is wrong, that line is where to look first.

### One request, end to end

```text
"I need a screen showing each customer's orders"
  starting-dev           who reads it, what counts as an order, what success is
  stack-selection        TanStack Query is already here; no new dependency
  data-engineering       index on (customer_id, created_at), query plan checked
  backend-systems        GET /v1/customers/:id/orders, paginated, validated at the edge
  frontend-engineering   loading, empty, error, and offline states
  test-engineering       a test that fails without the index and passes with it
  code-review            defects and contract regressions
  security-ops           can one customer read another one's orders?
  finishing-dev          a PR with a screenshot per state and the endpoint payload
  observability          a latency metric and an alert on the new endpoint
```

Each step is a handoff the skills make themselves: a workflow ends by naming the
domain that owns what comes next. You keep writing prose.

</details>

## Skill catalog

<!-- skill-catalog:start -->
| Skill | Use it for |
|---|---|
| `3d-models` | Blender cleanup, VRM 0.x/1.0 conversion, VRoid exports, GLB/glTF/FBX prep, MToon, ARKit blendshapes, SpringBone colliders, and Blender MCP |
| `agent-engineering` | bounded loops, strict tool schemas, prompt-injection defense, tool guards, prompt caching, and context pruning |
| `agent-orchestration` | fan-out subagents, isolated workspaces, dynamic workflows, adversarial verification, model councils, and headless runs through auth/quota expiry |
| `ai-evals` | golden eval sets, rubrics, LLM-as-a-judge calibration, RAG/agent regression gates, and tool-calling gateway probes |
| `android-native` | Build and review native Android apps in Kotlin and Jetpack Compose: Gradle flavors, edge-to-edge, predictive back, Play vitals, ANR, runtime permission prompts, adaptive layouts, tests |
| `auth-and-identity` | OAuth 2.1, OIDC, Passkeys/WebAuthn, JWT vs opaque sessions, token rotation, RBAC/ABAC, and multi-tenant isolation |
| `backend-systems` | NestJS, FastAPI, DI, DTO validation, OpenAPI contracts, async concurrency, and Redis caching |
| `bot-engineering` | dedupe/seen-state, backoff, keyless endpoints, scheduling, Telegram/Discord/WhatsApp delivery, and LLM steps |
| `ci-healing` | Watch GitHub Actions on an open PR and heal failing jobs: read the failed step, classify, fix, push, rerun, and report until green |
| `ci-speed` | slow CI waits, cold caches, flaky CI job reruns from CI history, and wasted push rounds |
| `cloud-devops` | GitHub Actions workflow syntax and OIDC, Dockerfiles, Terraform, Helm, canary/feature-flag rollouts, and sync drift |
| `code-review` | adversarial review, sibling bug variants, and review feedback |
| `data-engineering` | PostgreSQL, MySQL, zero-downtime DDL, query plans, indexes, PITR backups, and pandas profiling |
| `documentation` | docs verification, runbooks, ADRs, guides, Mermaid, ASCII, code snippet images, PDF/DOCX, OpenAPI |
| `dotnet-engineering` | Build and fix  |
| `electron-desktop` | multi-process boundaries, contextIsolation, sandbox, preload contextBridge, IPC contracts, renderer services, and native performance |
| `finishing-dev` | PR delivery, descriptions, evidence, and returning to the default branch |
| `finops-cost` | cost attribution, idle-resource sweeps, rightsizing analysis, K8s CPU throttling, prompt caching, and hard spend guardrails |
| `flutter` | Build and review Flutter apps: widget rebuild cost, Riverpod or Bloc state, GoRouter, Dio networking, ARB localization, Impeller jank |
| `frontend-engineering` | React, Next.js, Vite, Tailwind, WCAG, i18n/RTL, anti-slop styling, UI states, masonry |
| `frontend-ui-audit` | Forensic visual and functional UI audit of screens or cards: browser checks across loading/empty/error/data states, desktop/mobile scroll, sticky overlaps, dead space, ghost styles, hover resize, and layout drift |
| `git-workflow` | Operate Git safely: branches, worktrees, merged-branch cleanup, rebase conflicts, reflog recovery, bisect, commits, and manual release tags |
| `go-engineering` | Build and fix Go services: goroutine leaks, data races, context cancellation, http |
| `goldsrc-modding` | Valve 220 .map geometry, ZHLT/VHLT compiles, BSP30 lumps, CS 1.6 entities, and Pawn (.sma/.amxx) natives, forwards, precache, and crashes |
| `homologate` | live or staging acceptance, deployed-version checks, real triggers, and Proven/Failed/Unproven verdicts |
| `ios-engineering` | Swift 6 concurrency, SwiftUI, UIKit, Metal, WidgetKit, VoiceOver, XCTest, URLSession, xcodebuild, and PrivacyInfo |
| `k3s-environment` | k3s host, ingress, TLS, and backup lifecycle |
| `local-dubbing` | reference audio prep, dialogue translation, pronunciation checks, original-versus-synthetic comparison, and multi-character manifest planning |
| `mcp-server` | task-shaped tool schemas, annotations, outputSchema, stdio and Streamable HTTP transports, OAuth 2.1 and Origin hardening, pagination, and protocol-client testing |
| `motion-design` | easing/duration budgets, springs, enter/exit, gestures, reduced motion, compositor properties, audits |
| `motion-video` | reels, shorts, kinetic typography, adding music to renders |
| `observability` | root-cause debugging, OTel logs/traces, alerting, SLOs, error budgets, postmortems, network triage, log-watch-fix |
| `package-management` | Operate and migrate pnpm (JS/TS) and uv (Python) toolchains: workspaces, catalogs, overrides, patches, pyproject |
| `peer-benchmark` | gap reviews and prior-art sweeps |
| `performance-engineering` | Rust flamegraph, Node/Bun/TS/WebAssembly profiling, k6 load test, N+1, memory leaks, idle CPU polling loops, benchmark noise, deep source sweeps |
| `product-analytics` | tracking plans, server-side outcome events, identity merging, power calculations, sample ratio mismatch, and guardrails |
| `python-engineering` | pyright strict, ruff rules, TaskGroup, PyO3/maturin, GPU torch |
| `radar-ia` | daily/weekly AI radar digests |
| `rea` | rea-agents setup, MCP readiness, native decompilation/xrefs, JS/Electron ASAR/IPC analysis, .NET assemblies, and browser observations |
| `react-native-expo` | Build and review React Native apps on Expo: Expo Router navigation, permissions, EAS builds, Reanimated 4, FlashList, expo-image, offline state |
| `readme-standard` | Create or audit a project README |
| `refactoring` | legacy discovery, characterization tests, seams, strangler migrations, and post-refactor follow-up |
| `release-autoupdate` | Tauri 2 desktop releases and in-app auto-updates: audit a repo against the baseline, draft-first signed matrix builds, a verified latest |
| `requirements-planning` | interviews, acceptance criteria, PRDs, specs, agent briefs, vertical slices, and triage |
| `rust-engineering` | Build, review, fix Rust services and libraries: ownership and borrow errors, idiomatic APIs, unsafe blocks, Result and thiserror, Tokio fan-out, timeouts, shutdown, clippy, Axum or Tonic |
| `security-ops` | CVE scans, end-to-end vulnerability audits, provenance, pen tests, least privilege, LGPD/GDPR, vetting third-party MCP servers/plugins (prompt injection, data exfiltration, unpinned npx) |
| `skill-authoring` | SKILL.md authoring, gotchas sections, progressive-disclosure references, scripts/assets, splitting straddling skills, and deciding if a task deserves a skill |
| `software-architecture` | module boundaries, ubiquitous language, CONTEXT.md glossaries, repo layout, ADRs, and import cycles |
| `stack-selection` | TypeScript, Bun vs Node, pnpm, Python uv vs pip, NestJS, FastAPI, Drizzle ORM, Biome, test runner, Scalar vs Swagger, new desktop app: Tauri or Electron, LLM SDK, toasts, adopting/replacing libraries |
| `starting-dev` | authoring AGENTS.md/CLAUDE.md project instructions, onboarding codebase dependency maps, autonomous dev loop (research, throwaway prototype variants, plan), pending-work checklists, worktrees awaiting PRs, session handoffs (state, evidence, next actions) |
| `tauri-desktop` | #[tauri::command], State, Channel streaming, capabilities, permission scopes, CSP, mock-runtime IPC tests, webview differences |
| `test-engineering` | TDD, unit/integration/contract tests, Vitest, pytest, Playwright automation, ephemeral UI capture, flake fixes, coverage |
| `threejs` | GLTFLoader viewers, lighting, raycasting, WebGPURenderer, TSL shaders, KTX2/Draco, and GPU disposal |
| `tooling-dev` | Build and maintain CLIs, shell scripts, developer automation, and code generators: args, exit codes, TTY/piping, config discovery, signals, strict shell safety, and packaging |
| `typescript` | Model TypeScript types and adopt strict mode: discriminated unions, branded ids, exhaustive switches, boundary parsing, and removing type assertions |
| `web-research` | multi-source search, HTML tables, library versions, breaking changes before upgrade, changelogs, and citations |
| `web-vitals` | LCP, INP, CLS, Lighthouse audits, RUM, CrUX field data, render-blocking resources, and TTFB triage |
| `x-post-reading` | post URLs/ids, recent profile posts, engagement counts, quoted posts, long-form notes, and replies |
<!-- skill-catalog:end -->

### Architectural domain guide

Skills in this repository are organized into six engineering pillars, each designed to solve distinct concerns with surgical isolation and zero overlap:

#### 1. Architecture, Strategy & Tech Selection
- [`stack-selection`](.agents/skills/stack-selection/SKILL.md): Evaluates runtime tradeoffs (e.g. Bun vs Node, NestJS vs FastAPI, Biome vs ESLint) before code exists. Leaves behind the chosen pick, the rejected alternative, and the exact reversal condition.
- [`software-architecture`](.agents/skills/software-architecture/SKILL.md): Enforces clean domain boundaries, dependency inversion, and architectural decision records (ADRs). Leaves behind module boundaries and dependency direction maps.
- [`requirements-planning`](.agents/skills/requirements-planning/SKILL.md): Deconstructs vague requests into testable acceptance criteria, PRDs, and vertical slices.
- [`starting-dev`](.agents/skills/starting-dev/SKILL.md): Onboards assistants to unfamiliar repositories, creates project instruction files, and sets up worktrees.
- [`web-research`](.agents/skills/web-research/SKILL.md): Conducts resilient multi-source searches and verifies library releases, documentation, and migration guides before committing changes.

#### 2. Fullstack & Systems Engineering
- [`backend-systems`](.agents/skills/backend-systems/SKILL.md): Designs robust APIs, NestJS modules, FastAPI routes, OpenAPI contracts, and cache invalidation strategies without N+1 queries.
- [`rust-engineering`](.agents/skills/rust-engineering/SKILL.md): Builds and fixes Rust services and libraries: ownership, idiomatic APIs, typed errors, unsafe with Miri, Tokio limits and shutdown, clippy and cargo gates.
- [`go-engineering`](.agents/skills/go-engineering/SKILL.md): Builds and fixes Go services: goroutine lifecycle, race detection, timeouts, graceful shutdown.
- [`dotnet-engineering`](.agents/skills/dotnet-engineering/SKILL.md): Builds and fixes .NET services: cancellation, DI lifetimes, EF Core queries, xUnit.
- [`frontend-engineering`](.agents/skills/frontend-engineering/SKILL.md): Crafts modern web user interfaces in React, Next.js, and Tailwind with complete state handling (loading, empty, error) and strict WCAG accessibility.
- [`motion-design`](.agents/skills/motion-design/SKILL.md): Designs, audits, and tunes web UI motion: duration budgets, springs, gestures, compositor-only animation, and reduced-motion paths.
- [`data-engineering`](.agents/skills/data-engineering/SKILL.md): Manages PostgreSQL and MySQL schemas, zero-downtime DDL, reversible migrations, query optimization, and point-in-time recovery.
- [`react-native-expo`](.agents/skills/react-native-expo/SKILL.md): Builds React Native apps on Expo with Expo Router, EAS, and state-matrix checks on hardware.
- [`flutter`](.agents/skills/flutter/SKILL.md): Builds Flutter apps with cheap rebuilds, Riverpod or Bloc, GoRouter, and profile-mode checks.
- [`android-native`](.agents/skills/android-native/SKILL.md): Builds native Android apps in Kotlin and Compose with edge-to-edge, ANR, and Play vitals checks.
- [`ios-engineering`](.agents/skills/ios-engineering/SKILL.md): Implements native Swift, SwiftUI, UIKit, Metal, and WidgetKit apps matching Apple's Human Interface Guidelines.
- [`tooling-dev`](.agents/skills/tooling-dev/SKILL.md): Develops non-interactive developer CLI tools, code generators, and automation scripts with honest exit codes.
- [`package-management`](.agents/skills/package-management/SKILL.md): Maintains clean pnpm catalogs, uv lockfiles, and peer dependency trees.

#### 3. Quality Assurance, Performance & Observability
- [`test-engineering`](.agents/skills/test-engineering/SKILL.md): Mandates reproducing bugs before touching code, quarantines flaky tests, and asserts business invariants across Vitest, pytest, and Playwright.
- [`performance-engineering`](.agents/skills/performance-engineering/SKILL.md): Diagnoses latency bottlenecks, memory leaks, and Core Web Vitals using open-loop load testing and rigorous before/after budgets.
- [`web-vitals`](.agents/skills/web-vitals/SKILL.md): Fixes field-measured Core Web Vitals (LCP, INP, CLS), Lighthouse audits, RUM/CrUX field data, and TTFB regressions.
- [`finops-cost`](.agents/skills/finops-cost/SKILL.md): Attributes and cuts cloud, Kubernetes, and LLM token spend per unit with rightsizing and prompt caching.
- [`product-analytics`](.agents/skills/product-analytics/SKILL.md): Instruments product events, funnels, telemetry schemas, and A/B experiments.
- [`ci-speed`](.agents/skills/ci-speed/SKILL.md): Speeds up GitHub Actions CI from its own run history, with an exact before/after verdict and a by-name check that no test was lost (TypeScript script, Node 22.18+).
- [`observability`](.agents/skills/observability/SKILL.md): Instruments applications with OpenTelemetry semantic conventions, tail-sampled traces, metrics, alerts, and SLO error budgets.
- [`documentation`](.agents/skills/documentation/SKILL.md): Produces clear Diátaxis-structured technical documentation, verified diagrams, and OpenAPI contracts.

#### 4. Security, Adversarial Review & Autonomous Delivery
- [`code-review`](.agents/skills/code-review/SKILL.md): Acts as an adversary on every diff, hunting boundary errors, regressions, and dead code using structured severity rankings (Blocker, Major, Minor, Nit).
- [`security-ops`](.agents/skills/security-ops/SKILL.md): Audits trust boundaries, validates inputs, eliminates secret leaks, and enforces OWASP Top 10 security standards.
- [`finishing-dev`](.agents/skills/finishing-dev/SKILL.md): Validates full test suites, gathers screenshots and payload evidence, and opens comprehensive pull requests.
- [`readme-standard`](.agents/skills/readme-standard/SKILL.md): Creates or audits a README to one standard: hero image, badges, screenshots, fixed section order.
- [`homologate`](.agents/skills/homologate/SKILL.md): Proves a change on its real running target with evidence from the receiving end.
- [`git-workflow`](.agents/skills/git-workflow/SKILL.md): Operates advanced Git workflows: branch isolation, worktrees, bisect, reflog recovery, and signed conventional commits.
- [`refactoring`](.agents/skills/refactoring/SKILL.md): Refactors legacy modules, writes characterization tests, simplifies working code, and removes proven dead code safely.
- [`auth-and-identity`](.agents/skills/auth-and-identity/SKILL.md): Designs and implements OAuth 2.1, OIDC, Passkeys/WebAuthn, JWT vs opaque sessions, token rotation, RBAC/ABAC, and multi-tenant isolation.
- [`cloud-devops`](.agents/skills/cloud-devops/SKILL.md): Configures hardened GitHub Actions, Dockerfiles, Kubernetes manifests, and Terraform IaC with explicit rollback plans.
- [`release-autoupdate`](.agents/skills/release-autoupdate/SKILL.md): Automates multi-platform desktop/CLI releases with minisign artifact signing and in-app updater manifests.

#### 5. AI Runtimes, Context & Multi-Agent Loops
- [`agent-engineering`](.agents/skills/agent-engineering/SKILL.md): Engineers agent runtimes, tool schemas, fail-closed hook guards, step/token boundaries, and prompt-injection defenses.
- [`agent-orchestration`](.agents/skills/agent-orchestration/SKILL.md): Coordinates parallel subagent fan-outs, tournament validations, model councils, and long-running headless loops.
- [`skill-authoring`](.agents/skills/skill-authoring/SKILL.md): Authors, splits, and tunes agent skills with progressive-disclosure references and offline lexical evaluation benchmarks.
- [`mcp-server`](.agents/skills/mcp-server/SKILL.md): Builds, hardens, and tests Model Context Protocol (MCP) servers over stdio and Streamable HTTP with OAuth 2.1 and Origin checks.
- [`ai-evals`](.agents/skills/ai-evals/SKILL.md): Builds and runs AI evaluation suites, golden datasets, rubrics, LLM-as-a-judge checks, and LLM gateway conformance tests.
- [`electron-desktop`](.agents/skills/electron-desktop/SKILL.md): Designs, secures, and optimizes Electron multi-process desktop apps with contextIsolation, preload bridges, and IPC contracts.
- [`radar-ia`](.agents/skills/radar-ia/SKILL.md): Sweeps trending AI engineering releases, research papers, and tool changelogs into curated digests.
- [`x-post-reading`](.agents/skills/x-post-reading/SKILL.md): Reads public X posts, profiles, and threads without an account or API key.
- [`peer-benchmark`](.agents/skills/peer-benchmark/SKILL.md): Runs gap reviews and prior-art sweeps against peer skill repositories.

#### 6. Specialized Systems & Creative Automation
- [`3d-models`](.agents/skills/3d-models/SKILL.md): Prepares, cleans, and converts VRM avatars, Blender assets, and blendshapes.
- [`threejs`](.agents/skills/threejs/SKILL.md): Builds interactive WebGL/WebGPU 3D model viewers and GPU-optimized scenes.
- [`motion-video`](.agents/skills/motion-video/SKILL.md): Generates programmatic motion-graphics videos via frame-by-frame HTML/CSS rendering.
- [`bot-engineering`](.agents/skills/bot-engineering/SKILL.md): Builds reliable scheduled scrapers, monitors, and Telegram/Discord notification bots with backoff and deduplication.
- [`local-dubbing`](.agents/skills/local-dubbing/SKILL.md): Generates local AI dubbing and actor voice clones with Qwen3-TTS.
- [`rea`](.agents/skills/rea/SKILL.md): Reverse engineers binaries, Electron apps, and .NET assemblies with the REA toolchain.
- [`goldsrc-modding`](.agents/skills/goldsrc-modding/SKILL.md): Compiles Valve 220 maps, BSP lumps, and AMX Mod X Pawn plugins.

### Anatomy of a skill (The House Contract)

Every skill adheres to a strict, standardized anatomy designed for predictable execution:

```
.agents/skills/<name>/
├── SKILL.md             # Discovery metadata, preflight, core workflow, stop rules
└── references/          # Deep procedures loaded only when a specific subtask triggers
    ├── TOPIC_MAP.md     # One-hop directory of procedures
    └── <procedure>.md   # Surgical commands, checklists, and code snippets
```

| Section | Purpose & Operational Guarantee |
|---|---|
| `## Preflight` | Probes host OS, runtime version, and working tree before making any changes. |
| `## Workflow` | Numbered sequential steps; every step produces tangible progress. |
| `## Decision Table` | Explicit conditions mapping detected system states to exact operational branches. |
| `## Real Command Blocks` | Real, non-interactive shell commands bounded by timeouts and quiet flags. |
| `## Stop Rules` | Hard circuit breakers: halts after 3 consecutive errors to prevent hallucination thrashing. |
| `## Rules` | Non-negotiable boundaries: zero secrets, surgical patches, bounded loops, fail-closed guards. |
| `## Checklist` | Verifiable binary criteria that prove completion before handoff. |

## Beyond skills

| Resource | Purpose |
|---|---|
| [Shared operating instructions](.agents/AGENTS.md) | Hats, confirmation table, rules, validation gates, and the final report format |
| [Client configs](.agents/clients/) | Token-optimized `settings.json` (Claude Code) and `config.toml` (Codex) |
| [Repository contract](./AGENTS.md) | How to maintain and validate this catalog |

## Specifications and standards

<details>
<summary><b>Open the specifications this repository follows</b></summary>


This repository strictly conforms to official agent engineering specifications:

| Specification | Standard / Authority | Implementation in this repository |
|---|---|---|
| **Agent Skills** | [agentskills.io](https://agentskills.io) | Strict frontmatter schema (`name`, `description`, `metadata`, `compatibility`), progressive disclosure, and house structure (`Preflight`, `Workflow`, `Rules`, `Checklist`). |
| **Agent Hooks** | Claude Code & Runtime Hooks | Lifecycle interceptors (`PreToolUse` blocks on exit code 2, a JSON `deny`, or a JSON `continue: false`, so guards exit 2 on every error path; `PostToolUse` sanitization), deterministic barriers, and scoped tool matchers. |
| **Model Context Protocol** | [modelcontextprotocol.io](https://modelcontextprotocol.io) | Typed JSON schemas for tools, URI-identified resources, structured prompts, and fail-closed circuit breakers. |

</details>

## Quality checks

From a checkout with Node.js and pnpm available:

```bash
pnpm install --frozen-lockfile
pnpm run validate
pnpm run docs:build
```

Dependency and install-policy changes also require `pnpm run dependencies:check`. See the [dependency protection policy](docs/dependency-policy.md) for exact-version publication age, advisory coverage, upgrade compatibility, and the repository's CI controls.

| Check | Evidence it provides |
|---|---|
| Structure | Valid frontmatter, skill names, required sections, and local references |
| Catalog | README and docs tables match the skill descriptions |
| Budgets | Descriptions and skill bodies stay within the configured limits |
| Routing | Offline lexical ranking of positive and negative prompts |
| Retired names | No skill or instruction still hands off to a merged skill by its old name |
| Approved domains | Every http(s) host a skill cites is listed, with a reason, in [`.agents/approved-domains.toml`](.agents/approved-domains.toml) |
| Documentation | Spelling, relative links, and a buildable documentation site |
| Validator tests | Regression checks for the validation tools |

> [!WARNING]
> Passing checks are necessary, but they do not prove assistant behavior. Routing uses a deterministic lexical scorer and does not run the target assistants. Exercise representative tasks in each client before claiming compatibility.

### CI workflows

| Workflow | Trigger | What it gates |
|---|---|---|
| [`validate.yml`](.github/workflows/validate.yml) | pull requests and pushes to `main`/`master` | cspell and link checks on Markdown, `pnpm run dependencies:check`, `pnpm run validate`, the official `agentskills` validator per skill, `pnpm run docs:build`, and `pnpm run pr:check` on PRs |
| [`security.yml`](.github/workflows/security.yml) | pushes to `main`/`master` | Gitleaks scan through the shared `juninmd/base-actions` reusable workflow |
| [`dependency-audit.yml`](.github/workflows/dependency-audit.yml) | daily at 08:17 UTC and manual | `pnpm run dependencies:check` (publication age plus `pnpm audit`) |
| [`release.yml`](.github/workflows/release.yml) | pushes to `master` and manual | dependency check and `pnpm run validate`, then `node .agents/tools/semantic-release.mjs` |

Inspect detailed reports with `pnpm run evals` and `pnpm run tokens:report`. Budget limits live in the validation tools rather than in a duplicated table here.

## Practice review

The October 2026 review of current primary sources, with the change list and open follow-ups, lives in [docs/practice-review-2026-10.md](docs/practice-review-2026-10.md).

The plan to give every skill a purpose, a gate per step, and a challenge is in [docs/skill-maximization-plan.md](docs/skill-maximization-plan.md); `pnpm run skills:maturity` reports progress.

## Contributing

1. Edit the owning domain under `.agents/skills/<name>/`.
2. Keep the main workflow actionable; link specialist procedures from `references/`. Naming a sibling skill is optional; naming a retired skill is an error.
3. When merging or renaming, add the old name to `.agents/retired-skills.json`, then update callers, reference maps, eval owners, agents, and installation examples.
4. Add realistic positive prompts and negative prompts with their correct owner. Preserve failing cases when fixing descriptions.
5. Regenerate the catalog with `pnpm run catalog:generate`, then run the quality checks above.

Keep one canonical skill tree. Client adapters link or package that source without creating independently maintained copies.

## License

[MIT](./LICENSE). Preserve source attribution and third-party license notices when redistributing references.
