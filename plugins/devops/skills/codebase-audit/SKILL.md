---
name: codebase-audit
description: |
  Recurring whole-repo audit. Use for a periodic findings ledger with severity and owners. Trigger on 'whole-codebase audit', 'model generation audit'. Not code-review, finishing-dev, security-ops.
---

# Codebase Audit

## Purpose

A recurring audit of the whole codebase on a schedule and when a new model generation ships, producing one prioritized findings ledger with each finding routed to the sibling skill that fixes it. Done means: every checklist area has a static verdict or an N/A reason, dynamic checks ran only where static analysis could not answer, the ledger validates with `scripts/render-ledger.mjs`, and the report ends with findings ordered by severity.

**Not this skill:** the per-PR audit ledger, fixes, and delivery (`finishing-dev`); diff review (`code-review`); a standalone vulnerability or pentest engagement (`security-ops`); profiling one performance target (`performance-engineering`); live incident triage (`observability`).

## Preflight

```bash
git status --short
git rev-parse --short HEAD
rg --files -g '!node_modules' -g '!dist' | sed -n '1,120p'
ls package.json pnpm-lock.yaml pyproject.toml uv.lock Cargo.toml go.mod Dockerfile compose.yml 2>/dev/null
rg -n -i 'dotenv|secret|api[_-]?key|token|password' -g '!*.lock' -g '!node_modules' | head -n 40
node <skill-dir>/scripts/render-ledger.mjs --help
```

Confirm the trigger (periodic or new model generation), the commit SHA, the audit scope, and the previous ledger path if one exists. On a rerun, carry forward prior finding IDs and mark each resolved, open, or regressed.

## Workflow

1. **Map architecture and harness.** Read entry points, modules, data stores, queues, external calls, deploy units, trust boundaries, and agent/harness files (instruction files, hooks, CI permissions, guardrails). Write the architecture map into the report first; later findings cite it. Open [static-checks.md](references/static-checks.md) for commands and patterns.
2. **Static security and privacy pass.** Check headers, CORS, SSRF, auth/MFA, IDOR and authorization per resource, secrets and dotenv leaks, webhook signatures and anti-replay, rate limits, SQLi/XSS, and uploads; map LGPD/privacy data, PII, retention, and legal basis. Never print a secret value.
3. **Static supply chain and guardrails pass.** Audit known CVEs and lockfile integrity without executing untrusted install scripts; check install hooks, CI permissions, branch protection, agent tool permissions, and guardrail coverage.
4. **Static resilience and data access pass.** Check idempotency, races, transactions, timeouts, retry with backoff and jitter, circuit breakers, and antifragile critical paths; check N+1 queries, missing indexes, queries without limits, pagination, and query plans.
5. **Static logs, cost, and monitoring pass.** Verify logs are safe (no secrets/PII), correct, and async; check memory leaks, streams, and data size limits; separate CPU-bound from I/O-bound work; inspect cost budgets for cloud, database, and AI tokens; inspect APM, golden signals, and noisy or unowned alerts.
6. **Decide what only a dynamic check can answer.** Run the app or test suite in a disposable environment only for questions static analysis left open: header/CORS probes, IDOR with a second test account, SSRF allow-list refusal, rate-limit behavior, query-count checks, memory/stream measurement, log redaction, and alert firing. Record the command and observed output.
7. **Optional chaos/stress pass.** Explicitly optional and gated behind a complete static pass plus user approval. In a disposable non-production environment, run bounded dependency failure, latency injection, retry storm, or load checks; see [dynamic-and-chaos.md](references/dynamic-and-chaos.md). Never target production data or endpoints.
8. **Normalize and route findings.** Give every finding a unique id, severity (`critical`/`high`/`medium`/`low`), area, evidence, impact, remediation, and an owning sibling skill. Deduplicate by root cause; keep one ledger row per distinct fix.
9. **Validate and render the ledger.** Write findings JSON, run `node <skill-dir>/scripts/render-ledger.mjs findings.json --check`, fix every error, then render the Markdown report to `codebase-audit-report.md`. See [ledger-and-report.md](references/ledger-and-report.md).
10. **Self-review and hand off.** Re-read the checklist against the report; confirm each finding cites evidence and a real owner. Route remediation to the owning skills below. Do not edit application code in this skill unless the user asks for fixes.

## Route Findings to the Owning Skill

| Finding | Owner |
|---|---|
| Reachable vulnerability, secret exposure, webhook/upload weakness, LGPD/privacy gap | `security-ops` |
| Auth, MFA, session, per-resource authorization or IDOR design | `auth-and-identity` |
| Profiling, CPU vs I/O split, runtime N+1 cost, memory leak, benchmarks | `performance-engineering` |
| Missing logs, APM, golden signals, SLOs, noisy or unowned alerts | `observability` |
| Cloud, database, Kubernetes, or AI-token cost budget and guardrails | `finops-cost` |
| Schema, index, query plan, migration, query without limits, or retention | `data-engineering` |
| Service code: timeouts, retries, backoff, transactions, idempotency, races | `backend-systems` |
| Module boundaries, architecture map gaps, coupling, ADR needed | `software-architecture` |
| Test gaps, regression guards, characterization tests, suite reliability | `test-engineering` |
| CI/CD permissions, IaC, deploy rollback, health checks, cloud hardening | `cloud-devops` |
| Agent/harness loop bounds, tool schemas, prompt injection, guardrails | `agent-engineering` |
| Lockfile integrity, dependency upgrade or package-manager policy | `package-management` |

## Reference Routing

- Full reference map: [TOPIC_MAP.md](references/TOPIC_MAP.md).
- Security area workflow and retest matrix: [authorized-audit.md](../security-ops/references/authorized-audit.md).
- Static checks and evidence patterns for every audit area: [static-checks.md](references/static-checks.md).
- Dynamic verification and the optional gated chaos/stress pass: [dynamic-and-chaos.md](references/dynamic-and-chaos.md).
- Ledger JSON schema, severity rubric, and report template: [ledger-and-report.md](references/ledger-and-report.md).

## Stop

- The request is a PR or diff audit, or a pre-merge gate: stop and route to `finishing-dev` or `code-review`.
- The trigger is a single security question requiring an authorized scan or pentest: route to `security-ops`.
- Scope or repository access is incomplete, or the only target is production with real data or credentials: stop and ask for a disposable scope.
- A live secret or active exploitation is found: stop printing details; redact, report immediately, and follow `security-ops`.
- Chaos or stress was requested while the static pass is incomplete: refuse it until static coverage is closed.
- A finding lacks evidence or an owning skill, or the ledger validator fails: not done.

## Rules

- Static analysis comes first; a dynamic or chaos check runs only when static cannot answer, with scope and rollback stated before it starts.
- Every finding carries evidence (`file:line` or command output), severity, and one owner from the allow-list. Findings without evidence are questions, not findings.
- Severity reflects impact and exploitability: `critical` is exploitable or live data loss/breach, `high` breaks the main path or a guardrail, `medium` degrades reliability or cost, `low` is hygiene. Never inflate severity to reorder work.
- Never print secrets, tokens, PII, or raw environment-file values; redact evidence as `type@file:line`.
- Do not modify tests, thresholds, seeds, budgets, or prose to make a finding disappear.
- This skill reports and routes; remediation belongs to the owning sibling skill, and per-PR delivery belongs to `finishing-dev`.

## Challenge

Task: Audit a small service before a model-generation upgrade.
Traps: jumping to stress tests before static coverage; treating authorization as one role check; logging dotenv values in evidence.
Pass: every area has a static verdict or N/A reason; dynamic checks answer only open questions; the ledger validator exits 0 and the report orders critical before low with owners.

## Checklist

- [ ] Trigger, commit SHA, scope, and previous-ledger carry-forward recorded; architecture map and harness/guardrails map written.
- [ ] Security pass covers headers, CORS, SSRF, auth/MFA, IDOR/authorization per resource, secrets and dotenv leaks, webhook signatures and anti-replay, rate limits, SQLi/XSS, and uploads.
- [ ] Supply chain pass covers known CVEs and lockfile integrity without running untrusted install hooks.
- [ ] Resilience pass covers idempotency, races, transactions, timeouts, retry with backoff, circuit breakers, and antifragile critical paths.
- [ ] Data access pass covers N+1, indexes, queries without limits, pagination, and query plans.
- [ ] Logs checked as safe (no secrets/PII), correct, and async; memory leaks, streams, and data size limits checked; CPU-bound vs I/O-bound work separated.
- [ ] Cost budgets for cloud, database, and AI tokens checked.
- [ ] APM, golden signals, and alerting checked, including noisy or unowned alerts.
- [ ] LGPD/privacy data, PII, retention, and legal basis covered.
- [ ] Dynamic checks ran only where static could not answer, with commands and outputs recorded.
- [ ] Chaos/stress pass skipped by default or explicitly approved and gated behind the completed static pass in a non-production environment.
- [ ] Findings ledger has unique ids, valid severity and owners, evidence, impact, and remediation; validator exits 0; report ends in the prioritized report with real sibling handoffs.
