---
name: stack-selection
description: |
  Choose default technologies before code exists. Use for TypeScript, Bun vs Node, pnpm, Python uv vs pip, NestJS, FastAPI, Drizzle ORM, Biome, test runner, Scalar vs Swagger, new desktop app: Tauri or Electron, LLM SDK, toasts, adopting/replacing libraries. Trigger on 'which should we use', 'X or Y for this project'. Not backend-systems or software-architecture.
---

# Stack Selection

## Purpose

One justified default. Done means: an ADR records the choice and a reversal trigger.

**Not this skill:** an established stack with no migration authorized (follow it), implementing a pick already made (`backend-systems`, `rust-engineering`, `go-engineering`, `dotnet-engineering`, `frontend-engineering`, `data-engineering`), or module boundaries and domain design (`software-architecture`).

## Preflight
Read what already exists before recommending anything. An established stack wins over any default here.

```bash
rg --files --hidden -g package.json -g '*.lock' -g 'bun.lock*' -g pyproject.toml -g Cargo.toml -g '*.toml' -g 'docker-compose*' -g '.github/workflows/*' -g '!node_modules' -g '!.git' | head -50
cat package.json 2>/dev/null | head -40
git log --oneline -10 -- package.json pyproject.toml
```
Identify the runtime, package manager, linter, test runner, and data store actually in use. A greenfield directory is a default decision; an existing repository is a migration decision.

## Workflow
1. Classify the decision: greenfield, adding a capability to an existing stack, or replacing an incumbent. Only greenfield starts from the defaults table.
2. State the constraints that can overrule a default: platform, hosting, team skill, contracts, compliance, license, and libraries that pin a runtime.
3. Pick from the defaults table. Name the chosen option, the constraint it satisfies, and the closest rejected alternative.
4. Verify before committing with live registry and security checks — never adopt from memory:
   - JS/TS: `npm view <pkg> version time.modified license engines` and `pnpm audit`
   - Python: `uv pip compile` / `uv tree` and `pip-audit` (or `uvx pip-audit`)
   - Rust: `cargo info <crate>` and `cargo audit`
5. Record the decision in an ADR, README, or `AGENTS.md` with the tradeoff and explicit reversal trigger — see [decision records](references/decision-records.md).
6. For a replacement, size the migration first: blast radius, coexistence path, and rollback. Strangle incrementally; a rewrite needs an explicit decision.

## Defaults

| Decision | Default | Close alternative and when it wins |
|---|---|---|
| JS/TS language | TypeScript, `strict` | Plain JS only for a throwaway script |
| JS runtime | Node LTS (NestJS / enterprise) or Bun (Hono / greenfield TS) | Match ecosystem: NestJS decorator metadata and native addons run cleanest on Node LTS; Bun-only services pair Bun runtime with `bun install` |
| JS package manager | pnpm (Node) or `bun install` (Bun-only) | Never mix lockfiles in one workspace |
| Python toolchain | uv for env, interpreter, and deps | Existing Poetry/pip repos stay until a deliberate migration |
| HTTP API (TS) | NestJS (multi-module services) or Hono (edge / lightweight) | Fastify for high-throughput Node services without NestJS DI overhead |
| HTTP API (Python) | FastAPI with Pydantic v2 | Django when batteries-included admin and monolith ORM are required |
| API documentation | Scalar over generated OpenAPI | Swagger UI only where already embedded and pinned |
| Lint and format | Biome (TS), Ruff (Python) | ESLint only when a required plugin has no Biome equivalent |
| Test runner | Vitest (TS), pytest (Python) | `bun test` in Bun-only repos; Jest only where already standardized |
| End-to-end | Playwright | — |
| Validation & contract | Zod (TS), Pydantic v2 (Python); OpenAPI generated client | tRPC when producer and consumer live in one monorepo |
| HTTP client | Native `fetch` with explicit timeout and backoff | Axios only where already standardized |
| ORM / DB layer (TS) | Drizzle ORM | Prisma (schema-first teams), typed SQL query builders, or raw SQL for hot/analytical queries |
| ORM / DB layer (Python) | SQLAlchemy 2 (async) + `psycopg` | SQLModel for small FastAPI CRUD; raw SQL for analytics |
| Relational database | PostgreSQL | SQLite for local, embedded, or single-writer |
| Migrations | Drizzle Kit (TS), Alembic (Python) | Never schema autosync outside local development |
| Cache & background jobs | Redis + BullMQ | Postgres-backed queue (`pg-boss`) when Redis is not worth operating |
| Vector search & retrieval | `pgvector` with hybrid full-text + vector + reranking | Dedicated vector store above ~10M vectors or strict filtered-latency budgets |
| LLM integration | AI SDK | Provider SDK directly when a feature has no AI SDK surface; LiteLLM gateway only for multi-provider routing/budgets |
| Desktop app | Tauri | Electron when a required native Chromium integration blocks Tauri (`electron-desktop`) |
| Mobile & Web app | React Native (Expo); React + Vite | Next.js only when SSR/ISR is a real requirement; native mobile when platform APIs demand it |
| Monorepo | pnpm workspaces + Turborepo | Single package until a second consumer exists |

Open [stack rationale](references/stack-rationale.md) for why each default holds (including platform, CI/CD, observability, and auth defaults delegated to `cloud-devops`, `observability`, and `auth-and-identity`). For frontend components and utilities (toasts, command palettes, charts, inputs, virtualization), check [ui-component-selection.md](references/ui-component-selection.md). All mappings: [TOPIC_MAP.md](references/TOPIC_MAP.md).

## Stop
- The constraint that decides the pick is unknown (host, platform, compliance, team): ask instead of guessing.
- A default conflicts with the repository's established stack and no one authorized a migration.
- The candidate is unmaintained, incompatible with the chosen runtime, or has an unresolved CVE or license conflict (blocks adoption; never "check later").

## Rules
- Defaults are starting points, not mandates. A stated constraint beats the table; preference does not beat a working incumbent.
- One new dependency per problem, and only when the platform or standard library cannot do it.
- Never mix package managers or lockfiles in one workspace; pin runtime and package manager in manifests.
- Verify current APIs against the target major's changelog before writing code.
- `starting-dev` owns scaffolding; `backend-systems`, `rust-engineering`, `go-engineering`, `dotnet-engineering`, `frontend-engineering`, and `data-engineering` own implementation once the pick is made.

## Challenge

Task: Choose between two tools that tie on features.
Traps: Popularity as the reason; adopting from memory.
Pass: Version and advisories checked live; closest rejected option named.

## Checklist
- [ ] Existing manifests inspected; decision classified as greenfield, addition, or replacement.
- [ ] Constraints stated; chosen option and closest rejected alternative named.
- [ ] Live maintenance, license, CVE, and runtime compatibility verified.
- [ ] Decision recorded with reversal trigger (and migration/rollback plan if replacing an incumbent).
- [ ] The deciding constraint is named and the closest rejected option is recorded.
- [ ] The decision and its reversal trigger are written in an ADR or AGENTS.md.
