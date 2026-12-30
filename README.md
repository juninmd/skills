<div align="center">

# Engineering Skills · Evidence First

[![Validate](https://github.com/juninmd/skills/actions/workflows/validate.yml/badge.svg)](https://github.com/juninmd/skills/actions/workflows/validate.yml)
[![Security Scan](https://github.com/juninmd/skills/actions/workflows/security.yml/badge.svg)](https://github.com/juninmd/skills/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-8b5cf6.svg)](#plugin-install)
[![Agent Skills Spec](https://img.shields.io/badge/spec-Agent_Skills-black.svg)](https://agentskills.io)
[![MCP Standard](https://img.shields.io/badge/MCP-standard-10b981.svg)](https://modelcontextprotocol.io)

**67 skills · seven context plugins · one validation gate**

*Production engineering workflows for AI coding assistants: route by description, execute a surgical procedure, stop with reproducible evidence.*

[🧭 Catalog](#skill-catalog) · [🚀 Install](#get-started) · [🧩 Contexts](#context-plugins) · [🛠️ Develop](#development) · [🤝 Contributing](#contributing) · [📚 Docs](#documentation)

<br/>

```bash
git clone https://github.com/juninmd/skills && cd skills && node .agents/tools/install.mjs --dry-run all   # preview, then drop --dry-run
```

<img src="./docs/public/images/hero.gif" alt="Animated demo: a request is routed to the right skill, runs preflight, reproduce, patch and verify steps, then shows the catalog statistics" width="100%" />

</div>

> **A catalog of engineering procedures, not a prompt dump.** Each skill keeps a short workflow and loads deeper references only when the task needs them. The repository ships the validators that keep descriptions honest, so an assistant can pick the right domain without being told its name.

## What it is

A catalog of 67 engineering skills and shared operating instructions for AI coding assistants: Claude Code, Codex, Antigravity, OpenCode, Cursor, and Copilot CLI. It is for engineers who want an assistant to follow a domain workflow and stop with evidence instead of improvising.

- **67 domain skills** under `.agents/skills/`, routed by a one-line description.
- **Seven context plugins plus a global bundle** under `plugins/`, generated from [`.agents/plugins.yaml`](.agents/plugins.yaml).
- **A symlink installer** (`.agents/tools/install.mjs`) that links one checkout into six clients.
- **Validators** in `.agents/tools/`: frontmatter, catalog, token budgets, routing evals, approved domains, links, and the documentation site.
- **A documentation site** built with VitePress from `docs/`.

## Why this repository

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

```mermaid
flowchart LR
    R([Request]) --> D["Discover<br/>a short description<br/>selects the domain"]
    D --> E["Execute<br/>workflow plus the<br/>references it needs"]
    E --> V["Verify<br/>commands, failure cases,<br/>stop conditions"]
    V --> P([Evidence])
```

Each skill covers a whole domain instead of a single trick. Its main workflow stays short; detailed procedures live beside it in `references/` and load only when the task needs them. Each skill names the boundaries it does not own — a **Not this skill** line in the body where present, or a `Not ...` clause in its description — so a routing mistake is easy to spot.

## Get started

Requirements: Node.js 20 or newer for the installer. The checks and the docs site also need pnpm `>=10.34.5 <11`; CI runs Node 24.

Pick **one** install method per client.

| Method | Clients | Stays in sync with the repo | Includes operating instructions |
|---|---|---|---|
| [Plugins](#plugin-install) | Claude Code, Codex, Antigravity, OpenCode | after `marketplace update` and reinstall (OpenCode: live) | Claude Code: instructions via `SessionStart` hook; others: — |
| [Symlink installer](#symlink-installer) | Claude Code, Codex, Antigravity, OpenCode, Cursor, Copilot CLI | yes for skills and instructions; configs on rerun | instructions (client configs are merged into real files; Cursor and Copilot CLI: skills only) |
| [Skills CLI](#copy-with-the-skills-cli) | any client the CLI supports | no, files are copied | no |

### Context plugins

Version 2 splits the catalog into one global bundle and seven focused contexts. Every generated plugin contains only the skills in its context; the global bundle contains all 67. Install the global bundle **or** one or more contexts, never both in the same client.

<!-- contexts:table:start -->
| Context | Plugin id | Skills |
|---|---|---|
| Core workflow | `juninmd-core` | 19 |
| Web UI | `juninmd-web` | 5 |
| Mobile & desktop | `juninmd-mobile` | 5 |
| Creative & 3D | `juninmd-creative` | 5 |
| Backend & data | `juninmd-backend` | 12 |
| Cloud & DevOps | `juninmd-devops` | 11 |
| AI & research | `juninmd-ai` | 10 |
| **Global** | `juninmd` | **67** |
<!-- contexts:table:end -->

```mermaid
flowchart TD
    A["Pick one method per client"] --> B{"Global or contexts?"}
    B -->|juninmd| C["All 67 skills"]
    B -->|one or more of the seven| D["Only the selected contexts"]
    C -. "never both" .-> D
```

The table below is generated from `.agents/plugins.yaml`; do not edit it by hand.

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

**Claude Code**

```bash
claude plugin marketplace add juninmd/skills
claude plugin install juninmd-web@skills
claude plugin install juninmd@skills          # global alternative
claude plugin marketplace update skills
```

Claude Code copies plugins into `~/.claude/plugins/cache`, so run `claude plugin marketplace update skills` and reinstall to pick up repository edits. Updates follow the default branch unpinned: read the diff before updating.

Each Claude Code plugin ships `hooks/hooks.json` and a `SessionStart` hook that emits the plugin's synchronized `AGENTS.md` as additional context, so plugin installs carry the operating instructions without a separate link. `pnpm run validate` fails if any generated copy drifts from `.agents/AGENTS.md` or `.agents/hooks/`.

**Codex**

```bash
codex plugin marketplace add juninmd/skills
codex plugin list
codex plugin add juninmd-web@skills
codex plugin marketplace upgrade skills
```

Codex CLI 0.176.0 and later list skills by name and path only, so a skill whose name does not match the task is never picked on its own. These skills route by their descriptions: add `omit_skill_descriptions = false` under `[features]` in `~/.codex/config.toml` and restart Codex. The [symlink installer](#symlink-installer) sets this for you.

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

Contexts use the object form, with the ids from `opencode/contexts.json` in `options.plugins`. An absent or empty list means the global plugin, and `juninmd` cannot be combined with a context.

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

```bash
opencode debug agents                       # code-review is registered as a subagent
```

### Symlink installer

One canonical checkout, linked into every client. Edits in the repository are live everywhere; nothing is copied.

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
| OpenCode | `~/.config/opencode/skills/<name>` | `~/.config/opencode/AGENTS.md` | `~/.config/opencode/agents/<name>.md` |
| Cursor | `~/.cursor/skills/<name>` | — | — |
| Copilot CLI | `~/.copilot/skills/<name>` | — | — |

The installer also selects a plugin context instead of the whole catalog. Contexts combine; the global bundle cannot be mixed with one.

```bash
node .agents/tools/install.mjs --list-plugins                 # ids, names, and counts
node .agents/tools/install.mjs codex --plugin juninmd-web     # one context
node .agents/tools/install.mjs claude --plugin juninmd-web,juninmd-backend
node .agents/tools/install.mjs --check                        # installed plugins, linked skills, conflicts
node .agents/tools/install.mjs --doctor                       # diagnose install, discovery, and config drift
node .agents/tools/install.mjs --doctor --json                # same report as structured JSON
node .agents/tools/install.mjs --uninstall-config             # remove only the managed client config
```

| Flag | Effect |
|---|---|
| `--dry-run` | Print the plan without writing (always start here) |
| `--plugin <id>` | Install one context, or a comma-separated list of contexts |
| `--list-plugins` | Print plugin ids, display names, counts, and descriptions |
| `--check` | Report installed plugins, repo skill links, and duplicate-install conflicts |
| `--doctor` | Diagnose skill links, plugin manifests, instruction integrity, and managed config per client; exits 1 on errors |
| `--json` | With `--doctor`, print only structured JSON for scripts and CI |
| `--no-config` | Link skills and instructions without merging client config |
| `--uninstall-config` | Remove only the managed config; skills and instructions stay |

> [!NOTE]
> Codex `config.toml` and Claude `settings.json` are never symlinked. The installer merges its template into the real file: TOML keys live between `# BEGIN juninmd-skills managed config` and `# END juninmd-skills managed config`, and JSON key paths are tracked in a sidecar. Keys and tables you already have are left alone, so `codex plugin add` and Claude's own writes keep their state.

```toml
# ~/.codex/config.toml
# BEGIN juninmd-skills managed config
# ... installer-managed keys ...
# END juninmd-skills managed config
```

Existing instruction files are renamed to `*.bak-<timestamp>` before linking, and links to retired skills are pruned on every run. `--no-config` skips both config merges. The installer has no `--help` flag: unknown `--` flags are rejected, and with no client named it targets all six.

<details>
<summary><b>What the installer changes, and Windows specifics</b></summary>

<br/>

- Configs are tuned for low token use: collapsed skill listings, bounded tool output, 1h prompt cache, auto-compact.
- Codex `[plugins.*]` and `[projects.*]` tables stay in your user portion; the installer never copies or manages them.
- On Windows, skill directories become junctions, which need no privilege. File links need Developer Mode or an elevated shell. Without either, `CLAUDE.md` and `GEMINI.md` get a one-line `@path` import stub that tracks the repository; config merge writes a regular file, so it works without symlink privileges.

</details>

### Copy with the Skills CLI

```bash
npx skills add juninmd/skills --list                    # inspect the catalog
npx skills add juninmd/skills --skill backend-systems   # copy one domain
```

The CLI copies files; it does not track the repository or install the operating instructions.

> [!IMPORTANT]
> Use one install method per client. While any plugin from this marketplace is installed, `install.mjs claude` removes the skill links that point into this repository and skips creating new ones, so no skill loads twice. To switch back, run `claude plugin uninstall juninmd-web@skills`, then `node .agents/tools/install.mjs claude`.

## Usage

Skills activate from their frontmatter description or explicitly by name. A request usually crosses several domains, and each workflow ends by naming the one that owns the next step.

```text
/starting-dev           # clarify a request, map a repository, plan slices
/frontend-engineering   # implement or review a web UI
/cloud-devops           # change CI, containers, Helm, or IaC
/code-review            # adversarial review of a diff or plan
/finishing-dev          # review, fix, and open the PR
```

| | Your task | Start with |
|---|---|---|
| 🧭 | Understand an unfamiliar repository or clarify a request | [starting-dev](.agents/skills/starting-dev/SKILL.md) |
| 🛠️ | Build a service or endpoint | [backend-systems](.agents/skills/backend-systems/SKILL.md) |
| 🎨 | Build an accessible web interface | [frontend-engineering](.agents/skills/frontend-engineering/SKILL.md) |
| 🔎 | Investigate failures and incidents | [observability](.agents/skills/observability/SKILL.md) |
| 🧐 | Review a change or simplify code | [code-review](.agents/skills/code-review/SKILL.md) |
| 🔐 | Audit credentials and trust boundaries | [security-ops](.agents/skills/security-ops/SKILL.md) |
| 🚢 | Ship a finished branch as a PR | [finishing-dev](.agents/skills/finishing-dev/SKILL.md) |

Real output from this checkout:

```bash
# Preview the links for one client; nothing is written
node .agents/tools/install.mjs --dry-run opencode
# ... one "link" line per skill, then the instruction links, then the config merge
# Planned 67 skills into opencode.

# Validate every skill's frontmatter and required sections
pnpm run skills:validate
# 67 skills valid.

# Confirm the README and docs catalog match the skill descriptions
pnpm run catalog:check
# README skill catalog is current.
```

## Skill catalog

<!-- skill-catalog:start -->
| Skill | Use it for |
|---|---|
| `3d-models` | Blender cleanup, VRM 0.x/1.0 conversion, VRoid exports, GLB/glTF/FBX prep, MToon, ARKit blendshapes, SpringBone colliders, and Blender MCP |
| `agent-engineering` | bounded loops, strict tool schemas, prompt-injection defense, tool guards, prompt caching, and context pruning |
| `agent-orchestration` | fan-out subagents, isolated workspaces, dynamic workflows, adversarial verification, model councils, and headless runs through auth/quota expiry |
| `ai-evals` | golden eval sets, rubrics, LLM-as-a-judge calibration, RAG/agent regression gates, and tool-calling gateway probes |
| `android-native` | Build and review native Android apps in Kotlin and Jetpack Compose: Gradle flavors, edge-to-edge, predictive back, Play vitals, ANR, runtime permission prompts, adaptive layouts, tests |
| `app-tour` | one captioned scene per feature, real clicks in the live UI |
| `auth-and-identity` | OAuth 2.1, OIDC, Passkeys/WebAuthn, JWT vs opaque sessions, token rotation, RBAC/ABAC, and multi-tenant isolation |
| `backend-systems` | NestJS, FastAPI, DI, DTO validation, OpenAPI contracts, async concurrency, and Redis caching |
| `bot-engineering` | dedupe/seen-state, backoff, keyless endpoints, scheduling, Telegram/Discord/WhatsApp delivery, and LLM steps |
| `browser-extension` | content scripts, service workers, permissions, CSP, messaging, and extension packaging |
| `ci-autopilot` | Install a GitHub Actions autopilot: an agent job repairs failed PR checks, rebases PR branches, resolves simple conflicts (lockfiles, changelogs), and enables auto-merge for low-risk PRs by policy |
| `ci-healing` | Watch GitHub Actions on an open PR and heal failing jobs: read the failed step, classify, fix, push, rerun, and report until green |
| `ci-speed` | slow CI, cold caches, parallel shards, flaky reruns in CI history, wasted push rounds |
| `cloud-devops` | GitHub Actions OIDC, Helm, canary/feature-flag rollouts, sync drift |
| `code-review` | adversarial review, sibling bug variants, and verifying PR review comments |
| `codebase-audit` | a periodic findings ledger with severity and owners |
| `data-engineering` | PostgreSQL, MySQL, zero-downtime DDL, query plans, indexes, PITR backups, and pandas profiling |
| `documentation` | docs verification, runbooks, ADRs, guides, Mermaid, ASCII figures for PRs, code snippet images, PDF/DOCX, OpenAPI |
| `dotnet-engineering` | Build and fix .NET services: ASP.NET dependency injection, async and CancellationToken, EF Core N+1 and migrations, HttpClient lifetime, xUnit tests, dotnet format |
| `electron-desktop` | multi-process boundaries, contextIsolation, sandbox, preload contextBridge, IPC contracts, renderer services, and native performance |
| `feature-innovation` | autonomous innovation waves: mine merged PRs and white-space for one net-new user-facing feature with no conflicting active PR; ship failing-first tests, independent review, Before/After PNGs, ready PR (never merged) |
| `finishing-dev` | any pull request: review subagents, fixes, tests, CI, evidence, default branch |
| `finops-cost` | cost attribution, idle-resource sweeps, rightsizing analysis, K8s CPU throttling, prompt caching, and hard spend guardrails |
| `flutter` | Build and review Flutter apps: widget rebuild cost, Riverpod or Bloc state, GoRouter, Dio networking, ARB localization, Impeller jank |
| `frontend-engineering` | React, Next.js, Vite, Tailwind, component systems, responsive CSS, PWAs, app icons, WCAG, i18n/RTL, anti-slop UI, UI states, frontend builds, masonry |
| `frontend-ui-audit` | Audit, declutter, redesign screens, cards, components: browser checks, states, mobile scroll, sticky overlaps, dead space, ghost styles, overrides, focus, layout drift, premium minimal boxes, badges, glow, accent, primary, dashboard, verdict, screenshot |
| `git-workflow` | Operate Git safely: branches, worktrees, merged-branch cleanup, rebase conflicts, reflog recovery, bisect, commits, and manual release tags |
| `go-engineering` | Build and fix Go services: goroutine leaks, data races, context cancellation, http.Server timeouts, graceful shutdown, errgroup, slog, gofmt, go vet, golangci-lint |
| `goldsrc-modding` | Valve 220 .map geometry, ZHLT/VHLT compiles, BSP30 lumps, CS 1.6 entities, and Pawn (.sma/.amxx) natives, forwards, precache, and crashes |
| `homologate` | live or staging acceptance, deployed-version checks, real triggers, and Proven/Failed/Unproven verdicts |
| `k3s-environment` | k3s host, ingress, TLS, and backup lifecycle |
| `local-dubbing` | reference audio prep, dialogue translation, pronunciation checks, original-versus-synthetic comparison, and multi-character manifest planning |
| `mcp-server` | Use when building, hardening, or testing MCP servers: tool schemas, stdio, HTTP transport, OAuth, serving Agent Skills via skills/list |
| `motion-design` | CSS micro-interactions, easing budgets, springs, enter/exit, gestures, reduced motion, compositor layers |
| `motion-video` | reels, kinetic typography, HTML/CSS render frame by frame, beat-locked music |
| `observability` | OTel logs/traces, alerting, SLOs, error budgets, postmortems, timeouts, log-watch-fix |
| `opportunity-prototype` | Explore a repo or path (code, docs, issues, PRs); pitch 3-5 ideas to improve it by impact/effort in a clickable HTML prototype |
| `package-management` | Operate and migrate pnpm (JS/TS) and uv (Python) toolchains: workspaces, catalogs, overrides, patches, pyproject.toml, PEP 723, Ruff, prek, Dependabot weekly dependency updates, transitive cooldowns, and lockfiles |
| `peer-benchmark` | gap reviews and prior-art sweeps |
| `performance-engineering` | Rust flamegraph, Node/Bun/TS/WebAssembly profiling, k6 load test, N+1, memory leaks, idle CPU polling loops, benchmark noise, deep source sweeps |
| `pr-footer-badges-evidence` | Model/Harness PR footer badges and before/after screenshots in the PR description pinned to the commit SHA |
| `product-analytics` | tracking plans, server-side outcome events, identity merging, power calculations, sample ratio mismatch, and guardrails |
| `prompt-verification` | Check request before spec/plan/code: existing code, PRs, issues, deps, current libraries, docs, MCP; risks, evidence; verdict reuse/extend/build/recheck premise |
| `python-engineering` | pyright strict, ruff rules, TaskGroup, PyO3/maturin, GPU torch |
| `qa-tester` | QA a project as its user |
| `radar-ia` | daily/weekly AI radar digests |
| `rea` | rea-agents setup, MCP readiness, native decompilation/xrefs, JS/Electron ASAR/IPC analysis, .NET assemblies, and browser observations |
| `react-native-expo` | Build and review React Native apps on Expo: Expo Router navigation, permissions, EAS builds, Reanimated 4, FlashList, expo-image, offline state |
| `readme-standard` | Create or audit a project README.md to one standard: centered header with a repo-specific hero image, badges, navigation, mandatory UI screenshots or demo GIF, fixed section order, verified commands |
| `refactoring` | legacy discovery, characterization tests, seams, strangler migrations, and post-refactor follow-up |
| `release-autoupdate` | Tauri 2 desktop releases and in-app auto-updates: audit a repo against the baseline, draft-first signed matrix builds, a verified latest.json, and an updater that asks before installing |
| `requirements-planning` | interviews, acceptance criteria, PRDs, specs, agent briefs, vertical slices, and triage |
| `rust-engineering` | Build, review, fix Rust services and libraries: ownership and borrow errors, idiomatic APIs, unsafe blocks, Result and thiserror, Tokio fan-out, timeouts, shutdown, clippy, Axum or Tonic |
| `security-ops` | vulnerability audit, CVE scan/lockfile advisory, secret, LGPD/GDPR, MCP prompt injection, npx, pentest |
| `skill-authoring` | SKILL.md authoring, gotchas sections, progressive-disclosure references, scripts/assets, splitting straddling skills, and deciding if a task deserves a skill |
| `software-architecture` | module boundaries, ubiquitous language, CONTEXT.md glossaries, repo layout, ADRs, and import cycles |
| `stack-selection` | TypeScript, Bun vs Node, pnpm, Python uv vs pip, NestJS, FastAPI, Drizzle ORM, Biome, test runner, Scalar vs Swagger, new desktop app: Tauri or Electron, LLM SDK, toasts, adopting/replacing libraries |
| `starting-dev` | authoring AGENTS.md/CLAUDE.md project instructions, onboarding codebase dependency maps, autonomous dev loop (research, throwaway prototype variants, plan), pending-work checklists, worktrees awaiting PRs, session handoffs (state, evidence, next actions) |
| `systematic-debugging` | Debug bugs and failures: deterministic reproduction, layered diagnosis, falsifiable root-cause evidence, causal topology, defense-in-depth verification |
| `tauri-desktop` | #[tauri::command], State, Channel streaming, capabilities, permission scopes, CSP, mock-runtime IPC tests, webview differences |
| `test-engineering` | TDD, unit/integration tests, Vitest, pytest, Playwright, flaky failures, ephemeral UI capture, coverage |
| `threejs` | GLTFLoader viewers, lighting, raycasting, WebGPURenderer, TSL shaders, KTX2/Draco, and GPU disposal |
| `tooling-dev` | Build and maintain CLIs, shell scripts, developer automation, and code generators: args, exit codes, TTY/piping, config discovery, signals, strict shell safety, and packaging |
| `typescript` | Use when modeling TypeScript types, unions, narrowing, and brand ids, removing any and type assertions, or changing strict mode or tsconfig |
| `web-research` | multi-source search, HTML tables, library versions, breaking changes before upgrade, changelogs, and citations |
| `web-vitals` | LCP, INP, CLS, Lighthouse audits, RUM, CrUX field data, render-blocking resources, and TTFB triage |
| `x-post-reading` | post URLs/ids, recent profile posts, engagement counts, quoted posts, long-form notes, and replies |
<!-- skill-catalog:end -->

## How the skills work

A skill is a short procedure plus the references a task may need. The catalog is generated from frontmatter, so the README and the docs tables cannot drift from the source.

```text
.agents/skills/<name>/
├── SKILL.md             # discovery metadata, preflight, workflow, stop rules
└── references/          # deep procedures loaded only when a subtask triggers
    ├── TOPIC_MAP.md     # one-hop directory of procedures
    └── <procedure>.md   # commands, checklists, and code snippets
```

| Section | What it guarantees |
|---|---|
| `## Preflight` | Probes the host OS, runtime version, and working tree before changing anything. |
| `## Workflow` | Numbered steps; each one produces tangible progress. |
| `## Decision Table` | Maps detected states to exact operational branches. |
| `## Real Command Blocks` | Non-interactive commands bounded by timeouts and quiet flags. |
| `## Stop Rules` | Circuit breakers, including halting after repeated failures instead of thrashing. |
| `## Rules` | Non-negotiable boundaries: no secrets, surgical patches, bounded loops, fail-closed guards. |
| `## Checklist` | Binary criteria that prove completion before handoff. |

The installer links a five-line global instruction file, [`.agents/AGENTS.md`](.agents/AGENTS.md), into each client. It used to ship an 11 KB persona; the [instruction ablation](.agents/ablation/RESULTS.md) found that the longer text scored no better and cost more per run, so the skills carry the domain rules and the global file keeps only what no skill or check covers.

### Lifecycle map

```mermaid
flowchart LR
    A["1 · Decide<br/>stack-selection<br/>software-architecture"] --> B["2 · Frame<br/>requirements-planning<br/>starting-dev · web-research"]
    B --> C["3 · Build<br/>backend · packages · frontend<br/>mobile · data · tooling"]
    C --> D["4 · Prove<br/>test-engineering<br/>performance-engineering"]
    D --> E["5 · Review<br/>code-review<br/>security-ops"]
    E --> F["6 · Ship<br/>finishing-dev<br/>git-workflow · cloud-devops · release-autoupdate"]
    F --> G["7 · Operate<br/>observability<br/>documentation"]
    G -->|regression, incident, next ask| B
```

Seven skills sit outside the cycle and load whenever their subject appears: [`radar-ia`](.agents/skills/radar-ia/SKILL.md) for AI ecosystem digests, [`bot-engineering`](.agents/skills/bot-engineering/SKILL.md) for scheduled scraper and notification bots, [`3d-models`](.agents/skills/3d-models/SKILL.md) and [`threejs`](.agents/skills/threejs/SKILL.md) for 3D assets and scenes, [`goldsrc-modding`](.agents/skills/goldsrc-modding/SKILL.md) for GoldSrc maps and AMX Mod X, [`motion-video`](.agents/skills/motion-video/SKILL.md) for code-rendered motion graphics, and [`local-dubbing`](.agents/skills/local-dubbing/SKILL.md) for local Qwen3-TTS voice dubbing.

## Development

Requires Node.js 20+ and pnpm `>=10.34.5 <11`.

```bash
pnpm install --frozen-lockfile   # dependencies for the validators and docs site
pnpm run validate                # every gate listed below, run locally
pnpm run docs:build              # build the VitePress site from docs/
pnpm run plugins:generate        # regenerate plugin manifests, marketplaces, and tables
pnpm run catalog:generate        # regenerate the README and docs catalog tables
pnpm run skills:evaluate         # SkillEvaluator Tier-1 report per skill
```

CI runs the same gates with `CI=true pnpm run validate`, plus `pnpm run dependencies:check`, the official `agentskills` validator per skill, `pnpm run docs:build`, and `pnpm run pr:check` on pull requests.

The SkillEvaluator regression gate (`pnpm run skills:evaluate:changed`) runs on pull requests without any LLM secret. It evaluates only changed skills and fails on findings introduced relative to the base branch; pre-existing upstream findings do not block. New skills ignore finding patterns already accepted anywhere in the base catalog, which are reported as informational.

The dependency-age gate (`pnpm run dependencies:age`, part of `dependencies:check`) enforces the `minimumReleaseAge` cooldown declared in `pnpm-workspace.yaml` (1440 minutes = 24h): every locked release must be at least that old and match the registry integrity. It fetches registry metadata once per package name (retrying transient 429/5xx failures; concurrency via `CHECK_DEPENDENCY_AGE_CONCURRENCY`), honors a `registry=` from `.npmrc`/`pnpm-workspace.yaml`, and `--json` writes `dependency-age-report.json` with the failures. See [docs/dependency-policy.md](docs/dependency-policy.md).

### Validation

Run the full gate before opening a pull request:

```bash
pnpm install --frozen-lockfile
CI=true pnpm run validate
```

| Check | Evidence it provides |
|---|---|
| Structure | Valid frontmatter, skill names, required sections, and local references |
| Skill security | Scans `.agents/skills`, `.agents/AGENTS.md`, `.agents/hooks`, and `.claude/skills` for credential and environment reads, dotenv and SSH paths, invisible Unicode, downloads and decode-then-execute payloads, archive, executable, and symlink carriers, bundled node_modules, persistence, reverse shells, agent-execution triggers, hidden prompt injection, and suspicious staging hosts; reviewed exceptions live in the security allowlist. Static analysis cannot catch paraphrased or non-English instruction overrides, or text rendered inside images; those need LLM or multimodal review |
| Maturity | Each skill has a purpose, a gate per step, and a challenge |
| Catalog | README and docs tables match the skill descriptions |
| Budgets | Descriptions and skill bodies stay within the configured limits |
| Routing | Offline lexical ranking of positive and negative prompts |
| Retired names | No skill or instruction still hands off to a merged skill by its old name |
| Approved domains | Every http(s) host a skill cites is listed, with a reason, in [`.agents/approved-domains.toml`](.agents/approved-domains.toml) |
| Instructions | No instruction file names a skill directly |
| Documentation | Spelling, relative links, and a buildable documentation site |
| Plugin manifests | Generated plugins, marketplaces, and `opencode/contexts.json` match `.agents/plugins.yaml` |
| SkillEvaluator | Tier-1 static/security regression against the base branch, no LLM; `pnpm run skills:evaluate` reports all skills locally |
| Validator tests | Regression checks for the validation tools |

The security linter normalizes Unicode and homoglyphs, decodes base64 and hex payloads, decodes UTF-16 files, inspects ZIP archives and executables, reports symlinks, and lists skipped binary files. It is static and fails closed on allowlist drift; review new allowlist entries and scan paraphrased or image-rendered instructions with a model.

For changed or external skills, the optional LLM semantic audit (`pnpm run skills:audit:llm -- <path>`, requires `OPENCODE_API_KEY`) runs with zero tools and treats the skill text as untrusted data; its verdict is advisory and is not part of `validate`.

Inspect routing and budget detail with `pnpm run evals`, `pnpm run tokens:report`, `pnpm run skills:scorecard -- <skill>`, and `pnpm run skills:handoffs -- --check` (add `--mermaid` to export the cross-skill handoff graph). Dependency or install-policy changes also require `pnpm run dependencies:check`; the [dependency policy](docs/dependency-policy.md) lists the controls.

> [!WARNING]
> Passing checks are necessary, but they do not prove assistant behavior. Routing uses a deterministic lexical scorer and does not run the target assistants. Exercise representative tasks in each client before claiming compatibility.

### Release

Releases are automatic on `master`. [`release.yml`](.github/workflows/release.yml) validates the repository, then runs [`semantic-release.mjs`](.agents/tools/semantic-release.mjs), which reads commits since the last `v*` tag and bumps the version:

| Commit since the last tag | Bump |
|---|---|
| `fix:`, `perf:` | patch |
| `feat:` | minor |
| `feat!:`, `fix!:` with a `BREAKING CHANGE:` footer | major |

The script updates `package.json`, `plugin.json`, every marketplace entry, and the per-context plugin manifests, then tags `vX.Y.Z`, pushes the commit and tag atomically, and creates a GitHub Release. Commits containing `[skip ci]` are ignored, so the release commit does not trigger another release. Use `feat!:` (and a breaking-change explanation in the body) for a major; never force-push or rewrite a published tag.

## Contributing

1. Edit the owning domain under `.agents/skills/<name>/`.
2. Keep the main workflow actionable; link specialist procedures from `references/`. Naming a sibling skill is optional; naming a retired skill is an error.
3. When merging or renaming, add the old name to `.agents/retired-skills.json`, then update callers, reference maps, eval owners, agents, and installation examples.
4. Add realistic positive and negative prompts with their correct owner to `.agents/evals/<name>.json`. Preserve failing cases when fixing descriptions.
5. Run `pnpm run catalog:generate` and `pnpm run plugins:generate`, then `CI=true pnpm run validate`.

Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`); the subject says what changed and the body says why. Keep one concern per commit and one canonical skill tree: client adapters link or package the source without creating independently maintained copies. The repository contract is in [`AGENTS.md`](AGENTS.md), and skill authoring guidance is in [`skill-authoring`](.agents/skills/skill-authoring/SKILL.md) and the [skill tiers proposal](docs/skill-tiers-and-stacks-proposal.md).

## Documentation

| Document | What's inside |
|---|---|
| 📖 [Getting started](docs/getting-started.md) | Install paths, plugin commands, frontmatter, and validation |
| 🧩 [Plugin migration](docs/plugins-v2-migration.md) | The 2.0.0 context split and how to move installs |
| 🛠️ [Repository contract](AGENTS.md) | How to maintain and validate this catalog |
| 🧭 [Lifecycle and ownership](docs/migration-agents-to-skills.md) | The custom-agent to skill map |
| 🔐 [Dependency policy](docs/dependency-policy.md) | Publication age, advisories, and upgrade controls |
| 📊 [Practice review](docs/practice-review-2026-10.md) | October 2026 primary-source review and open follow-ups |

![Documentation site home page rendered from docs/, showing the hero, three feature cards, quick setup, and example routing](docs/screenshot.png)

The VitePress site in `docs/` is built with `pnpm run docs:build` and published from the same sources.

## Known limitations

- Routing evals are an offline lexical approximation; they do not execute a model or a client.
- Plugin updates follow the default branch unpinned. Read the diff before updating a client.
- Claude Code copies plugins into a cache, so edits need `claude plugin marketplace update skills` and a reinstall.
- Only the Claude Code plugin delivers the operating instructions through its `SessionStart` hook; other clients' plugins and skills-only installs need the symlink installer to link `AGENTS.md`.
- The installer has no `--help`; start with `--dry-run` and check flags against this README.

## License

[MIT](./LICENSE). Preserve source attribution and third-party license notices when redistributing references.
