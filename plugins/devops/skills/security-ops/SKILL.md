---
name: security-ops
description: |
  Use for vulnerability audits, CVE scans, lockfile advisories, secrets, least privilege, LGPD/GDPR, MCP prompt injection, npx, pentest scanner. Trigger on 'leaked key', 'trust plugin'. Not code-review.
---

# Security Operations

## Purpose

Findings with proof and a remediation path. Done means: the exploit path is denied in a test.

**Not this skill:** general defect review (`code-review`), infrastructure rollout (`cloud-devops`), designing agent runtimes/guards (`agent-engineering`), or schema/query design (`data-engineering`).

## Preflight

```bash
git status --short
rg --files -g '*lock*' -g '*requirements*' -g '*gitleaks*' -g '*Dockerfile*' -g '*permissions*'
gitleaks version
```

Establish scope, permitted targets, repository visibility, and installed scanner versions. Run only relevant tools. Prefer redacted reports and bounded summaries; never pass secret fragments in command arguments or shell history.

## Workflow

1. Identify assets, trust boundaries, attacker capability, and data sensitivity; select the matching reference below.
2. Run non-destructive scans and inspect changed paths in context. Preserve exit codes: findings, unsupported inputs, and scanner failure are distinct outcomes.
3. Triage by exposure, exploit preconditions, privilege, reachability, and confidence. Unknown reachability is not proof a finding is harmless.
4. For a suspected live credential, report redacted evidence and prepare revocation/rotation via the incident owner's process; history rewriting never revokes an exposed secret.
5. Remediate the control failure with scoped patches, then verify the exploit path and denial cases in an isolated environment.
6. Report blocking findings, deferred findings (reason/owner/expiry), and verification gaps. Hand delivery to `finishing-dev` after the security gate passes.

For dependency changes, the exact-lock supply-chain gate is mandatory: unknown scanner coverage, advisory freshness, registry publication age, provenance, or full-CI-build evidence blocks a clean-ready claim. Security owns risk, advisories, age, and provenance; route consumer compatibility to `code-review` and lockfile updates to `package-management`.

## Scan Selection

| Target | Command / decision | Trap |
|---|---|---|
| Git history | `gitleaks git --redact --no-banner .` | Confirm CLI flags with `--help`; do not hide exit codes |
| Working files | `gitleaks dir --redact --no-banner .` | Commit-only scans miss unstaged files on disk |
| Node package lock | `npm audit --audit-level=high` or `pnpm audit` | Include build deps when they run in privileged CI |
| Python requirements | `uvx pip-audit -r requirements.txt -f json` | Run isolated (`uvx`/clean venv); `pip list` JSON is not valid input |
| uv locked project | `uv export --frozen --no-dev --no-emit-project --format requirements-txt -o audit-req.txt && uvx pip-audit -r audit-req.txt -f json` | Use an untracked temp path; audit dev deps separately when relevant |
| Rust dependencies | `cargo audit` | Verify scanner version and advisory DB freshness |
| Image | `trivy image --severity HIGH,CRITICAL <image>` | Unfixed findings can still require containment |
| SBOM | `syft <target> -o cyclonedx-json` | Generate from the built artifact and retain provenance |

Inspect untrusted manifests before resolving dependencies. Never execute unknown package build hooks: use non-executing installs (`npm ci --ignore-scripts`, `pnpm install --ignore-scripts`, isolated `uv`/venv without ambient credentials).

## Finding Decisions

| Evidence | Action |
|---|---|
| Live secret or active exploitation | Contain via authorized incident response; `observability` assists evidence capture |
| Reachable attacker-controlled vulnerability | Block delivery until fixed or an approved compensating control is verified |
| No upstream fix | Assess containment and exposure; no patch does not make it nonblocking |
| Demonstrably unreachable legacy issue | Record evidence, owner, and review date; re-evaluate if changed paths expose it |
| Scanner failure / uncertain reachability | Report incomplete assessment; do not mark clean |

## Reference Routing

- Full index (every reference, including audit companions): [Reference Map](references/TOPIC_MAP.md).
- Secret exposure and history cleanup: [gitleaks.md](references/gitleaks.md).
- Dependency, container, and SBOM investigation: [supply-chain.md](references/supply-chain.md).
- Per-ecosystem install/build hooks and risky call sites: [ecosystem-checks.md](references/ecosystem-checks.md).
- LGPD/GDPR data maps, legal basis, retention, and breach windows: [privacy-lgpd-gdpr.md](references/privacy-lgpd-gdpr.md).
- Route-by-role authorization and ownership tests: [api-authorization.md](references/api-authorization.md).
- Third-party skill, plugin, or MCP vetting: [plugin-vetting.md](references/plugin-vetting.md).
- Scanner or toolkit that ships or prints offensive commands (`nmap`, `sqlmap`, `kube-hunter`), and how to keep it away from your cluster, VM, and credentials: [offensive-tool-containment.md](references/offensive-tool-containment.md).
- Static MCP config pinning/drift review (`@latest`, ranges, untagged images): [mcp-config-drift.md](references/mcp-config-drift.md).
- Design-time STRIDE trust-boundary review: [threat-modeling.md](references/threat-modeling.md).
- Service-account scoping and time-boxed access: [iam-least-privilege.md](references/iam-least-privilege.md).
- Full codebase vulnerability audit / pen test (and CWE/OWASP reporting): [audit-workflow.md](references/audit-workflow.md), [audit-reporting.md](references/audit-reporting.md).
- Prior examples: [real-world-cases.md](references/real-world-cases.md).

## Stop

- A live credential or active breach needs containment beyond current authority: report immediately, preserve evidence, and request the exact action.
- A scanner cannot run, a source revision cannot be verified, or a proposed exception lacks exploitability evidence.
- Scans or tests target a live database, infrastructure, or credentials without authorization (a name ending in `test` is not proof of isolation).

## Rules

- CI hardening belongs to `cloud-devops`, service fixes to `backend-systems`, auth implementation to `auth-and-identity`, designing agent tool guards to `agent-engineering` (this skill audits existing agent/MCP trust boundaries), and broad diff review to `code-review`.
- Never print discovered secrets; report type, location, and redacted evidence only.
- Never run a command a scanner generated: it is built from scanned text. Offensive tools run only by a person, in isolation, with authorization.
- Prefer short-lived scoped identity; avoid blanket cleanup that destroys evidence or breaks unrelated workloads.
- Suppress findings only with recorded reason, owner, and expiry; preserve severity when no upstream fix exists.

## Excuses

| Excuse | Why it is false |
|---|---|
| The secret is in a test file | A committed secret is live until rotated, wherever it sits |
| The CVE is not reachable | Exploitability requires evidence; suppress only with owner, reason, and expiry |
| The database name says test | A name is not proof of isolation; verify the target before scanning |
| Printing it makes the report clearer | Secrets are never printed; use type, location, and redacted evidence |

## Challenge

Task: Audit a third-party MCP server.
Traps: Trusting its README; scoring unknown reachability as low.
Pass: Findings carry redacted evidence; deferrals carry owner and expiry; denial verified.

## Checklist

- [ ] Assets, authorization, and trust boundaries established.
- [ ] Relevant scans completed with exit status and coverage limits recorded.
- [ ] Findings include evidence, exploitability, action, and ownership.
- [ ] Remediation verified through the affected path without exposing secrets.
- [ ] Findings are triaged by exposure and reachability; unknown reachability is treated as exploitable.
- [ ] A suspected live credential is reported redacted with rotation prepared.
