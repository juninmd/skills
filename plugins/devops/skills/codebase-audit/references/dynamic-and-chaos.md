# Dynamic Checks and Optional Chaos/Stress Pass

Dynamic checks exist only to answer questions static analysis cannot. They are not a substitute for the static pass, and the chaos/stress pass is explicitly optional.

## Gate Before Any Dynamic Check

1. The static pass is complete for the area, and the open question is written down.
2. The environment is disposable or local, with test accounts and seeded data; never production data or real recipients.
3. The command, expected observation, duration bound, and rollback or cleanup are stated first.
4. Secrets and PII are redacted from captured output.

## Dynamic Checks by Open Question

| Open question | Minimal check |
|---|---|
| Headers or CORS actually applied | Send an HTTP request through the project client against the local app for a normal request, an allowed origin, and a hostile origin; inspect response headers |
| IDOR or authorization per resource | Repeat the request with a second test account that owns no such resource; expect denial |
| SSRF allow-list | Point the import/webhook URL at a reserved placeholder host and a metadata address; expect refusal before egress |
| Rate limit | Send bounded concurrent requests to login or expensive endpoint; confirm 429 and reset behavior |
| Webhook anti-replay | Replay a captured test signature and an expired timestamp; expect rejection |
| Query count or N+1 | Run one request with query logging or a query-count assertion; expect the batch count |
| Memory or streams | Send a large test body/file and watch RSS or response streaming; expect bounded memory |
| Log redaction | Trigger an error with a test secret and inspect captured log lines; expect redaction |
| Alert quality | Fire a synthetic failure or threshold breach; confirm routing, dedupe, and runbook |

Record the command, test data, and observed output in the finding evidence. If the check cannot run, keep the finding static or mark it blocked; do not guess runtime behavior.

## Optional Chaos/Stress Pass

Default is **skip**. Run only when the user explicitly asks for it and the static pass is complete; record the approval in the report.

| Rule | Requirement |
|---|---|
| Environment | Disposable non-production only; no shared staging, production, or real customer data |
| Scope | One critical path and one bounded failure mode per run |
| Budget | Explicit duration, request rate, and resource cap; stop on threshold |
| Experiments | Dependency kill or error injection, latency injection, retry storm, bounded load test, failover/recovery |
| Observability | Baseline metrics and logs captured first; observe golden signals during the run |
| Rollback | Cleanup or reset command ready; data restored or environment discarded |
| Stop | Abort on data corruption, uncontrolled spend, impact outside the disposable target, or missing rollback |

A chaos result is evidence for a finding only when the failure mode, timing, and observed recovery are reproducible. Hand resilience fixes to `backend-systems` or `software-architecture`; alert and dashboard gaps to `observability`; load-test profiling to `performance-engineering`.
