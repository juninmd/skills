# Independent review protocol

Independent review runs in two ordered stages on the same immutable candidate: Stage 1 verifies spec compliance, then Stage 2 reviews code quality and security. Create a separate subagent task for each required lens using the host's delegation tool. Do not emulate independence with consecutive self-reviews. If the client cannot spawn subagents, finish local checks and the PR body, then report the blocked review requirement before publication.

This covers the blind adversarial lenses only. Evidence capture and PR description drafting are a second, non-adversarial pair of subagents defined in [pr-evidence.md](pr-evidence.md); run all required tasks around the same stable candidate.

Provide each reviewer:
- Exact base and head; for uncommitted candidates, a stable diff/snapshot including relevant untracked files. Reviewers receive paths or artifact references, never secrets.
- Acceptance criteria, changed paths, related callers/contracts, the `audit-plan.mjs --json` output, and current check evidence.
- Read-only scope, time/output bounds, and explicit permission to inspect relevant surrounding code.
- Finding format: severity, file/line, reachable trigger, consequence, evidence, and suggested minimal correction.

## Stage 1: Spec Compliance Review

Run Stage 1 before any Stage 2 review. The purpose is to verify the implementation delivers exactly what was specified: no missing requirements and no unrequested scope creep.

The spec reviewer must read the actual diff and code, not the implementer's summary, PR body, or "done" report. Read every changed file, relevant untracked file, and the tests or docs claiming a requirement is met. If the request has no written acceptance criteria, reconstruct the baseline from the original request and state that no formal spec was available.

| Check | Required evidence |
|---|---|
| Every requirement implemented | Each spec line or acceptance criterion mapped to a concrete `file:line` or behavior with its supporting test or observable |
| No partial or wrong behavior | Trace the real entry path for each criterion; note missing branches, wrong defaults, incomplete migrations, or docs promising more than code does |
| No unrequested scope creep | Changed paths and behavior stay inside the requested boundary; flag unrelated refactors, extra features, new flags, or contract changes |
| Tests match the spec | New or changed tests assert the requested behavior and were not weakened to fit a shortcut |

Report findings classified as `missing`, `partial`, `wrong`, or `unrequested`, quoting the spec line and citing `file:line`. Verdict is `SPEC_COMPLIANT` only when every criterion is met and no unrequested scope remains; otherwise `SPEC_GAP`. Fix spec gaps, re-run affected gates, and repeat Stage 1 on the updated candidate before starting Stage 2.

## Stage 2: Code Quality & Security Review

Start Stage 2 only after Stage 1 is `SPEC_COMPLIANT` on the frozen candidate. Stage 2 checks correctness, maintainability, contracts, tests, and security; it does not replace the spec pass.

| Reviewer | Load | Lens |
|---|---|---|
| Correctness and code quality | `code-review` | Behavioral regressions, lifecycle, concurrency, contracts, tests, data loss, maintainability |
| Security | `security-ops` | Trust boundaries, secrets, authorization, injection, dependency and deployment exposure |

Risk-gate the lens set as `finishing-dev` directs: high-risk candidates take both lenses, standard candidates take the correctness lens, and trivial docs-only diffs may reduce scope with the reduction recorded. Do not show reviewers each other's findings before their initial review completes. Different models can add diversity when available; do not claim a model was used without evidence. If concurrency is unavailable, separate blind tasks may run sequentially.

Adjudicate each finding with a real code path or reproduction. A failed refutation is not proof; uncertainty stays labeled. Fix confirmed substantive defects within scope and record justified dismissals. After any change, invalidate affected review evidence, rerun affected gates, and request independent review of the final candidate. Review unaffected paths may retain evidence if their snapshot and dependencies did not change.

If review is still finding things after three rounds, step back and reconsider the approach instead of continuing review/fix rounds.

Before publication verify the candidate still matches what was reviewed, including generated files and commit-hook changes. Check staged and committed diffs. After push compare remote head and file content to that candidate. Publish no unrelated files.

When the candidate changes dependencies, require an explicit pair of review
deliverables: security records the changed manifests and exact lock inventory,
direct/transitive advisory and provenance/age results, scanner/database
freshness, full CI-build scope, and limitations; code review records consumer
compatibility evidence from the old to new versions and official migration or
changelog guidance. Missing or unknown evidence blocks a clean dependency
claim; a 24-hour publication minimum does not establish safety.

## Coordinating a PR that depends on another unmerged PR
A change stacked on an unmerged base carries every commit of that base in its diff until the base merges. Reviewing it as if it targeted the trunk hides which lines are actually new.

| Situation | Action |
|---|---|
| Dependent PR opened against the unmerged base branch, not `main`/`master` | State the real base explicitly in the PR body and to reviewers; the diff view only shows the incremental change when the base is set correctly |
| Base PR still under review | Mark the dependent PR draft, or label it blocked-by, so it cannot be merged first by mistake |
| Base PR changes after the dependent branch was cut | Rebase the dependent branch onto the updated base before re-review; a stale base silently reviews code that will not match what ships |
| Base PR merges | Retarget the dependent PR's base to `main`/`master` and verify the diff shrinks to only the incremental change |
| Independent review requested before the base merges | Scope reviewers explicitly to the incremental diff (base branch vs candidate head), not the combined diff against `main` — otherwise every base-PR finding gets re-litigated here |

Never claim readiness for a dependent PR while its base is unmerged; readiness is a property of the combined result, and the combined result does not exist until the base lands.
