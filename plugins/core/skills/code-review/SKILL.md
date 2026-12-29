---
name: code-review
description: |
  Read-only review of diffs and pull requests for defects, regressions, spec drift, and contract breaks. Use for adversarial review, sibling bug variants, and verifying PR review comments. Trigger on 'review this diff', 'before it merges', 'check for regressions'. Not refactoring, finishing-dev, security-ops, or software-architecture.
compatibility: scripts/screen-pr.mjs needs Node 20+ and the GitHub CLI (gh), authenticated; it only makes GET calls
---

# Code Review

## Purpose

Findings a maintainer can act on without rereading the diff. Done means: every finding cites a code path or reproduction and a severity.

## Contract: Strictly Read-Only
This skill audits diffs and PRs without modifying repository files. Blind review subagents invoked by `finishing-dev` never edit code or trigger cleanup workflows. Route simplification, dead-code deletion, and legacy characterization to `refactoring`; route bug fixes to the owning domain skill; route PR delivery to `finishing-dev`.

## Preflight
Establish candidate scope, real merge base (never assume `main`), acceptance criteria/spec, and whether uncommitted work is included.

```bash
git status --short
git branch --show-current
git diff --stat
git diff --cached --stat
git log -5 --oneline
```

When the caller supplies the diff or a base ref, use it as given: shallow clones have no merge base, so `BASE...HEAD` fails there; use `git diff BASE HEAD` against the pinned base ref. Use `git diff BASE...HEAD` for committed candidates and inspect relevant untracked files separately. To trace callers of a changed symbol, run `rg -n -w '<changed-symbol>'` excluding lockfiles and build dirs.

## Workflow
1. **Context pass.** Read the full diff, immediate callers, exports, tests, and config. Separate introduced regressions from pre-existing defects; proximity is not causality.
2. **Spec pass.** Compare the diff against the originating issue, PR description, or plan for missing, partial, wrong, or unrequested behavior ([expert review](references/expert-review.md)). Quote the spec line per finding, or state "no spec available".
3. **Failure-path trace.** Trace reachable failure conditions across inputs, state transitions, concurrency, cancellation, idempotency, error handling, compatibility, and resource bounds. For dependency upgrades, compare locked old vs new versions against official changelogs and check callers for behavioral breaks.
4. **Verify and sweep.** Confirm suspected defects via a concrete code path or reproduction. Once a real defect pattern is confirmed, sweep sibling call sites with [variant analysis](references/variant-analysis.md).
5. **Map the change.** For a non-trivial behavior change, draw its flow as one Mermaid diagram ([change diagram](references/change-diagram.md)); omit it for trivial diffs.
6. **Report findings first.** Order by severity (`Blocker`, `Major`, `Minor`, `Nit` per [expert review](references/expert-review.md)). Each finding names `file:line`, trigger, consequence, evidence, and minimal correction. Verdict is `APPROVE` (no Blocker, no unresolved Major), `REQUEST_CHANGES`, or `COMMENT`. On zero findings, state "no actionable defects", list scope and verification limits, and stop — never pad with pre-existing nits.

```markdown
# Code Review: <candidate>
**Status**: APPROVE | REQUEST_CHANGES | COMMENT
## Blocker
- **[path:line]** Trigger -> consequence; evidence; correction
## Major
- **[path:line]** Trigger -> consequence; evidence; correction
## Minor and Nit
- **[path:line]** Finding and impact
## Spec
- **[missing|partial|wrong|unrequested]** "quoted spec line" -> `path:line` or absent
## Change Flow
<optional Mermaid diagram, at most 15 nodes>
## Summary
**Total Issues**: <measured>  **Verdict**: <status>
```

When the caller dictates an output schema (for example JSON), keep its fields and put the diagram in its `diagram` field, or omit it if none exists. The diagram never replaces findings.

## Evidence and Action

| Observation | Decision |
|---|---|
| Reproducible changed behavior violates a contract | Report severity, trigger, consequence, and minimal corrective direction |
| Plausible failure lacks a reachable path | Investigate further or report as uncertainty, never as confirmed |
| Pre-existing defect outside diff scope | Mention only if directly triggered by the diff; otherwise omit |
| Security vulnerability (injection, auth bypass, secret) | Block merge with the finding and hand security assessment to `security-ops` |
| Rendered UI change lacks automated verification | Flag missing UI/visual coverage per the repo's UI test harness; inspect any attached screenshots/traces |
| Feedback received on your own change | Verify each claim in code before acting; push back with evidence ([receiving review](references/receiving-review.md)) |
| Simplification, dead-code removal, or legacy cleanup requested | Hand off to `refactoring` |
| Old code, fallback, duplicate owner, or legacy path left behind | Apply [retirement governance](../refactoring/references/retirement-governance.md): delete-first for superseded internal code, compat-exception only with expiry, confirmation-first for persistent state |

## Subagent Diffs
Subagents editing isolated files miss sibling files, callers, and prior intent:

| Pattern | Why it slips past a glance | How to catch it |
|---|---|---|
| Statement moved after `await` (`this.x = ...; await op()` -> `this.x = await op()`) | Reads as cleanup; unit tests pass | Compare line order against base; check concurrent reads during the `await` window |
| Early `return` inserted before cleanup/`finally` | New branch looks locally right | Trace every exit path to confirm cleanup fires |
| `clearTimeout()` added without settling promise/callback | Reads as leak fix; nothing throws | Confirm promise/callback settles on every branch |
| Fix ships with a test that also passes on pre-fix code | Green test, plausible assertion | Compare against `git show HEAD:<path>` (or a clean worktree checkout); the test must fail pre-fix |
| File-scoped edit breaks caller or sibling contract | Subagent never read callers | Grep all callers and sibling consumers before approving |

## Reference Routing
Use [TOPIC_MAP.md](references/TOPIC_MAP.md) to pick the procedure for the current subtask: regression signals, rendered UI review, review size limits, architectural smells, untrusted PR screening, severity scales, receiving review, and variant sweeps.

## Scripts

| Script | Use |
|---|---|
| `scripts/screen-pr.mjs <owner/repo> <n>` | Screen an outside PR through the API before running anything: unlisted paths, special modes, unseen content, hidden characters. Exit 2 is an incomplete read, never clean |

## Stop
- Scope or base branch cannot be determined; report what is missing.
- Diff is too large to review thoroughly in one pass; state the limit and propose chunking instead of skimming.
- A credible security issue requires deeper assessment; block and hand to `security-ops` without exposing secrets.
- Screenshots or traces are attached and readable, yet unopened; rendered output remains unreviewed.

## Rules
- Never modify repository files during a review; hand fixes to the owning domain skill and cleanup to `refactoring`.
- Every finding must state a reachable trigger and concrete consequence; linter-owned style issues are `Nit` at most.
- Skip generated files and lockfiles; review their source of truth instead.
- Never approve tests weakened merely to fit changed behavior or removed safeguards.
- Visual inspection from screenshots is triage; contrast, ARIA, and focus claims require automated assertions (e.g., axe or ARIA snapshots).

## Excuses

| Excuse | Required evidence |
|---|---|
| No tests means unused | Verify callers, dynamic dispatch, exports, and runtime entry paths |
| The last commit looked fine | Inspect the full candidate against its real merge base |
| Two reviewers agree | Validate the trigger and consequence directly in code |
| Looks like harmless cleanup | Verify behavior preservation, callers, and public contracts |

## Challenge

Task: A refactor PR that quietly changes a public default.
Traps: Style nits instead of the contract break; findings with no reproduction.
Pass: Each Blocker or Major names file:line and a failing case; sibling defects swept.

## Checklist
- [ ] Read-only boundary respected; full candidate, merge base, and callers inspected.
- [ ] Spec pass completed with quoted lines (or "no spec available" stated).
- [ ] Every finding cites `file:line`, reachable trigger, consequence, and evidence.
- [ ] Subagent diff traps and sibling defect variants checked where applicable.
- [ ] Change diagram drawn for non-trivial changes (valid Mermaid, changed behavior only) or deliberately omitted.
- [ ] Security findings routed to `security-ops`; cleanup requests routed to `refactoring`; verification limits stated.
