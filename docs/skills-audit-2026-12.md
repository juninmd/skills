# Skill audit, December 2026

Scope: all 55 skills under `.agents/skills/`, audited against the current Agent Skills specification (`agentskills.io/specification`, fetched 2026-12-01), the Anthropic skill authoring best practices, and this repository's house contract (`AGENTS.md`, sections Skill acceptance and Standardization and specifications). The audit removed repetition and stale claims; no skill lost a unique instruction.

## Baseline

| Check | Result |
|---|---|
| `uvx --from skills-ref==0.1.1 agentskills validate` on every skill directory | all 55 pass |
| `node .agents/tools/validate-agents.mjs .agents` | 55 skills valid |
| `node .agents/tools/skill-maturity.mjs .agents --check` | 55/55 meet the maximum-potential standard |
| `check-catalog`, `check-domains`, `tokens-report --check`, `run-evals --check`, `check-links` | pass |
| Eval coverage (`.agents/evals/*.json`) | 55 files, at least 3 positive prompts and 2 negative prompts each, every negative names an installed skill |

The catalog was already compliant at the machine-checkable level. The audit therefore targeted what a schema validator cannot see: rules stated more than once, detail duplicated between `SKILL.md` and a reference, and claims that went stale after the October review.

## Specification rules that were not enforced

Three spec rules are now part of `validate-agents.mjs`, each with tests in `validate-agents.test.mjs`:

| Rule | Source | Why it matters |
|---|---|---|
| Description in third person, quoted trigger phrases excluded | Anthropic authoring best practices | The description is injected into the system prompt; a shifting point of view breaks discovery |
| Body under 500 lines | Specification, progressive disclosure | The whole body loads on activation; detail belongs in `references/` |
| House section order: Purpose, Preflight, Workflow, Stop, Rules, Challenge, Checklist | House contract | A reader who scans for `## Stop` finds it in the same place in every skill; headings inside fenced templates no longer count as sections |

The order rule caught four skills that put `## Stop` before `## Workflow` (`3d-models`, `goldsrc-modding`, `ios-engineering`, `local-dubbing`). All four are normalized.

## Redundancy findings

Method: sentence-level and section-level n-gram comparison across every skill file (55 `SKILL.md` plus 37k reference lines), followed by a read of each hit. Cross-skill duplication is limited to routing boilerplate ("Open `TOPIC_MAP.md`…"), which is identical on purpose. The real repetition was inside skills, in four shapes:

| Shape | Example | Fix |
|---|---|---|
| The same procedure fenced twice in different references | `security-ops` carried the eleven-step artifact-promotion block verbatim in `audit-workflow.md`, `audit-hunting.md`, and `audit-reporting.md` | One copy in `audit-workflow.md`; the other two carry the prompt framing and point at it |
| A reference that mirrors `SKILL.md` | `mcp-server/references/mcp-integration.md` had its own Preflight, 8-step Workflow, Stop, Rules and Checklist; `electron-desktop/references/electron-architecture.md` was a 112-line clone; `flutter/references/flutter.md` restated the Rules and two references | Unique content kept, the mirror replaced by pointers to the section that owns it |
| A checklist box that restates another box, leaving a workflow step ungated | `bot-engineering`, `homologate`, `3d-models`, `starting-dev`, `agent-orchestration`, `motion-design`, `local-dubbing`, `rea`, `threejs`, `electron-desktop` | The duplicate box replaced by the gate the missing step needed; one box per step |
| A rule stated in Preflight, again in a workflow step, and again in Rules | `documentation`, `data-engineering`, `performance-engineering`, `web-research`, `ai-evals`, `package-management` | Kept where the agent acts on it; the other copies removed or reduced to the halt signal |

## Per-skill result

Verdict `fixed` means at least one redundancy, drift, or contradiction was corrected; `clean` means the skill was read in full and left untouched.

| Skill | Verdict | Change |
|---|---|---|
| `x-post-reading` | clean | — |
| `3d-models` | fixed | Stop moved after Task Routing; two duplicate checklist boxes replaced by the missing phase-order and report gates |
| `agent-engineering` | clean | — |
| `agent-orchestration` | fixed | Duplicate last checklist box replaced by the step-1 justification gate |
| `ai-evals` | fixed | The "at least one model returned `tool_calls`" rule was stated five times; two restatements removed, the SKILL gate and probe contract kept |
| `android-native` | fixed | Duplicate breakpoint table, ANR prevention list, audio-focus table, and a second table of contents removed |
| `auth-and-identity` | clean | — |
| `backend-systems` | fixed | Preflight sentences in `api-design.md` and `caching-strategy.md` that restated workflow step 1 removed |
| `bot-engineering` | fixed | Two duplicate checklist boxes replaced by the source-classification and LLM-step gates; the "no exception" rule kept in Rules |
| `ci-healing` | clean | — |
| `ci-speed` | clean | — |
| `cloud-devops` | clean | — |
| `code-review` | fixed | Reference routing collapsed to the TOPIC_MAP pointer it duplicated |
| `data-engineering` | fixed | Duplicate Preflight sentences in `sql-authoring.md` and `migration-engineering.md` removed; a verbatim Stop/Rules repeat reduced to the gate |
| `documentation` | fixed | Preflight line that restated workflow step 1 removed |
| `dotnet-engineering` | fixed | Verbatim copy of the `## Gates` block removed from `dotnet-architecture.md`; repository-wrapper guidance reconciled with the architecture rule; `ConfigureAwait(false)` removed from ASP.NET Core app-code example |
| `electron-desktop` | fixed | 112-line mirror reference reduced to unique content; duplicated `BrowserWindow` block replaced by a pointer; sandbox labelled Mandatory per the Electron docs; duplicate checklist box replaced by the capability gate |
| `finishing-dev` | fixed | Duplicate re-verification clause removed from checklist box 2 |
| `finops-cost` | fixed | Prompt-cache condition stated twice in `cost-engineering.md`; the paragraph now carries only the expired-prefix fact |
| `flutter` | fixed | `flutter.md` sections 1-3 replaced by pointers to the files that own the detail; unique 8 pt grid and `ConsumerWidget` notes preserved |
| `frontend-engineering` | clean | — |
| `git-workflow` | fixed | Worktree cleanup removed from `rebase-and-recovery.md` and folded into `worktree-workflow.md`; duplicate SHA check removed from the release Preflight |
| `go-engineering` | fixed | Verbatim `## Gates` copy removed from `go-best-practices.md` |
| `goldsrc-modding` | fixed | Stop moved after the build limits; duplicate checklist box replaced by the scope/runtime gate; Rule 1 no longer repeats the grid instruction |
| `homologate` | fixed | Checklist rewritten to one gate per step; Rules keeps cleanup and the no-raw-logs rule |
| `ios-engineering` | fixed | Stop moved after the domain sections; Rules no longer repeats the Purpose boundary list |
| `local-dubbing` | fixed | Stop moved after References; duplicate checklist box replaced by the text-separation gate |
| `mcp-server` | fixed | `mcp-integration.md` house-process mirror removed (48 lines), unique payload example kept in Rules |
| `motion-design` | fixed | Duplicate checklist box replaced by the mechanism gate |
| `motion-video` | clean | — |
| `observability` | fixed | Severity matrix stated in two references; kept in `incident-playbook.md`, `incident-response.md` points at it |
| `package-management` | fixed | Third copy of the pre-commit hook config removed from `prek.md`; expired Node LTS wording made current; `uv lock --script` documented where the file claimed no lockfile existed |
| `peer-benchmark` | fixed | Checklist box 7 no longer repeats box 4 |
| `performance-engineering` | fixed | "No profile, no change" removed from Rules (workflow step and Stop already gate it); closed-loop `autocannon` labelled, open-model alternative stated |
| `product-analytics` | clean | — |
| `radar-ia` | fixed | Checklist box 3 no longer repeats box 7 |
| `react-native-expo` | fixed | `react-native.md` reduced to the rows SKILL.md lacks; form-sheet and search duplication collapsed into `navigation.md`; `state-management.md` intro corrected from Riverpod/Bloc to Zustand/Jotai/TanStack Query; barrel-export example replaced by direct imports |
| `readme-standard` | clean | — |
| `rea` | fixed | Duplicate checklist box replaced by the inventory gate |
| `refactoring` | fixed | Churn and authorship pipelines ran twice in `legacy-discovery.md`; commands now live only in Scope Gate |
| `release-autoupdate` | fixed | Preflight rule list corrected to the 11 rules `audit.mjs` actually runs; `PLATFORMS` rule no longer repeats the Operation Decisions row |
| `requirements-planning` | fixed | Duplicated Stop/Rules items removed from two references; acceptance criteria in `AGENT-BRIEF.md` converted to Given/When/Then; typo fixed |
| `rust-engineering` | fixed | Verbatim `## Gates` copy and `Cargo.lock` bullet removed from `rust-best-practices.md` |
| `security-ops` | fixed | Eleven-step promotion block deduplicated to one copy; agent-ID rule stated once; the two referenced validators now ship in `scripts/` and are tested |
| `skill-authoring` | fixed | `skill-creator.md` Stop no longer repeats two SKILL.md gates |
| `software-architecture` | fixed | Routing list collapsed to TOPIC_MAP; Stop keeps the gate signal; duplicate Preflight sentence removed; Portuguese reference titles translated |
| `stack-selection` | fixed | Checklist consolidated to one box per step; lockfile rule no longer repeated in the Defaults table |
| `starting-dev` | fixed | Duplicate checklist box replaced by the AGENTS.md gate; double-encoded UTF-8 repaired in `codebase-mapping.md` |
| `tauri-desktop` | fixed | Description boundary now names the owning skills (`release-autoupdate`, `stack-selection`) |
| `test-engineering` | fixed | Reference routing collapsed to TOPIC_MAP; duplicate full-suite box replaced by the step-1 and step-6 gates |
| `threejs` | fixed | Duplicate checklist box replaced by the colour-management gate; failed-load fallback kept |
| `tooling-dev` | fixed | Duplicate Preflight sentence removed; third copy of the exit-code mapping replaced by a pointer |
| `typescript` | clean | — |
| `web-research` | fixed | Four duplicate rules removed; checklist split by an attribution line repaired; `uv sync --locked` in CI with the `--frozen` distinction |
| `web-vitals` | fixed | Thresholds removed from the workflow step; the routing table is the single copy |

## Follow-ups closed from the October review

- `uv sync --frozen` in CI examples (`backend-systems`, `web-research`): now `uv sync --locked`, which fails when the lockfile is stale; `--frozen` only hides the drift.
- `package-management/references/pep723-scripts.md`: "no lockfile" contradicted `uv lock --script`; corrected with the `.lock` file it writes.
- `performance-engineering` closed-loop preflight: labelled, with the open-model alternative and the coordinated-omission reason.
- `requirements-planning/references/AGENT-BRIEF.md`: acceptance criteria now Given/When/Then, matching `to-issues-process.md`.
- `test-engineering` retry contradiction: the references that used `retry: 3` no longer exist; the rule and the Excuses table agree.

## Deliberate non-changes

- Routing boilerplate repeated across skills: one canonical sentence in every skill beats 55 variants.
- `## Checklist` mirroring workflow steps: the maturity standard requires one box per step, so box and step state the same outcome at different altitudes.
- References with their own Preflight/Stop/Checklist that are routed as self-contained procedures (`performance-engineering/metric-loop.md`, `test-engineering/quiet-checks.md`, the `security-ops` audit files): they run as their own tasks, and flattening them would lose the gate that makes them executable.
- Imported skills keep `license: MIT`; skills authored here declare none, matching the repository LICENSE.
- `allowed-tools` stays optional and is accepted as a string or a list; the specification marks the field experimental and no skill here uses it.

## Verification

```text
uvx --from skills-ref==0.1.1 agentskills validate <each skill>  -> all 55 pass
node .agents/tools/validate-agents.mjs .agents                  -> 55 skills valid.
node .agents/tools/skill-maturity.mjs .agents --check           -> 55/55 skills meet the maximum-potential standard; 0 gaps.
node .agents/tools/check-catalog.mjs                            -> README skill catalog is current.
node .agents/tools/check-domains.mjs                            -> no unapproved domains.
node .agents/tools/tokens-report.mjs .agents --check            -> Token budgets OK.
node .agents/tools/run-evals.mjs .agents --check --min-rank1 95 -> Routing evals OK.
node .agents/tools/check-links.mjs                              -> no broken relative links.
node --test .agents/tools/*.test.mjs                            -> 215 tests, 0 fail.
cspell (repo scope)                                             -> 0 issues.
vitepress build docs                                            -> build complete.
```
