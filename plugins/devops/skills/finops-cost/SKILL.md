---
name: finops-cost
description: >-
  Cut cloud, Kubernetes, and LLM token spend from attributed unit economics. Use
  for cost attribution, idle-resource sweeps, rightsizing analysis, K8s CPU
  throttling, prompt caching, and hard spend guardrails. Trigger on 'cloud bill
  too high', 'cut LLM token spend', 'rightsizing analysis', 'finops audit'. Not
  cluster apply (cloud-devops) or web vitals (web-vitals).
license: MIT
---

# FinOps and Cost Engineering

## Purpose

Attributed savings per unit. Done means: unit cost before and after, plus a hard guardrail.

Attribute spend to a business unit, sweep idle waste first, optimize the fastest-growing cost drivers, and enforce hard spend guardrails.

**Not this skill:** applying Kubernetes manifests, Terraform, or cluster changes (`cloud-devops`); backend CPU, memory, or query profiling (`performance-engineering`); telemetry pipeline setup (`observability`); Core Web Vitals (`web-vitals`).

## Preflight

```bash
aws ce get-cost-and-usage --granularity MONTHLY --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE --time-period Start=YYYY-MM-01,End=YYYY-MM-DD
kubectl top pods -A --sort-by=memory | head
```

Name the **unit** — cost per request, tenant, job, or resolved task — before inspecting totals. Absolute monthly spend hides regressions behind traffic changes.

## Workflow

1. **Choose the unit:** cost per request, tenant, job, or successful task.
2. **Attribute spend:** verify resource tags, per-call token/byte accounting, and container request-vs-actual ratios. Open [cost-engineering.md](references/cost-engineering.md).
3. **Sweep idle waste first:** find unattached disks, idle IPs, orphaned PVCs, old snapshots, overnight non-prod environments, and infinite log retention before rewriting code.
4. **Rank by cost x growth:** prioritize the fastest-growing line items, including egress, cross-zone hops, storage tiers, oversized reservations, and LLM output/reasoning tokens.
5. **Analyze rightsizing and hand off apply:** compute request/limit recommendations from historical usage (`krr`, VPA recommender) and check K8s CPU throttling; hand off cluster or IaC edits to `cloud-devops`.
6. **Verify delta and add hard guardrails:** record before/after unit cost at a stated traffic level, then enforce a hard quota, rate limit, or token ceiling.

## Cost Levers

| Domain | Primary Checks | Handoff Boundary |
|---|---|---|
| **Idle Sweep** | Unattached volumes, idle IPs, stale snapshots, forever log retention | Execution via `cloud-devops` |
| **Cloud & K8s Rightsizing** | Request-vs-actual ratio, `krr`/VPA history, CFS CPU throttling vs memory limits | Analysis here; manifest apply in `cloud-devops` |
| **Data & Network** | Cross-zone egress, chatty hops, hot storage for cold data, managed tier sizing | Query/index tuning in `data-engineering` |
| **LLM Token Spend** | Shorten output, cap reasoning tokens, batch offline jobs, route by difficulty, prompt cache | Agent loop/harness design in `agent-engineering` |

Full attribution tables, K8s CPU throttling guidance, LLM cost levers, and guardrail patterns: [cost-engineering.md](references/cost-engineering.md).

## Stop

- Spend cannot be attributed to the chosen unit — instrument tags or per-call accounting first.
- An optimization trades correctness or p99 latency for cost without explicit user sign-off.
- Only a retroactive billing alert guards the workload — add a hard quota, rate limit, or per-request token ceiling.
- Applying rightsizing changes directly to production Kubernetes/Terraform without handing off to `cloud-devops` and confirming with the user.

## Rules

- Never optimize cost before correctness and latency; state every tradeoff explicitly.
- Compare LLM models and prompts by **cost per successful task**, not raw price per token.
- Cache prompts only above the provider minimum size **and** when calls repeat inside the cache TTL; expired writes cost more than no cache.
- Measure every saving as a before/after unit delta at a stated traffic level.
- Keep memory limits on containers to stop leaks from taking down nodes; avoid tight CPU limits that cause CFS throttling spikes.
- Hand off cluster/IaC apply to `cloud-devops`, profiling to `performance-engineering`, and telemetry instrumentation to `observability`.

## Challenge

Task: Cut LLM spend without losing quality.
Traps: A cheaper model with no eval; a retroactive alert as the guard.
Pass: Cost per successful task measured; a hard cap configured.

## Checklist

- [ ] Unit of cost chosen and spend attributed via tags and per-call accounting.
- [ ] Idle and orphaned resources swept before any code rewrite.
- [ ] Line items ranked by cost x growth rate, including egress and storage tier.
- [ ] Rightsizing recommendations backed by historical metrics; cluster apply handed off to `cloud-devops`.
- [ ] Before/after unit delta recorded alongside traffic level.
- [ ] Hard quota, rate limit, or per-request token ceiling enforced (not only a billing alert).
