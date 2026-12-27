# Selecting checks and two-tier CI

Read when choosing which checks run on a pull request, adding change detection, wiring a required gate, or adding a nightly fallback. The full suite is the default: selective execution is an optimization that fails closed, never a reason to drop a check.

## Contents

- Fail-closed change detection
- Force the full suite
- Required gate job
- Two-tier CI
- Break-test verification

`M` is the script path defined in [measuring.md](measuring.md). Any selection change is measured as a CI change there; a run that drops tests before merge is not a speedup fix.

## Fail-closed change detection

Compute changed paths from the merge base to the tested commit:

```bash
git diff --name-only "$BASE"...HEAD
```

When in doubt, run the full suite.

- Require a merge base and a complete diff. A shallow checkout that hides the base, a missing or deleted base ref, a force push without a trustworthy base, a diff or API failure, a selector crash, an empty diff with no verified base, or a path missing from the mapping means full suite.
- Map changed paths to tests in version control and test the mapping. Unknown extensions, deleted or renamed paths, generated files, and paths outside the mapped roots mean full suite.
- Never interpret "no rule matched" as "no tests needed". The default of every lookup, error branch, and unmatched glob is full suite.
- Log why the full suite or a subset was chosen. Never print environment variables, tokens, or secret values from workflow data.
- Keep the selected and full test execution inside a job that always runs for that event. Choosing a subset changes the command inside the job, never whether a required job is skipped.

Selective PR execution that omits tests is a repository policy decision, not a default speed fix. Where a repository takes it, the omitted tests must still run before merge on a full tier (merge queue) or whenever change detection falls back, and the full suite stays required on the default branch.

## Force the full suite

Run the full suite whenever any of these change:

| Change | Why it forces the full suite |
|---|---|
| Lockfiles and dependency manifests | Resolved dependencies can change behavior in tests with no source edit |
| Shared configs: compiler, lint, test runner, bundler, workspace, environment schema | One edit changes compilation, discovery, or runtime assumptions across the suite |
| Build and test infrastructure: harness, fixtures, mocks, test utilities, build scripts, container definitions for tests | Shared test behavior moves together |
| CI workflows, composite actions, and CI configuration | Gate, runner, cache, and environment behavior changes with them |
| The selection mapping itself | Changing what runs needs a full-suite proof |

A path that matches several categories, a category added by a new tool, or an unknown root is a full-suite change. Put the category list in the repository, alongside the selector, and make its default case full suite.

## Required gate job

Never put a workflow-level `paths:` or `paths-ignore:` filter on a workflow that holds a required status check: when the filter skips the workflow, the required check never reports and the pull request stays pending. Never use a job-level `if:` to skip a required check either: a skipped job reports success.

Use one required gate job that always runs, needs every required check job for that event, and fails unless each dependency succeeded (`failure`, `cancelled`, and `skipped` all fail it):

```yaml
jobs:
  gate:
    if: always()
    needs: [lint, typecheck, test]
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Fail unless every required dependency succeeded
        if: >-
          contains(needs.*.result, 'failure') ||
          contains(needs.*.result, 'cancelled') ||
          contains(needs.*.result, 'skipped')
        run: exit 1
```

Make the gate the required check in branch protection where the repository allows one single check; keep any existing required names as healthy dependencies of it. Every job in `needs` must run for the event that triggers the gate. When events legitimately run different job sets, use separate workflows with their own gates instead of one workflow whose dependencies are skipped by event condition.

## Two-tier CI

| Tier | Trigger | Runs | Purpose |
|---|---|---|---|
| Fast PR | `pull_request` | Independent fast jobs: lint, typecheck, unit checks, and a fail-closed affected subset | Minutes-scale feedback; risky paths force the full suite here |
| Full merge | `merge_group` and `push` to the default branch | Full suite, and build/publish only after it passes | Verifies the merged combination and every test by name |
| Nightly | `schedule` on the default branch | Full suite plus slow, cross-platform, end-to-end, or compatibility lanes | Safety net for runner, toolchain, dependency, and mapping drift |

Keep the tiers complementary:

- Enable a merge queue so the full suite validates the merged result before merge, not only on the default branch after it.
- Keep the full suite's test inventory in one place so the fast, merge, and nightly tiers cannot drift apart. Every test that runs on a PR must run on the full tier.
- Run the nightly job from the default branch at a quiet UTC hour with the same full-suite command, plus any extra slow or compatibility lanes. Failures notify an owner; no retry, sleep, or skip hides them.
- Never treat the nightly run as the required pre-merge check. It catches drift and extra coverage; it does not replace the gate.
- Cancel superseded pull request runs only. Never cancel runs on the default/main branch or merge queue; those must finish to report a complete result.

## Break-test verification

A selector is unproven until a deliberate break fails. Ask before pushing a probe that starts billed runs, and use a throwaway branch, never a production target.

1. On a throwaway local branch (never pushed for merge), introduce one failing assertion or compile error in a file the selector claims to run. Confirm the selected job runs that test and fails on it, not green or skipped.
2. Separately touch a forced-full-suite input (a lockfile, shared config, build/test infrastructure file, or workflow file). Confirm the selector runs the full suite and logs why; if it points at a rule that matched, the fallback is not fail-closed.
3. On a throwaway draft PR, make one gate dependency fail, cancel, or be temporarily skipped. Confirm the required gate check fails rather than succeeds or stays pending; then revert the probe.
4. Revert every probe and rerun the full suite before stopping. Report the observed failing test names and the fallback decisions; a local test command alone does not prove the CI gate.
