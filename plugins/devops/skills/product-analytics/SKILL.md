---
name: product-analytics
description: >-
  Instrument product events, funnels, telemetry schemas, and A/B experiments.
  Use for tracking plans, server-side outcome events, identity merging, power
  calculations, sample ratio mismatch, and guardrails. Trigger on 'track product
  events', 'funnel instrumentation', 'set up an A/B test'. Not system logs or
  traces (observability).
license: MIT
---

# Product Analytics and Experimentation

## Purpose

Trustworthy events and valid experiments. Done means: the tracking plan is in the repo and SRM was checked.

Define a tracking plan before emitting events, validate schemas at the boundary, and run A/B experiments with pre-registered metrics, power sizing, and sample ratio mismatch checks.

**Not this skill:** production logs, traces, metrics, alerting, SLOs, and incident debugging (`observability`); data warehouse SQL, migrations, and ETL pipelines (`data-engineering`); LGPD/GDPR legal compliance audits (`security-ops`); feature-flag progressive rollouts and canary deploys (`cloud-devops`).

## Preflight

```bash
rg -n "track\(|capture\(|logEvent|analytics\." src/ | head -n 30
rg -n "experiment|featureFlag|variant" src/ | head -n 30
```

Confirm a tracking plan or experiment brief exists before adding new events or variants. An event without a named business question is noise.

## Workflow

1. **Author the tracking plan:** record every event in-repo beside the emitter with event name (`object_action`, past tense, `snake_case`), trigger, typed properties, owner, and the question it answers. Open [product-analytics-and-experiments.md](references/product-analytics-and-experiments.md).
2. **Choose emission boundary and schema:** emit business outcomes (payments, sign-ups, cancellations) server-side; reserve client events for UI interactions. Validate schemas in CI or at the collector and reject unknown properties.
3. **Wire identity and privacy:** keep an anonymous ID before login and merge into the user ID exactly once at login. Strip PII from event names and properties; verify consent/legal basis (`security-ops`).
4. **Design the experiment before launch:** fix hypothesis, single primary metric, guardrail metrics, randomization unit, minimum detectable effect, sample size, and whole-week duration in an experiment brief.
5. **Assign deterministically and log exposure:** hash `experiment_key + user_id` behind a feature flag and log exposure only when the user actually sees the variant.
6. **Read results and clean up:** check sample ratio mismatch (SRM) first, avoid peeking on fixed-horizon tests, report effect size with confidence intervals, and remove losing flags/branches after the decision (`cloud-devops`).

## Decision Matrix

| Task | Key Invariants | Reference |
|---|---|---|
| **Tracking Plan & Funnels** | `object_action` naming, never rename live events, server-side business outcomes | [product-analytics-and-experiments.md](references/product-analytics-and-experiments.md) |
| **Event Schema & Identity** | `event_id` dedupe, client + server timestamps, `schema_version`, integer minor units for money, merge once at login | [product-analytics-and-experiments.md](references/product-analytics-and-experiments.md) |
| **A/B Experiment Design** | One primary metric, guardrails, power-sized sample, whole-week duration, deterministic hash assignment | [product-analytics-and-experiments.md](references/product-analytics-and-experiments.md) |
| **Result Readout** | SRM check first, no fixed-horizon peeking, effect size + CI, post-hoc slicing is hypothesis only | [product-analytics-and-experiments.md](references/product-analytics-and-experiments.md) |

## Stop

- No primary metric, guardrail metrics, or power-based sample size are agreed before starting an A/B test.
- Sample ratio mismatch (SRM) appears in experiment traffic — discard the readout and fix assignment or logging first.
- A guardrail metric degrades past its threshold — halt the experiment regardless of primary metric lift.
- The tracking plan emits PII (emails, names, CPF, raw query strings) or lacks a documented legal basis — stop and route to `security-ops`.

## Rules

- Emit business outcomes from the server so ad blockers and client retries cannot distort conversion funnels.
- Never rename a live event; introduce a new event name and retire the old one to preserve historical series.
- Store money as integer minor units plus currency code, never floating-point numbers.
- Log exposure when the variant renders or executes, not when the flag evaluates silently in the background.
- Treat a neutral A/B result as a valid outcome — ship the simpler variant or keep control, then delete the dead branch.
- Hand off system health telemetry/SLOs to `observability`, privacy/LGPD legal basis to `security-ops`, and flag rollout cleanup to `cloud-devops`.

## Challenge

Task: Detect a sample ratio mismatch in an experiment.
Traps: Reading the lift anyway; peeking at a fixed-horizon test.
Pass: SRM tested before any readout; guardrails have thresholds.

## Checklist

- [ ] Tracking plan lives in-repo with trigger, typed properties, owner, and question answered per event.
- [ ] Business outcomes emitted server-side; schemas validated with unknown properties rejected.
- [ ] `event_id`, client/server timestamps, `schema_version`, and active experiment assignments included; zero PII.
- [ ] Identity merges anonymous-to-user once at login, not on every page view.
- [ ] Experiment brief fixes hypothesis, one primary metric, guardrails, sample size, and whole-week run length.
- [ ] SRM verified clean before reading effect size and confidence interval; losing flag/branch removed after decision.
