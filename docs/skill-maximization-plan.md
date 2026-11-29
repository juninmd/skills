# Skill maximization plan

Goal: every skill carries a stated purpose, a specific context, a verifiable gate per step, and a challenge that pulls the strongest work out of the model. This plan defines the standard, measures the gap, and sets the rollout. It does not rewrite the skills yet.

Baseline (`pnpm run skills:maturity`, 2026-11-29): **0 of 50** skills met the standard. Every skill lacked `## Purpose` and `## Challenge`; 32 had fewer checklist items than workflow steps. Status: phases 1 to 3 and 5 are applied (50 of 50, enforced by `validate`); phase 4, the behavioral trial, is open.

## 1. The standard

The four asks map to the Agent Skills specification (agentskills.io) and this repository's house contract (`AGENTS.md`). Nothing here adds a frontmatter field.

| Ask | Where it lives | Spec layer | Rule |
|---|---|---|---|
| Purpose | `## Purpose` right under the title: the outcome in one line, then `Done means:` with one observable end state | Tier 2 body | Two lines. Names what the user holds when the skill finishes, not what the skill does |
| Specific context | Frontmatter `description` (when to select, with sibling exclusions) and `## Preflight` (state detected before acting) | Tier 1 and Tier 2 | Preflight commands read real state (stack, version, branch, env). A rule that only applies to one stack opens with that stack's detection |
| Checklist per step | Every numbered `## Workflow` step has one `## Checklist` line that proves it, in step order | Tier 2 body | `checks >= steps`. A line states evidence (output, file, exit code), not intent |
| Challenge | `## Challenge`: one hard task from the domain, the traps a shallow answer falls into, and the evidence that passes | Tier 2 body, or `references/challenge.md` when over 120 words | Self-check the model runs after the workflow, and a ready-made prompt for evals and behavioral trials |

### Template (additions only; existing sections stay)

```markdown
## Purpose
<Outcome in one line.> Done means: <observable end state>.

## Challenge
Task: <hard, realistic case from the domain>.
Traps: <the two or three shortcuts that look right and fail>.
Pass: <evidence a reviewer can check without trusting the model>.
```

### Writing a good challenge

1. Pick a case where the obvious answer is wrong, such as a flaky test that is a real race, a query that is fast on seed data and slow at scale, or a prompt that works until an injected tool result.
2. Name traps from observed failures, not from imagination. `skill-authoring` already requires recording the rationalization an agent used without the skill; reuse it.
3. Make the pass condition external: a command output, a diff property, a number against a budget. "Explains well" is not a pass.
4. Keep it under about 60 words in the body. Longer cases move to `references/challenge.md`, routed from the reference map.
5. Challenge text is a prompt-quality tool, not a runtime obligation: the workflow never blocks on it.

## 2. Budget and spec fit

- Tier 2 ceiling is 3000 tokens per skill. Purpose plus challenge cost about 100 tokens. Skills near the ceiling (check `pnpm run tokens:report`) move prose into references before adding either section; do not raise the budget.
- Progressive disclosure holds: descriptions stay as routing text, challenge detail loads only from `references/`.
- Name, folder, and the six allowed frontmatter fields are untouched, so the official `agentskills` validator in CI is unaffected.
- No skill names another skill in `AGENTS.md`; routing stays in descriptions.

## 3. Tooling

`.agents/tools/skill-maturity.mjs` (`pnpm run skills:maturity`) prints per skill: has purpose, has challenge, workflow steps, checklist items, gated. `pnpm run skills:maturity:check` runs inside `validate`, so a new skill without the sections fails CI. Unit tests are in `skill-maturity.test.mjs`.

## 4. Rollout

| Phase | Scope | Exit check |
|---|---|---|
| 1 | Add the template to `skill-authoring` (`references/skill-patterns.md`), and the sections to the 10 most used skills: `code-review`, `test-engineering`, `finishing-dev`, `security-ops`, `observability`, `backend-systems`, `frontend-engineering`, `cloud-devops`, `data-engineering`, `requirements-planning` | `pnpm run validate` green; maturity 10/50 |
| 2 | Close the 32 gate gaps, starting with the largest (`readme-standard` 9 steps and 8 checks, `observability` 9 and 6) | every skill `gated` |
| 3 | Remaining skills, one plugin at a time (`core`, `devops`, `backend`, `web`, `ai`) | maturity 50/50 |
| 4 | Behavioral trial per skill: run its challenge with and without the skill, keep the delta as evidence in the PR | recorded pass rate per skill |
| 5 | Enable `skills:maturity --check` inside `validate` | CI fails a new skill without the sections |

Each phase is one PR. Tier 1 and eval prompts do not change, so routing evals (`pnpm run evals:check`) are the regression guard.

## 5. Per-skill plan

Specific context = what the skill must detect or assume that a generic answer would miss. Challenge = the task that stretches the model; the traps are what the checklist must catch. Step-gate work: skills marked **gate** have fewer checklist items than workflow steps today.

### Core (workflow and process)

| Skill | Purpose | Specific context | Challenge (task, trap) | Gate |
|---|---|---|---|---|
| `code-review` | Findings a maintainer would act on | Diff plus spec; read callers before judging | A refactor PR that quietly changes a public default; trap: style nits instead of the contract break | ok |
| `finishing-dev` | A PR that merges green with proof | Repo template, CI gates, default branch | Finish a change whose PR template demands evidence you cannot screenshot; trap: claiming evidence without real output | **gate** |
| `git-workflow` | Recover or ship history safely | Local versus remote state, reflog | Recover a commit lost by a bad rebase on a shared branch; trap: force-push | **gate** |
| `refactoring` | Same behavior, simpler shape | Existing tests, callers | Delete code that looks dead but is reached by reflection; trap: trusting grep alone | ok |
| `requirements-planning` | Buildable acceptance criteria | Who decides, what is irreversible | An ask with two contradictory goals; trap: picking one silently | **gate** |
| `starting-dev` | A repo an agent can work in on day one | Existing `AGENTS.md`/`CLAUDE.md`, build commands | Onboard a monorepo with two package managers; trap: documenting commands never run | **gate** |
| `skill-authoring` | A skill that triggers and changes behavior | The failing baseline prompt | Split a skill that straddles two routes; trap: tuning evals to pass | ok |
| `software-architecture` | Boundaries that survive change | Import graph, ownership | Break a cycle between three modules; trap: moving the cycle to an interface | **gate** |
| `stack-selection` | One justified default | Team skills, constraints, existing lockfile | Choose between two tools with a tie on features; trap: popularity as the reason | **gate** |
| `test-engineering` | Tests that fail on regression | Runner, flake history | Fix a flaky test that is a real race; trap: retry or skip | **gate** |
| `documentation` | Docs a stranger can run | Runnable commands, audience | A runbook whose step 4 is wrong; trap: rewriting prose without executing it | ok |
| `readme-standard` | A README to one fixed standard | Real UI to capture, real commands | Generate the hero and screenshots for a CLI with no UI; trap: invented screenshots | **gate** |
| `homologate` | A Proven, Failed, or Unproven verdict | The real target and the consumer side | Prove a deploy that returns 200 from a stale pod; trap: trusting the health check | **gate** |
| `peer-benchmark` | Ranked proposals backed by numbers | Peer repos at a dated commit | Rank three gaps with a measurable benchmark each; trap: star counts as evidence | **gate** |

### Backend, data, security

| Skill | Purpose | Specific context | Challenge | Gate |
|---|---|---|---|---|
| `backend-systems` | A correct Bun, Node, or Python API | Framework and runtime detected from lockfile | Add pagination to an endpoint with an N+1; trap: caching over the query | **gate** |
| `compiled-backends` | Safe Go, Rust, or .NET services | Toolchain version, ownership model | Fix a goroutine leak that only shows under cancellation; trap: adding a sleep | **gate** |
| `data-engineering` | Reversible schema and fast queries | Engine, size, locks held | Add a NOT NULL column to a large live table; trap: a locking ALTER | ok |
| `auth-and-identity` | An auth design with no confused deputy | IdP, token type, tenancy | Design refresh rotation with replay detection; trap: long-lived JWT | **gate** |
| `security-ops` | Findings with proof and a fix path | Dependency tree, secret scan, data classes | Audit a third-party MCP server; trap: trusting its README | **gate** |
| `mcp-server` | A bounded, validated MCP server | Transport, auth, client | Expose a tool with a destructive side effect; trap: no annotation or confirmation | ok |
| `agent-engineering` | An agent loop that terminates | Step, token, and cost bounds | Stop a loop caused by a tool that always errors; trap: raising the step cap | ok |
| `ai-evals` | Evals that catch regressions | Golden set, judge calibration | Calibrate a judge that favors long answers; trap: no human-labeled sample | **gate** |
| `product-analytics` | Events you can trust | Identity model, sample size | Detect a sample ratio mismatch; trap: reading the lift anyway | ok |

### Delivery, operations, performance

| Skill | Purpose | Specific context | Challenge | Gate |
|---|---|---|---|---|
| `cloud-devops` | A pipeline and rollout with rollback | Cloud, cluster, IaC state | Roll out a change with a drifted cluster; trap: apply without a plan | **gate** |
| `ci-speed` | Faster CI with no dropped tests | Run history, cache keys | Explain a cache that never hits; trap: removing tests | **gate** |
| `observability` | A root cause, not a symptom | Logs, traces, SLOs available | Find the cause of a timeout only in prod; trap: raising the timeout | **gate** |
| `performance-engineering` | A measured before and after | Profiler per runtime, noise floor | Speed a hot path whose profile lies on cold start; trap: one run as proof | ok |
| `web-vitals` | Real-user p75 improvement | CrUX or RUM data | Fix INP that lab tests do not reproduce; trap: Lighthouse only | ok |
| `finops-cost` | Attributed savings | Tags, billing export | Cut LLM spend without a quality loss; trap: a cheaper model with no eval | ok |
| `package-management` | A lockfile that reproduces | pnpm or uv version | Migrate to pnpm with peer conflicts; trap: `--force` | **gate** |
| `release-autoupdate` | A signed, verifiable update path | Tauri 2, key custody | Ship an update that fails signature verification on purpose; trap: skipping the check | ok |
| `tooling-dev` | A CLI with honest exit codes | TTY, pipes, shells | Make a script safe when piped and in CI; trap: prompts in non-TTY | ok |
| `bot-engineering` | A bot that never double-alerts | Seen-state, rate limits | Restart a bot mid-poll; trap: duplicate notifications | **gate** |

### Frontend, mobile, media, research

| Skill | Purpose | Specific context | Challenge | Gate |
|---|---|---|---|---|
| `frontend-engineering` | An accessible, non-generic UI | Framework version, design tokens | Fix a hydration error caused by locale; trap: suppressing the warning | ok |
| `motion-design` | Motion within budget | Reduced motion, compositor properties | Make a sheet draggable at 60fps; trap: animating layout properties | **gate** |
| `mobile-engineering` | A cross-platform app that works offline | Expo or Flutter version, target SDK | Fix an ANR on cold start; trap: moving work to a timer | ok |
| `ios-engineering` | A Swift 6 clean app | Concurrency mode, privacy manifest | Remove a retain cycle in a closure chain; trap: weak everywhere | **gate** |
| `electron-desktop` | A hardened Electron app | contextIsolation, preload surface | Expose a native capability without widening IPC; trap: `nodeIntegration` | **gate** |
| `threejs` | A scene that does not leak | Renderer type, asset formats | Fix GPU memory growth on scene change; trap: no dispose | **gate** |
| `3d-models` | A clean, importable avatar | VRM version, blendshapes | Convert VRM 0.x to 1.0 keeping expressions; trap: dropping shape keys | **gate** |
| `motion-video` | A reel rendered from code | Chrome, ffmpeg, beat map | Lock cuts to a beat grid; trap: drift from variable frame time | ok |
| `local-dubbing` | A distinct voice per character | Reference audio, model | Dub with two similar voices; trap: voices collapse to one | **gate** |
| `media-identification` | The right track with confidence | Stream, fingerprint tools | Identify music under dialogue; trap: reporting a low-confidence match as certain | ok |
| `web-research` | Cited, verified claims | Date, sources reachable | Verify a claim that two sources contradict; trap: choosing the newer by default | **gate** |
| `x-post-reading` | Faithful reads of public posts | Public endpoints only | Read a thread with a deleted quote; trap: inventing the missing text | ok |
| `radar-ia` | A dated digest with raw dumps | Sources and date window | Digest a week with duplicate stories; trap: counting reposts twice | **gate** |
| `rea` | Evidence-based reverse engineering | Binary or ASAR, tool readiness | Trace a function through an obfuscated bundle; trap: guessing intent | **gate** |
| `goldsrc-modding` | A map or plugin that compiles and runs | HLDS and compiler versions | Fix a leak in a map that compiles; trap: editing without recompiling | **gate** |
| `portkill` | The right listener, freed safely | OS, owner process | Free a port held by a restarting container; trap: killing the child | **gate** |
| `agent-orchestration` | Parallel work that merges cleanly | File ownership per worker | Fan out four workers touching one config; trap: unowned shared file | **gate** |

## 6. Measuring success

| Metric | Source | Target |
|---|---|---|
| Skills meeting the standard | `pnpm run skills:maturity` | 50/50 |
| Routing rank 1 | `pnpm run evals:check` | at least 95%, unchanged |
| Tier 2 tokens | `pnpm run tokens:check` | within 3000 per skill |
| Challenge pass rate with skill versus without | behavioral trial per skill (phase 4) | with-skill higher on every skill, recorded in the PR |

## 7. Open decisions and limits

- Whether `## Challenge` stays in the body or moves to `references/challenge.md` for tight skills. Default: body, 60 words.
- The challenge table above is a proposal from reading each description and the headings. Only the maturity gap numbers were measured; no challenge has been run against a model yet.
- Lexical evals do not prove model behavior (see `AGENTS.md`); phase 4 supplies that evidence.
