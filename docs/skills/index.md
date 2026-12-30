# Skills

The catalog contains 67 domain skills. They are intentionally broader than single-tool skills so the model has fewer overlapping routes, while reference files preserve depth. Retired skill names are mapped to their owner in `.agents/retired-skills.json`. The catalog is capped at 67 skills (`pnpm run catalog:check` enforces it); a skill that straddles two domains is split along the domain line rather than stretched.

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

## How Discovery Works

The frontmatter description states what the skill does and when it applies. The workflow and references load only after the skill is selected.

Use explicit invocation when you need to force a domain:

```text
/security-ops
/software-architecture
/react-native-expo
/flutter
/android-native
```
