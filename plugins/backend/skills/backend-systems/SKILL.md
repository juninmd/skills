---
name: backend-systems
description: |
  Implement backend services, APIs, and caching in Bun, Node.js, and Python. Use for NestJS, FastAPI, DI, DTO validation, OpenAPI contracts, async concurrency, and Redis caching. Trigger on 'add an endpoint', 'build this API', 'design the REST contract', 'cache this with Redis'. Not rust-engineering, stack-selection, or data-engineering.
---

# Backend Systems

## Purpose

A correct API in Bun, Node, or Python. Done means: `/health`, SIGTERM drain, and tests are green.

**Not this skill:** Go, Rust, and .NET services (`rust-engineering`, `go-engineering`, `dotnet-engineering`), choosing the runtime, framework, or ORM (`stack-selection`), query plans and schema design (`data-engineering`), module boundaries (`software-architecture`), test suite design (`test-engineering`), or pnpm/uv/Ruff/Dependabot toolchain work (`package-management`). Python libraries, CLIs, scripts, typing, and pytest outside an HTTP service: `python-engineering`.

## Preflight

```bash
rg --files -g '!node_modules' -g '!.git' -g '!.venv' -g package.json -g bun.lock -g bun.lockb -g bunfig.toml -g '*lock*' -g Cargo.toml -g pyproject.toml -g go.mod -g '*.csproj' -g '*ci*' | head -50
```

Read manifests, lockfiles, scripts, and CI before choosing commands. Delegate greenfield stack choices to `stack-selection`; existing deployment and runtime requirements win. A `bun.lock` file alone does not prove the service deploys on Bun. Verify only the detected toolchain's version, native addons, and Node API compatibility.

## Workflow

1. Establish runtime, framework, package manager, supported versions, and executable quality gates. Preserve existing stacks; never migrate incidentally.
2. Define request/response schemas, auth boundaries, error mapping, pagination, and idempotency where retries can duplicate writes. Read [API design](references/api-design.md) for contract changes.
3. Implement the vertical slice using the stack reference below. Keep blocking work out of async handlers; define cancellation, deadlines, and resource cleanup for affected I/O.
4. For caching, establish source of truth, key scope (including tenant), invalidation, and failure behavior using [caching strategy](references/caching-strategy.md).
5. Verify `/health` smoke check, graceful `SIGTERM` drain (stop accepting, finish in-flight requests, close pools), malformed input, auth, timeout, and duplicate-request paths against isolated dependencies. Run repository checks.
6. Report runtime and command evidence, including anything unverified. Hand delivery to `finishing-dev`; use `performance-engineering` for measured bottlenecks.

## Stack Decisions and Gates

Commands below are templates: use existing script names, environment, and package manager. Do not install unrelated toolchains or silently skip a required gate.

| Detected stack | Gates | Operational trap |
|---|---|---|
| Bun / TypeScript | `bun --version`; `bun run typecheck`; `bun run lint`; `bun run test`; `bun run build`; `rg -n emitDecoratorMetadata tsconfig*.json` | Running TS does not typecheck it; verify native addons and NestJS `emitDecoratorMetadata` behavior under Bun before assuming Node parity |
| Node.js / TypeScript | `node --version`; `pnpm run typecheck`; `pnpm run lint`; `pnpm run test`; `pnpm run build` | Use npm/yarn when its lockfile owns the project; package manager is separate from runtime |
| Python / uv | `uv run ruff check .`; `uv run ruff format --check .`; `uv run pytest`; configured `ty`/`pyright`/`mypy` | Sync SDK/DB calls block async endpoints; scope `AsyncSession` per request via `Depends`, never share across concurrent tasks, and close clients in lifespan |

## Reference Routing

- Bun and Node implementation: [backend-node.md](references/backend-node.md); inspect Bun's [Node compatibility](https://bun.sh/docs/runtime/nodejs-compat) before assuming parity. Use [NestJS](references/nestjs-best-practices.md) only for that framework.
- Python services: [backend-python.md](references/backend-python.md); [FastAPI](references/fastapi-best-practices.md) for Pydantic and dependency lifetimes.
- Circuit breakers, bulkheads, and at-least-once delivery with dedup for service-to-service calls: [resilience-patterns.md](references/resilience-patterns.md).
- Turning a broad backend ask into a few named design obligations with acceptance checks: [design-vocabulary.md](references/design-vocabulary.md).
- Rust, Go, and .NET services: `rust-engineering`, `go-engineering`, `dotnet-engineering`. Toolchain/package managers: `package-management`.
- TypeScript shapes, strict flags, casts, and boundary parsing: `typescript`.
- All other backend references: [Reference Map](references/TOPIC_MAP.md).

## Stop

- Required checks fail, dependencies cannot be isolated, or the target runtime cannot execute the service: report the blocker before claiming completion.
- A change needs live database mutation or deployment outside existing authorization: prepare and validate the change before requesting that action.
- A retry can duplicate a side effect, tenant data crosses a cache key, or owned background work has no `SIGTERM` shutdown path: repair the contract.

## Rules

- Hand schemas and migrations to `data-engineering`, deployment to `cloud-devops`, module boundaries to `software-architecture`, test suites to `test-engineering`, and security audits to `security-ops`.
- Public responses must not leak dependency errors or credentials; preserve error causes internally for diagnosis.
- Avoid unbounded concurrency and per-request client pools. Bound work using measured capacity and the downstream limit.
- Hand type modeling to `typescript`; a runtime guard or DTO change that widens a public type belongs there too.

## Challenge

Task: Paginate an endpoint that suffers an N+1.
Traps: Caching over the slow query; pagination with no upper bound.
Pass: Query count drops and is asserted; responses are paginated with a cap.

## Checklist

- [ ] Runtime, package manager, and gates match manifests and deployment target.
- [ ] Contract, auth, idempotency, and cache scoping verified on isolated dependencies.
- [ ] `/health` smoke check and graceful `SIGTERM` drain verified.
- [ ] Format, lint, typecheck, tests, and build pass with command output recorded.
- [ ] Schemas, auth boundary, errors, pagination, and idempotency are defined before the slice is built.
- [ ] Cache key scope, invalidation, and failure behavior are stated.
