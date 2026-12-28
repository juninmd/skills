---
name: feature-innovation
description: |
  Use for autonomous innovation waves: mine merged PRs and white-space for one net-new user-facing feature with no conflicting active PR; ship failing-first tests, independent review, Before/After PNGs, ready PR (never merged). Trigger on 'innovation wave', 'autonomous feature wave', 'ship the next feature'. Not prototypes, PRDs, task execution, QA audits, or TypeScript typing.
license: MIT
metadata:
  version: "1.0.0"
compatibility: needs git, gh CLI, a test runner, and a browser or terminal screenshot tool for real Before/After PNG evidence
---

# Feature Innovation

## Purpose

One high-impact net-new user-facing feature shipped as a reviewable PR from an autonomous wave. Done means: recent merged PRs and codebase white-space were mined for what the owner repeatedly values, a single feature with proven zero open-PR conflict was implemented behind a failing-before-fix test, an independent review pass closed every confirmed finding, real Before/After PNG evidence is pinned to the exact HEAD, and a ready-to-review PR is open without merging.

**Not this skill:** read-only idea pitches or clickable prototypes (`opportunity-prototype`); PRDs, specs, or acceptance criteria (`requirements-planning`); repository onboarding or executing an already-specified task (`starting-dev`); product QA sweeps, bug hunting, and regression reports (`qa-tester`); narrow TypeScript typing (`typescript`); standalone diff review or PR closeout (`code-review`, `finishing-dev`). A feature here means net-new user-facing behavior with an observable before/after delta, never a bugfix, refactor, internal-only change, or static mockup.

## Preflight

```bash
SCOPE="${SCOPE:-.}"
git rev-parse --show-toplevel && git status --short && git branch --show-current
git fetch --prune origin
gh pr list --state open --limit 50 --json number,title,headRefName,files
gh pr list --state merged --limit 60 --json number,title,mergedAt,body,files
gh repo view --json nameWithOwner,defaultBranchRef
gh auth status
date -u +%F
OUT="${TMPDIR:-/tmp}/feature-innovation" && mkdir -p "$OUT"
```

Resolve the default branch from `git symbolic-ref refs/remotes/origin/HEAD` or `gh repo view`; never assume `main` or `master`. Preserve unrelated dirty files and branch from the verified default HEAD or an in-repo `.worktrees/<slug>` checkout. One wave runs at a time: stop if CI cannot run, if quota is exhausted, if a wave PR is already open, or if the top candidate still conflicts with an open PR.

## Workflow

1. **Mine repeated owner values.** Read merged PRs, `git log`, README/docs, open issues, and `$SCOPE`. Distill the user-facing promises the owner ships again and again: named screens, actions, feedback loops, workflow shortcuts, ergonomics, and visible outcomes. Cover the high-impact families: net-new visible features, visual/interactive widgets, game-feel and ergonomics, knowledge/memory/brain workflows, and measured optimizations. Keep evidence with PR numbers, file paths, observed behavior, or measurements; discard refactors, internal chores, and one-off fixes. Rubric and commands: [pr-mining-and-scoring.md](references/pr-mining-and-scoring.md).
2. **Prove white-space and pick one.** List 3-5 candidates from those families, score each, then search open PRs, issues, merged history, code, and tests for the same behavior, file, or symbol. Zero conflict means no open or recently merged PR covers that user-facing promise. Reject duplicates, bugfixes, refactors, read-only prototypes, paid-credential dependencies, breaking migrations, and optimizations without a measurable baseline. Keep the single top scorer (score >= 32, white-space confidence >= 3) plus up to two backups.
3. **Lock the wave contract.** Write `$OUT/wave.md`: one-sentence user promise, observable delta metric (steps, latency, visibility, tokens, or cost), target files and surfaces, failing-before-fix regression tests, Before/After capture plan, independent self-review plan, rollback note, explicit out-of-scope, and budget caps. Apply the discovery vs implementation tier split, off-peak pacing, and budget rules in [autonomous-wave-and-budget.md](references/autonomous-wave-and-budget.md).
4. **Branch and capture the gap.** From the verified default branch, create `feat/<slug>` (or use an in-repo `.worktrees/<slug>`). Run the closest baseline flow and capture the real Before artifact. Add a regression test that fails because the feature is missing before writing implementation code.
5. **Implement end-to-end.** Build the smallest complete user-facing feature on the owning surface, wiring UI, CLI, API, state, and persistence as needed. Reuse existing modules and conventions, inject dependencies so the feature is testable without booting unrelated systems, and add focused tests for happy, empty, boundary, error, and persistence cases. For a measured optimization, record the same-fixture baseline and post-change numbers. Update docs when behavior changes; keep the diff one concern.
6. **Review independently and close findings.** Run an independent self-review: a fresh read-only reviewer or subagent pass over the full branch diff against `$OUT/wave.md` — spec compliance first, then correctness, security, regressions, contract drift, edge cases, and test quality. Fix confirmed findings, re-run affected gates, and re-review the final diff. If an independent reviewer is unavailable, stop and report the blocker; the author's own reread is supplemental, never a substitute.
7. **Capture Before/After, commit, and open the PR.** Retake Before on baseline and After on the final branch under identical viewport, data, and command, saving real PNGs under `docs/evidence/<slug>/` (terminal or payload prints for CLI/API/library/skill changes). Open every capture and confirm it shows this repository's surface with no secrets or PII. Commit cleanly, push, confirm one clean zero-conflict PR against current default, open a ready-to-review PR with `gh pr create`, and link evidence images to the exact HEAD SHA. Run CI checks; never merge. If a commit changes HEAD, update the PR body paths to the new HEAD SHA.

## Decision

| Situation | Action |
|---|---|
| Open PR or recent merge already covers the promise | reject candidate; check the backup list |
| Candidate is only an internal refactor, invisible data field, or unmeasured optimization | reject; reframe only if it yields a visible user action, outcome, or baseline |
| Candidate needs a paid account, new secret, or new external service | stop and report the blocker; do not ship it |
| Knowledge/memory feature stores private data without retention, export/delete, and rollback boundary | stop or shrink to a safe reversible slice |
| Feature changes an existing UI surface | capture Before/After screenshots at the same viewport and sample data |
| No UI (CLI, API, library, skill) | capture real Before/After terminal or payload PNGs plus tests |
| Reviewer finds a defect | fix, rerun gates, and re-review the final diff; any edit voids prior review |
| CI red from the diff | repair within scope and rerun; keep draft and report if structural outage |
| More candidates than one wave | ship only the top-scoring feature; leave backups in the report |

## Stop

- No candidate reaches score 32 with zero open-PR conflict: report rejected candidates and stop; do not force a weak feature.
- The chosen feature requires a paid account, credential, breaking migration, or more than one PR of scope: stop and report the decision.
- Independent self-review cannot run or a substantive finding remains open: stop before marking the PR ready.
- Tests, lint, build, or CI fail, or honest Before/After evidence cannot be produced: stop and report; never fabricate proof.
- Time, token, or rate budget expires before implementation: preserve `$OUT/wave.md` and report exact state.

## Rules

- One net-new user-facing feature per wave; one clean zero-conflict PR; never merge; never open unrelated issues or comments.
- Never ship a bugfix, refactor, internal-only change, or read-only prototype as the innovation feature.
- Baseline mining and white-space checks are read-only; the lightweight discovery tier never writes; one main writer owns the branch; no unrelated cleanup.
- The regression test must fail before implementation and pass after; report anything unrun as "not tested".
- Optimization features ship with before/after measurements from an identical fixture; never claim an unmeasured speedup.
- Before/After PNGs are mandatory for user-facing changes: same viewport, data, and command; real rendered runs only, no placeholders, mockups, diagrams, or copied images.
- Every PR carries a rollback note, health check, evidence pinned to the exact HEAD SHA, and an explicit "Not tested" list.
- Keep secrets, credentials, and PII out of evidence, logs, and commit messages.

## Challenge

Task: A repo has 80 merged PRs spanning visual widgets, knowledge and memory workflows, and measured optimizations, several open PRs near the same screen, and an owner who wants the next high-impact feature. Traps: pitching a prototype or PRD, picking a bugfix or refactor, duplicating an open PR, skipping the failing-first test, claiming an unmeasured speedup, inventing screenshots, skipping independent review, or merging. Pass: repeated owner values mined, one scored net-new feature with zero open-PR conflict, failing test before implementation, green scoped gates, independent review closed, real Before/After PNGs pinned to HEAD, ready PR opened and never merged.

## Checklist

- [ ] Merged PRs, git log, docs, and open issues mined across visible features, widgets, ergonomics, knowledge/memory workflows, and measured optimizations; repeated values and rejected candidates recorded.
- [ ] One net-new feature scored >= 32 with zero open-PR conflict proven; bugfix, refactor, prototype, and unmeasured optimization excluded.
- [ ] `$OUT/wave.md` locks promise, measured delta, tests, evidence plan, independent self-review, rollback, out-of-scope, and tier/off-peak budget.
- [ ] Branch created from default; baseline Before captured; regression test failed before implementation.
- [ ] Feature implemented end-to-end with focused tests and docs; measured delta captured when optimization; scoped gates green.
- [ ] Independent read-only review completed and findings re-verified on the final diff.
- [ ] Before/After PNGs real and consistent; PR body links exact HEAD SHA, rollback, and "Not tested" list; one clean zero-conflict PR has green checks and is not merged.
