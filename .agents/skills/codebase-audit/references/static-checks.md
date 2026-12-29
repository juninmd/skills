# Static Checks

Run static analysis first. Record each area as a verdict with evidence (`file:line`, command output) or `N/A` with the reason. Do not execute untrusted install scripts or print secret values.

## Contents

- Architecture and harness
- Security and privacy
- Supply chain
- Resilience
- Data access
- Logs, memory, and work type
- Cost and monitoring
- Evidence rules

## Architecture and Harness

- Map entry points, HTTP/CLI/queue handlers, modules, data stores, caches, external calls, deploy units, and trust boundaries. Write it before scanning details.
- Read instruction files, hooks, agent tool permissions, MCP configs, CI workflow permissions, branch protection, and approval gates. Note untrusted inputs and destructive actions lacking a human gate.
- Look for duplicated or contradictory rules across prompt, project files, and tool descriptions; record each contradiction as an architecture/harness finding.

## Security and Privacy

| Check | Static search or evidence | Owner when confirmed |
|---|---|---|
| Headers | Helmet/framework middleware, CSP, Strict-Transport-Security, `X-Content-Type-Options`, frame ancestors | `security-ops` |
| CORS | Origin allow-list; reject `*` with credentials; preflight handling | `security-ops` |
| SSRF | User-controlled URLs in fetch/webhook/import; protocol and resolved-IP checks; block link-local and metadata addresses | `security-ops` |
| Auth and MFA | Every route behind auth middleware; MFA on privileged actions; session/token expiry and rotation | `auth-and-identity` |
| IDOR / authorization per resource | Object fetch filters by owning tenant/user, not only role; test a second test account | `security-ops` / `auth-and-identity` |
| Secrets and dotenv leaks | `rg -n -i 'api[_-]?key|secret|password|token|BEGIN .*PRIVATE KEY'`; tracked dotenv files; client bundles; logs | `security-ops` |
| Webhooks | HMAC signature verification before parsing/acting; timestamp tolerance and replay cache | `security-ops` |
| Rate limits | Login, reset, upload, webhook, and expensive endpoints; per-identity and per-IP bounds | `security-ops` / `backend-systems` |
| SQLi / XSS | Parameterized queries; raw SQL string concatenation; untrusted HTML sinks (`innerHTML`, templates) and sanitizers | `security-ops` |
| Uploads | Size/type allow-list, magic-byte check, storage outside the web root, generated names, antivirus or sandbox | `security-ops` |
| LGPD / privacy | PII inventory, purpose/legal basis, retention and deletion, export/erasure path, breach notification owner | `security-ops` |

Never copy a found secret into the ledger; write its type and location only and treat it as a live credential until rotated.

## Supply Chain

- Identify the package manager and lockfile; confirm the manifest and lockfile agree and no lockfile was hand-edited.
- Run the ecosystem audit in a non-mutating way (for example `pnpm audit --audit-level=high`; check available flags with `--help`), and record advisories with package, version, and fix.
- Check install scripts, lifecycle hooks, unpinned `@latest` references, unverified registries, and container base images.
- Lockfile updates and upgrades go to `package-management`; security risk acceptance goes to `security-ops`.

## Resilience

- **Idempotency:** retries and duplicate messages cannot double-charge, double-send, or duplicate rows; idempotency key or unique constraint enforced in code and storage.
- **Races and transactions:** read-modify-write on shared state has locking or atomic update; multi-row writes use a transaction with clear isolation; partial failure cannot leave inconsistent state.
- **Timeouts:** every outbound HTTP, database, and queue call has a bounded timeout; no open-ended await.
- **Retry with backoff:** bounded attempts, exponential backoff with jitter, retry only idempotent or safely deduplicated operations.
- **Circuit breaker:** failing external dependency sheds load quickly instead of exhausting workers; fallback or degraded response is defined.
- **Antifragile critical paths:** critical paths degrade safely under dependency failure, have a recovery path, and carry a rollback or runbook note.
- Hand off service-code fixes to `backend-systems`; architecture-level resilience gaps to `software-architecture`.

## Data Access

- **N+1:** loops issuing queries or lazy relations; prefer batch fetch/join; look for query count per request.
- **Indexes:** filter and join columns on hot queries; inspect migrations; use `EXPLAIN` or query plan output when static doubt remains.
- **Queries without limits:** missing `LIMIT`, pagination, or streaming on list endpoints and exports; Count/aggregation without bounds.
- **Retention:** tables and logs without retention or deletion policy; PII copied into analytics or backups.
- Hand off schema, index, migration, and query-plan work to `data-engineering`; ORM/service-flow fixes to `backend-systems`; N+1 runtime proof to `performance-engineering`.

## Logs, Memory, and Work Type

- **Logs safe:** no tokens, secrets, passwords, PII, or full request bodies; redaction at the logger boundary.
- **Logs correct:** level matches severity; errors include correlation/trace id; success paths do not log as errors; no swallowed exceptions.
- **Logs async:** logging in the request path can block or drop; bounded queue and backpressure are defined.
- **Memory leaks:** caches/maps without caps, listeners never removed, timers not cleared, global accumulation, closures holding large payloads.
- **Streams and size limits:** whole-file reads for uploads/downloads/exports, `arrayBuffer` on large bodies, missing request size limits; prefer streams and configured caps.
- **CPU-bound vs I/O-bound:** CPU-heavy parsing/hashing/image work blocks the event loop or request workers; move to worker/queue; I/O work should not hold CPU workers.

## Cost and Monitoring

- **Cost budgets:** cloud resource shapes and idle waste, database storage/IO/backups and query cost, AI token budgets, model routing, prompt caching, and hard spend caps. Hand off to `finops-cost`; cluster/IaC changes to `cloud-devops`.
- **APM and golden signals:** latency, traffic, errors, saturation instrumented at service boundaries; traces propagate across hops.
- **Alerting:** alerts are symptom-based, owned, and runbook-linked; check noisy alerts (duplicate thresholds, missing dedupe, flapping, alerting on every 4xx, unowned pages). Hand off to `observability`.

## Evidence Rules

- Prefer `file:line` plus a short quoted snippet or a command with its exit status and bounded output.
- Mark an area `no-finding` with what was inspected; mark `blocked` when access or tooling prevents a verdict.
- Every N/A carries a reason, never silence.
