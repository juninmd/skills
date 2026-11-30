# Skill tiers, stack layout, and removals: proposal (2026-11-30)

Status: **proposal; items 1 and 2 of the approved list are applied in a follow-up PR** (Rust, Go, .NET and mobile splits; `portkill` and `media-identification` merges). Everything else still waits for approval. Only the new `tauri-desktop` skill and a 50 to 60 skill ceiling ship with this document. Every other change below waits for approval.

Base: 51 skills on `master` v1.32.1 (50 plus `tauri-desktop`). Evidence comes from `.agents/skills`, `pnpm run tokens:report`, `pnpm run evals`, and a read of each skill's frontmatter, workflow, references, and dated claims. Where a skill was sampled rather than read end to end, the table says so.

## 1. Tiers

A tier answers one question: **when does this skill load by default?**

| Tier | Meaning | Install default |
|---|---|---|
| 1 Core | Used in most repositories, any stack, any week | Always on |
| 2 Stack or domain | Valuable whenever its stack or domain is detected | On when the repo shows the stack |
| 3 Niche | Narrow, personal, or tool-specific | Opt-in |

### Tier 1: core (18)

`starting-dev`, `requirements-planning`, `stack-selection`, `software-architecture`, `code-review`, `refactoring`, `test-engineering`, `git-workflow`, `finishing-dev`, `homologate`, `documentation`, `security-ops`, `observability`, `package-management`, `cloud-devops`, `backend-systems`, `frontend-engineering`, `data-engineering`.

### Tier 2: stack or domain (20)

`tooling-dev`, `performance-engineering`, `ci-speed`, `auth-and-identity`, `readme-standard`, `compiled-backends`, `mobile-engineering`, `ios-engineering`, `electron-desktop`, `tauri-desktop`, `release-autoupdate`, `web-vitals`, `motion-design`, `agent-engineering`, `agent-orchestration`, `mcp-server`, `ai-evals`, `finops-cost`, `product-analytics`, `web-research`.

### Tier 3: niche (13)

`3d-models`, `threejs`, `goldsrc-modding`, `local-dubbing`, `motion-video`, `media-identification`, `x-post-reading`, `rea`, `radar-ia`, `peer-benchmark`, `bot-engineering`, `portkill`, `skill-authoring`.

### How to make tiers real

1. Add `metadata: { tier: core|stack|niche, stack: <name> }` to frontmatter. The spec allows a string map, so no schema change.
2. Make `check-catalog.mjs` require both keys and group the README catalog by tier, then by stack.
3. Keep the five plugins, but ship Tier 3 in a separate `juninmd-labs` plugin so a default install stays under the tier-1 token budget (about 4.7k of 5.35k today).

## 2. Content audit

Method: every skill checked for the repository contract (purpose, numbered workflow, decision table, stop, rules, challenge, checklist), concrete commands or code, and dated claims. The contract is met by all 51; the question here is whether a skill **teaches a procedure** or only lists rules.

### Result

- **Currency is good.** Dated claims match 2026: Swift 6 concurrency, Tailwind v4, WCAG 2.2, INP, React 19 and R3F v9 pairing, pnpm 10.26+ and 11 with `allowBuilds`, Node 22/24 LTS, Python 3.13 `audioop` removal, OAuth 2.1. Two stale lines found and fixed here: `readme-template.md` and the `motion-video` template README said Node 20+, which `package-management` itself marks end of life (2026-04-30).
- **Most skills teach.** Skills with runnable examples and traps: `cloud-devops`, `data-engineering`, `frontend-engineering`, `ios-engineering`, `mobile-engineering`, `package-management`, `security-ops`, `test-engineering`, `ci-speed`, `release-autoupdate`, `performance-engineering`.
- **Rule lists that do not yet teach** (sampled, ranked by gap):

| Skill | Gap | Fix |
|---|---|---|
| `auth-and-identity` | One 52-line reference with one code block; the workflow says "implement PKCE" and "rotate refresh tokens" but shows neither | Add runnable PKCE verifier/challenge code, a refresh-family SQL table and rotation transaction, an RLS policy, a WebAuthn verification walkthrough, and a failing-test per rule |
| `bot-engineering` | Reference has no code; dedupe and backoff are one-liners | Add a complete SQLite dedupe plus `Retry-After` backoff plus heartbeat script and a restart-mid-poll test |
| `product-analytics` | No code blocks in the reference | Add a typed event schema, an SRM check (chi-square) snippet, and a deterministic bucket-assignment function with a test |
| `finops-cost` | One reference, one code block | Add the attribution query, a throttling check, and a worked before/after |
| `peer-benchmark`, `radar-ia`, `rea`, `homologate`, `x-post-reading` | Thin references (28 to 77 lines); fine as procedures, weak on examples | Add one worked run each with real output |
| `stack-selection` | No code; it is a decision record | Acceptable by nature; add a "decision in 5 minutes" worksheet and the reversal condition for each default |

- **Not verified:** the behavioral phase of `docs/skill-maximization-plan.md` (run each Challenge with and without the skill) is still open, so "teaches" here is a read-through judgement, not a measured one. Next step: run the 51 Challenges and keep the evidence.

## 3. Layout by language and stack

Today, plugins group by domain (`core`, `web`, `backend`, `devops`, `ai`). That is fine for browsing, but the biggest skills hold several unrelated stacks, so a load for one stack pays for routing noise from the others. Split only where **content is genuinely stack-specific**; earlier merges (`backend-node`, `backend-python`, `data-analysis`) show that splitting without that test comes back as duplication.

| Today | Proposed | Why |
|---|---|---|
| `compiled-backends` (Go, Rust, .NET) | `rust-engineering`, `go-engineering`, `dotnet-engineering` | Different toolchains and failure modes. Rust is also the core of `tauri-desktop`, so a shared Rust skill (ownership, `thiserror`, tokio, clippy, cargo-deny) is the missing base |
| `mobile-engineering` (24 references, 8.2k lines) | `react-native-expo`, `flutter`, `android-native` | Largest skill by far; each stack uses a disjoint subset of the references |
| `backend-systems` (Bun/Node and Python) | `backend-node-ts`, `backend-python` | Only if its reference loading proves noisy; reversal of an earlier merge, so measure first |
| `frontend-engineering` (24 references, 1.9k lines) | `react-nextjs`, `css-and-design-systems` | React framework work and CSS/token work rarely co-occur |
| `security-ops` (26 references) | `supply-chain-security`, `code-security-privacy` | Dependency and MCP/plugin vetting versus code audit, pen test, LGPD |
| `data-engineering` | `postgres-sql`, `data-analysis` | Query plans and migrations versus pandas profiling |

New skills worth adding (each needs a real procedure, not a topic list): `rust-engineering` (above), `typescript-engineering` (strict config, narrowing, error modelling), `python-engineering` (typing, packaging boundaries, async), `tauri-mobile` only if mobile Tauri is used. `tauri-desktop` is added in this change.

Priority order: Rust, mobile, React/CSS, then the rest. Each split needs eval prompts for the new boundary, updated `generate-plugins.mjs` and `retired-skills.json` aliases, and the token budget re-checked.

## 4. Removal proposal

Nothing here is applied. "Merge" keeps the content as a reference or script in the target skill.

### Skills

| Skill | Action | Reason |
|---|---|---|
| `portkill` | Merge into `tooling-dev` (script plus a short reference) | One script and a table of `lsof`/`ss` commands; a full skill costs a routing slot and about 90 description tokens for a five-line procedure |
| `x-post-reading` | Remove, or fold a trimmed reference into `web-research` | Depends on unofficial keyless endpoints that break without notice and may breach site terms; no test can prove it keeps working |
| `media-identification` | Merge into `web-research` | `web-research` already advertises soundtrack identification; two skills compete for the same prompt |
| `rea` | Move to `juninmd-labs`, keep | Depends on an external tool; useful but not general |
| `local-dubbing`, `goldsrc-modding`, `3d-models`, `motion-video`, `threejs` | Move to `juninmd-labs`, keep | Personal or domain projects; Tier 3 opt-in keeps them out of default routing |
| `radar-ia` vs `peer-benchmark` | Keep both, Tier 3 | Overlap in sources but different outputs (dated digest versus ranked proposals for a target repo) |
| `electron-desktop` | Keep, Tier 2 | `stack-selection` defaults to Tauri; Electron stays as the documented fallback |

### Content

| Where | Action | Reason |
|---|---|---|
| `local-dubbing/references/soul-reaver-pc.md` | Generalize or move beside the project | Single-game notes inside a reusable skill |
| `bot-engineering/references/llm-backed-bots.md` (LiteLLM and ArgoCD notes) | Move to `cloud-devops` or the infra repo | Environment-specific; gateway config lives in the app-charts repository |
| `mobile-engineering`, `ios-engineering` references (130 to 221 code blocks) | Audit and cut passages that restate official docs | Largest token cost; keep decisions, gotchas, and measured numbers, drop "what a widget is" material the model already knows. Not read in full in this pass |
| Skills with Node 20 or older tooling in templates | Done in this change (2 lines) | End of life |

### Order if approved

1. Tier metadata and catalog grouping (no behaviour change).
2. `juninmd-labs` plugin for Tier 3.
3. Merges: `portkill`, `media-identification`, `x-post-reading`.
4. Rust and mobile splits, then the enrichment pass for the thin skills in section 2.

## 5. What shipped with this proposal

- New skill `tauri-desktop` (Tauri 2): commands, state, `Channel` streaming, capabilities and scopes, CSP, IPC tests with `tauri::test`, CI gates, webview differences, binary size. Its Rust test template was compiled and run against tauri 2.13.
- Skill ceiling raised from 50 to 60 (`MAX_SKILLS` in `check-catalog.mjs`), as requested.
- Node 20 references updated to Node 22.
