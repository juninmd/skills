# Backend Design Vocabulary for Agent Briefs

Source: [@swyx’s “magic words for better backend”](https://x.com/swyx/status/2128495811449491895), quoting the idea that you can only ask for what you can name.

Use a term to make an implementation obligation and its acceptance check explicit. **Pick only the few terms that fit the task; never paste the whole list into a prompt.** Every selected term must change the design or a test. Vendor-specific examples in the source are not covered here.

## Term to Contract

| Term | What it asks the agent to build | One-line acceptance check |
|---|---|---|
| Audit log | An append-only record of actor, action, target, time, request ID, and outcome, with restricted reader access | An integration test finds the write event and rejects attempts to update or delete it |
| Feature flag | A typed, scoped switch with a safe default and an emergency off path | Tests exercise both values and the configuration-unavailable default without redeploying |
| Observability | Structured logs, metrics, and traces joined by correlation IDs, with cardinality and redaction limits | One test request yields a usable trace and request metrics without raw secrets or PII |
| Event-sourced | State derived by folding an append-only event log, with event schemas and idempotent replay | Replaying the same events twice yields the same state and no duplicate external effect |
| Authn vs authz | Identity verification first, then action/resource/tenant permission checks at the object boundary | Missing identity returns 401; authenticated cross-tenant access is denied under the documented 403/404 policy and writes nothing |
| Chaos engineering | A bounded fault-injection experiment with a steady-state hypothesis, blast-radius limit, and abort condition | In an isolated environment, injected dependency failure produces the specified fallback and recovery |
| Anomaly detection | A measured baseline, window, threshold, alert, and response owner | A synthetic canary breach alerts while a normal control window stays quiet |
| PII/secret redaction | Field classification plus deterministic redaction at log, trace, error, and export boundaries | Captured output contains redaction markers and none of the synthetic PII or secret canaries |
| Schema versioning | Explicit schema versions, compatibility rules, migrations, and consumer rollout handling | Contract tests prove the declared old/new producer-consumer combinations; unsupported ones fail explicitly |
| Batching DB queries | Bounded grouped loads that replace per-row queries while preserving keys, order, and missing-row behavior | A query-count assertion excludes per-row queries and stays within `ceil(key_count / chunk_size)`; chunk size remains capped |
| Explicit state machine | Named states, events, guards, transitions, and side effects represented as code or data | A transition-matrix test rejects every invalid edge without performing its side effect |
| Composable primitives | Small typed operations with explicit inputs/outputs and no hidden global state | A test composes two primitives directly, without booting unrelated framework state |
| Workflow orchestration | Durable step state, bounded retries, timeouts, idempotency, and resume/compensation semantics | A crash-and-resume test finishes the workflow without repeating a completed side effect |
| Control plane vs data plane | Separate administrative desired-state operations from request/data execution, including their auth and failure contracts | Tests enforce tenant checks on both planes and the documented behavior during control-plane unavailability |
| I/O bound vs compute bound | A measurement-first choice between reducing waits/round-trips and reducing CPU work or moving it off the request thread | A profile names the bottleneck and a before/after benchmark shows improvement without unbounded parallelism |
| Local-first | Local reads/writes, durable offline state, synchronization, and explicit conflict semantics | An offline write survives restart and later sync converges without silent data loss |

## Briefing Template

```text
Build: <one user-visible vertical slice in the existing stack>
Use these constraints: <two to five applicable terms>
Boundaries: <tenant, data, compatibility, and operational constraints>
Done means: <the selected rows’ checks made specific to this slice>
Do not add: <unrequested components, vendors, or abstractions>
```

Example: `Use these constraints: authn vs authz; audit log; explicit state machine.` Then replace each generic acceptance check with the route, states, roles, and observable events of the actual task.

## Open the Detailed Reference Instead

- Endpoint compatibility, status codes, idempotency, pagination, and N+1 query cost: [api-design.md](api-design.md).
- Retry safety, delivery deduplication, circuit breakers, and bulkheads: [resilience-patterns.md](resilience-patterns.md).
- Cache layers, key scope, invalidation, and staleness: [caching-strategy.md](caching-strategy.md); do not add caching merely because it sounds like standard backend vocabulary.

A vocabulary entry is a briefing shortcut, not permission to invent a subsystem. If a row cannot produce a task-specific acceptance check, leave it out.
