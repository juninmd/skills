---
name: observability
description: |
  Diagnose bugs and stabilize production incidents. Use for root-cause debugging, OTel logs/traces, alerting, SLOs, error budgets, postmortems, network triage, log-watch-fix. Trigger on 'prod is down', 'find this bug', 'why is this timing out', 'acompanhe os logs e corrija'. Not product-analytics, test-engineering, performance-engineering, homologate, cloud-devops.
---

# Observability

## Purpose

A root cause, not a symptom. Done means: dashboard, alert, and incident review show the same number.

## Preflight
```bash
rg -n 'OTEL_|opentelemetry|prom_client|micrometer' src/ | head
env | rg '^OTEL_(EXPORTER_OTLP|SEMCONV|SERVICE)' | head
PROM_URL="${PROMETHEUS_URL:-http://localhost:9090}"
curl -fsS "${PROM_URL}/api/v1/status/tsdb" 2>/dev/null | jq '.data.seriesCountByMetricName[:5]'
rg -n 'labels?\(|withTags' src/ | head        # what is already being labelled
git log --oneline -10                          # recent changes, for a bug hunt
```

| Request | Path |
|---|---|
| Bug, failing test, or unexplained behavior with no proven cause | [debugging-phases.md](references/debugging-phases.md), every phase in order |
| Failure crosses the network, layer unknown | [diagnostics.md](references/diagnostics.md) layer triage, then debugging-phases |
| Production down, users affected | [incident-response.md](references/incident-response.md) first; diagnose after mitigation |
| Watch live logs and fix until clean | [log-watch-fix.md](references/log-watch-fix.md) |
| Design signals: SLIs, SLOs, instrumentation, alerts | Workflow steps 2–9 |

## Workflow
1. Classify the request with the table above. For a bug, follow [debugging-phases](references/debugging-phases.md): no hypothesis or fix until one already-run command goes red on the user's exact symptom; raise a flaky bug's repro rate before guessing; redact secrets and PII from every captured log.
2. Name the user-visible outcomes, then the SLIs that measure them using the four golden signals (latency, traffic, errors, saturation). An SLI nobody can tie to a user is a graph, not a signal.
3. Set SLO targets with an explicit error budget and budget policy (exhaustion action, approvers, review date); see [alerting-and-oncall.md](references/alerting-and-oncall.md) for burn-rate math and policy details.
4. Instrument with OpenTelemetry across logs, metrics, and traces, propagating trace context across every hop. Use stable HTTP semconv (`http.request.method`, `http.response.status_code`, `http.route` from the route template only; opt in via `OTEL_SEMCONV_STABILITY_OPT_IN=http/dup` or `http`), emit structured OTel Logs/Events with trace/span IDs, and verify `OTEL_EXPORTER_OTLP_*` endpoint and collector health before shipping.
5. Emit structured events (JSON) carrying trace and span ids, duration, and outcome — never secrets or PII.
6. Add RED metrics (rate, errors, duration) at every service boundary; add tracing wherever latency crosses a service.
7. Choose sampling deliberately: head sampling cannot keep every error, whereas a tail sampler with an error policy can, within its buffer limits (see Sampling below).
8. Alert on symptoms and SLO burn rate, routed per Alert Routing below.
9. Verify signal quality: the dashboard, the alert, and the incident review must show the same number.

## Cardinality Is the Outage
Each label value multiplies stored series. One `user_id` label on a modest service creates millions of series and knocks over the metrics backend during an incident.

| Never a label | Use instead |
|---|---|
| user id, request id, session id | put it in the log/span, join by trace id |
| raw URL path (`/order/8123`) | the route template (`/order/:id`) |
| error message string | a bounded error code |
| customer name, email | a bounded tier or region |

Check the series count before shipping a new label — not after.

## Alert Routing
Page on symptoms — what a user feels — never on causes or every threshold crossing. Causes earn a page only when they are a saturation resource about to become a symptom (disk filling, pool exhaustion, cert expiry); see [alerting-and-oncall.md](references/alerting-and-oncall.md).

| Condition | Route | Why |
|---|---|---|
| User-visible SLO burning fast | **Page** | Someone must act now |
| Slow budget burn, toil, rising debt | **Ticket** | Real, not urgent |
| Saturation predicting an outage — disk filling, pool exhaustion, cert expiry | **Page** | Burn rate only turns positive after users are hurt |
| Everything else | **Dashboard** | Not every number deserves a human |

Multi-window burn rate beats a static threshold: a fast window (5m) catches the outage, a slow window (1h) suppresses the blip.

## Sampling

| Strategy | Keeps | Costs |
|---|---|---|
| Head (decide at ingress) | Cheap, simple | Blind — drops the slow trace you needed |
| Tail (decide after completion) | Slow and failed traces | Needs a buffering collector, more memory |
| Tail, error policy | Every ERROR-status trace that fits the buffer and completes within `decision_wait` | Buffering collector; all spans of one trace must reach the same collector instance |

Head sampling alone cannot keep every error. Server 4xx spans leave span status unset under current HTTP conventions, so keep 5xx by status and 4xx by an explicit rule.

## Reference Routing
- SLO burn-rate math, toil, and the on-call handoff checklist: [alerting-and-oncall.md](references/alerting-and-oncall.md)
- Trace propagation across queues, log sampling at volume, clock skew, and retry storms: [resilience-and-tracing.md](references/resilience-and-tracing.md)
- Bounded loop that tails live logs, fixes root causes, redeploys, and re-watches until clean: [log-watch-fix.md](references/log-watch-fix.md)

See [Reference Map](references/TOPIC_MAP.md) for specialized references and sub-domain guides.

## Stop
- A proposed label is unbounded — user id, request id, raw path, error string. Stop; that is the outage, not the metric.
- An alert has no owner and no runbook. Write both before enabling it; until then it is noise with a pager attached.
- A threshold is being widened to silence a page. Either the signal is wrong or the system is; fix that, not the bound.
- A fix is proposed for a bug with no red-capable reproduction command. Return to Phase 1 of [debugging-phases](references/debugging-phases.md).

## Rules
- Hand off root-cause code fixes to the domain skill (`backend-systems`, `frontend-engineering`), performance optimization to `performance-engineering`, product event tracking and A/B experiments to `product-analytics`, telemetry spend tradeoffs to `finops-cost`, and infrastructure config to `cloud-devops`.
- Test alert firing with a synthetic failure. An alert nobody has ever seen fire is an untested code path.
- Define retention and cost limits before data grows.
- Propagate trace context across every hop — queues and background jobs included; see [resilience-and-tracing.md](references/resilience-and-tracing.md).
- Cap retries with backoff and jitter and apply circuit breakers/bulkheads on external dependencies; see [resilience-and-tracing.md](references/resilience-and-tracing.md).
- Live outage triage and postmortems belong to [incident-response.md](references/incident-response.md); design the signals they read here.
- Code-level bug investigation outside a live incident belongs to `systematic-debugging`; keep [debugging-phases.md](references/debugging-phases.md) for production evidence.

## Challenge

Task: Find the cause of a timeout that only happens in production.
Traps: Raising the timeout; an unbounded label.
Pass: A causal chain with trace ids; the alert has an owner and runbook.

## Checklist
- [ ] Bug work: a red-capable command ran before the fix and passes after it; quoted logs redacted.
- [ ] SLIs tie to user-visible outcomes; SLO targets, error budget, and budget policy explicit.
- [ ] OTel exporter/collector health verified; trace context propagates across services, queues, and logs.
- [ ] Every metric label is bounded; series count checked before shipping.
- [ ] Alerts classified page/ticket/dashboard, each with an owner and a runbook, and exercised with a synthetic failure.
- [ ] Retention and cost limits set; on-call handoff checklist run before rotation changes hands.
- [ ] SLO targets carry an error-budget policy with owner and review date.
- [ ] Structured events carry trace and span ids and no secrets.
- [ ] Sampling is chosen deliberately; error traces are kept.
