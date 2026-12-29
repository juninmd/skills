# Ledger and Report

The audit ends in a prioritized report backed by a validated JSON findings ledger.

## Findings JSON

Top-level array; every record is one distinct fix.

```json
[
  {
    "id": "AUD-001",
    "title": "Unauthenticated export endpoint returns tenant rows",
    "severity": "critical",
    "owner": "security-ops",
    "area": "security",
    "evidence": ["src/routes/export.ts:42", "second-account request returned 200 with 12 rows"],
    "impact": "Any visitor can download another tenant's records.",
    "remediation": "Require authentication and filter by the caller's tenant before export.",
    "status": "open"
  }
]
```

Required: nonempty `id`, `title`, `severity`, `owner`, `area`, `impact`, `remediation`, and nonempty `evidence` array of nonempty strings. Optional `status`: `open`, `fixed`, or `accepted` (default `open`). Duplicate ids fail validation.

## Severity Rubric

| Severity | Meaning |
|---|---|
| `critical` | Exploitable now, active secret exposure, breach risk, or live data loss / corruption |
| `high` | Main path broken, guardrail missing, unauthorized path plausible, or severe resilience/cost risk |
| `medium` | Degrades reliability, observability, performance, or cost under realistic load |
| `low` | Hygiene, clarity, or small hardening with limited impact |

Severity reflects impact and exploitability, not effort or how easy the fix is. Include queries without limits, missing indexes, and N+1 findings under data access when they affect cost, latency, or reliability.

## Owners

Every finding names one owner from the allow-list in `scripts/render-ledger.mjs`:

`security-ops`, `auth-and-identity`, `performance-engineering`, `observability`, `finops-cost`, `data-engineering`, `backend-systems`, `software-architecture`, `test-engineering`, `cloud-devops`, `agent-engineering`, `package-management`.

Split a finding only when it needs fixes in two distinct owned areas; keep the primary severity and route the second as a linked follow-up.

## Validate and Render

From the skill folder, run against the JSON file:

```bash
node scripts/render-ledger.mjs findings.json --check
node scripts/render-ledger.mjs findings.json > codebase-audit-report.md
node scripts/render-ledger.mjs findings.json --json
```

`--check` exits 0 with `findings ok: N records`, exits 1 on schema errors with `ERROR:` lines, and exits 2 on usage or unreadable input. The Markdown output orders records by severity (`critical` before `low`), then id, and ends with per-finding evidence, impact, and remediation.

## Report Shape

1. Trigger, commit SHA, scope, previous-ledger carry-forward, and N/A or blocked areas with reasons.
2. Architecture map and harness/guardrails map.
3. Prioritized ledger table (id, severity, area, owner, status, finding).
4. Finding details with evidence, impact, remediation, and owner.
5. Handoff list grouped by owning sibling skill; optional chaos/stress pass status (`skipped` by default or approved scope and results).
