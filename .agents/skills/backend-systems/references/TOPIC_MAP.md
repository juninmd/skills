# backend-systems Reference Map

Read only the files needed for the current task.

| Reference | Open when |
|---|---|
| `api-design.md` | Designing a new endpoint or contract, or deciding whether a change is breaking and needs versioning |
| `backend-node-real-world-cases.md` | Fixing a Node.js/NestJS endpoint, resolver, or pnpm-workspace bug — check the applicable case checklist first |
| `backend-node.md` | Starting Node.js backend work — repo preflight, ESM/CJS error symptoms, or graceful SIGTERM shutdown |
| `backend-python-real-world-cases.md` | Fixing a FastAPI endpoint, async/I/O bug, or Ruff/type-checker migration — check the applicable case checklist first |
| `backend-python.md` | Starting Python backend work — repo preflight, or diagnosing a blocking call stalling every concurrent FastAPI request |
| `caching-strategy.md` | Choosing a cache layer, TTL, or invalidation mechanism, or debugging stale/incorrect cached data |
| `design-vocabulary.md` | Briefing an agent on backend design; selecting a few terms and turning each into an implementation obligation plus acceptance check: [design-vocabulary](design-vocabulary.md) |
| `fastapi-best-practices.md` | Structuring a FastAPI project or handling a Pydantic v2 validation edge case (scale, not just shape) |
| `nestjs-best-practices.md` | Structuring a NestJS module or hardening DTO validation against mass-assignment or overflow edge cases |
| `python-operations.md` | Running Python quality gates (ruff, type checker, pytest coverage) or writing an async pytest-asyncio test |
| `resilience-patterns.md` | Circuit breakers, bulkheads, and at-least-once delivery with idempotent-consumer dedup |

pnpm, uv, Ruff, prek, and Dependabot topics belong to `package-management`; general test suite configuration belongs to `test-engineering`.
