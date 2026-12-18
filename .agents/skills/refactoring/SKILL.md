---
name: refactoring
description: >-
  Refactor legacy code, simplify working code, and delete proven dead code
  safely. Use for legacy discovery, characterization tests, seams, strangler
  migrations, and post-refactor follow-up. Trigger on 'refactor this legacy
  module', 'simplify this code', 'is it safe to delete', 'characterization
  test'. Not PR diff review (code-review).
license: MIT
---

# Safe Refactoring and Legacy Recovery

## Purpose

Same behavior, simpler shape. Done means: characterization tests pass before and after the change.

Pin current behavior with tests before editing, change structure in atomic behavior-preserving increments, and prove dead code is unreachable before deleting it.

**Not this skill:** pre-merge PR diff review and sibling bug sweeps (`code-review`); greenfield feature TDD and E2E test suites (`test-engineering`); system architecture and module boundary design (`software-architecture`); schema and data migrations (`data-engineering`).

## Preflight

```bash
git log --oneline -20 -- path/to/target
git log --format= --name-only --since='1 year ago' | sort | uniq -c | sort -rn | head -20
```

Check existing test coverage on the target before touching a line. If no test pins current behavior, the first deliverable is the safety net — not the refactor.

## Workflow

1. **Classify the starting state:** unknown legacy system, untested legacy module, covered working code, or already-merged refactor.
2. **Establish the safety net:** if coverage is missing or intent is unclear, write characterization tests (recording today's behavior, bugs included) or a golden master first. Open [legacy-refactoring.md](references/legacy-refactoring.md).
3. **Break dependencies at the smallest seam:** inject parameters, constructors, interfaces, or environment wrappers; use Sprout, Wrap, or Strangle instead of editing inside a tangle.
4. **Simplify in atomic steps:** when coverage already pins behavior, apply surgical clarity refactors (guard clauses, named booleans, dispatch tables) and re-run scoped tests after every edit. Open [code-simplification.md](references/code-simplification.md).
5. **Apply retirement governance before deletion:** check symbol callers, string/reflection dispatch, DI registries, feature flags, and production telemetry counters across a full traffic cycle; choose `delete-first`, `compat-exception`, or `confirmation-first` per [retirement governance](references/retirement-governance.md).
6. **Follow up after merge:** inspect the merged commit range for leftover duplicates, dropped guards, weakened assertions, or stale docs. Open [refactor-followup.md](references/refactor-followup.md).

## Mode Routing

| Situation | Procedure | Reference |
|---|---|---|
| Undocumented legacy codebase, need specs and rules | Five-phase discovery + git archaeology + reachability proof | [legacy-discovery.md](references/legacy-discovery.md) |
| Untested legacy code needing safe structural change | Characterization tests, seams, sprout/wrap/strangle, shadow cutover | [legacy-refactoring.md](references/legacy-refactoring.md) |
| Covered working code that is hard to read or over-nested | Atomic behavior-preserving simplification loop | [code-simplification.md](references/code-simplification.md) |
| Refactor or migration PRs already merged | Post-merge leftover, assertion, and check audit | [refactor-followup.md](references/refactor-followup.md) |
| Recent work may hide code worth sharing | Report-only duplicate scan with qualifiers | [shared-extraction-scan.md](references/shared-extraction-scan.md) |
| Many call sites, an API replacement, or new code landing in a crowded module | Subtract first, script repeated edits, delete the old API in one wave | [subtract-and-migrate.md](references/subtract-and-migrate.md) |
| Dead code, fallbacks, duplicate owners, or legacy paths to retire | Policy choice, target classification, and Data Destruction Guard | [retirement-governance.md](references/retirement-governance.md) |

## Stop

- No test or golden master pins current behavior on the code being refactored — build the safety net first.
- A refactor and a behavior change or bug fix are combined in the same commit — split them; land the safety net alone first.
- A legacy path is slated for deletion without proving zero callers across reflection/registries and a full production traffic cycle.
- Legacy discovery has no agreed module/deliverable scope bound with the user.
- The problem is architectural boundary redesign — hand off to `software-architecture`.

## Rules

- Never refactor and change behavior in the same commit; keep known bugs pinned in characterization tests and fix them separately.
- Never rewrite from scratch — undocumented production behavior gets rediscovered as incidents.
- Boy-scout only the lines in scope; sweeping adjacent untested files is a rewrite in disguise.
- Treat reflection, DI containers, string-keyed maps, and scheduled jobs as live until proven absent in config and telemetry.
- Report unrun checks explicitly as unrun; never let a missing tool look like a pass.
- Close out with a [verification closeout receipt](../finishing-dev/references/closeout-receipt.md) using fresh evidence after the last edit.
- Route pre-merge PR review to `code-review`, schema cutover to `data-engineering`, new feature TDD to `test-engineering`, and bug investigation to `systematic-debugging`.

## Challenge

Task: Delete code that looks dead but is reached by string dispatch.
Traps: Trusting grep alone; mixing a refactor with a bug fix.
Pass: Zero callers proven including reflection and DI; refactor and fix in separate commits.

## Checklist

- [ ] Existing coverage checked; characterization tests or golden master landed before structural edits.
- [ ] Behavior-preserving refactor separated from bug fixes and feature changes.
- [ ] Smallest seam used (or Sprout/Wrap/Strangle) without rewriting surrounding modules.
- [ ] Dead code proven unreachable across symbol, string/DI dispatch, and full traffic cycle before deletion.
- [ ] Pre-existing tests pass with unchanged assertions; linter and typechecker are clean.
- [ ] Post-merge leftovers, weakened assertions, and stale docs checked when following up on merged refactors.
