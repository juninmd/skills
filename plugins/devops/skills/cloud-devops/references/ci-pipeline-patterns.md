# Two-tier CI gates and container image builds

Read when designing fast pull-request feedback with a full merge/default-branch tier and nightly safety net, or when CI rebuilds and deploys container images on every push.

## Contents

- Parallel independent checks
- Two-tier required gate
- Nightly safety net
- Persistent image build cache
- Conditional rebuild and deploy
- Safe fallback and verification

## Parallel independent checks

Run independent checks in parallel so the critical path is the slowest check, not the sum of every check.

- Split lint, type check, unit tests, and integration checks into independent jobs without `needs:` edges; they start together and report in parallel.
- Add `needs:` only when a job consumes an artifact or output from the upstream job, or when a deploy or publish must wait for a gate. Never chain jobs only to order "fast" checks before "slow" ones.
- Fan results into one always-run gate job instead of making one job wait on another; keep required check names stable and meaningful.
- Use a matrix for independent platform or version variants instead of sequential steps, and keep a job's own setup paid once rather than repeated per check.

## Two-tier required gate

| Tier | Trigger | Runs | Gate role |
|---|---|---|---|
| Fast PR | `pull_request` | Independent fast checks and fail-closed affected subset | One required gate job over the PR jobs |
| Full merge | `merge_group` and `push` to the default branch | Full test suite and build; publish/deploy after it passes | Full gate job over the full jobs |
| Nightly | `schedule` on the default branch | Full suite plus slow, cross-platform, compatibility, or end-to-end lanes | Notifies owners; never replaces the required pre-merge gate |

- Never put workflow-level `paths:` or `paths-ignore:` filters on a workflow holding a required status check: the skipped workflow leaves the required check pending. Never skip a required job with `if:` either: a skipped job reports success.
- Make selection fail closed: an unknown or unmapped diff, or a change to lockfiles, shared configs, build/test infrastructure, or CI workflows, runs the full suite. Keep the full test inventory in one place across tiers.
- Use one required gate job per workflow event with `if: always()` and `needs` every required check job. Fail when any dependency is `failure`, `cancelled`, or `skipped`; make only this gate required where branch protection allows it.
- Put events with different job sets in separate workflows with their own gate instead of conditionally skipping a dependency of one gate.
- Cancel superseded pull request runs only. Never cancel default/main-branch or merge-queue runs: those must finish to report a complete result and prove the artifact digest.

```yaml
jobs:
  gate:
    if: always()
    needs: [lint, typecheck, test]
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Block failed, cancelled or skipped checks
        if: >-
          contains(needs.*.result, 'failure') ||
          contains(needs.*.result, 'cancelled') ||
          contains(needs.*.result, 'skipped')
        run: exit 1
```

## Nightly safety net

Schedule the nightly tier from the default branch at a quiet UTC hour and run the same full-suite command plus slower extra lanes:

```yaml
on:
  schedule:
    - cron: '0 3 * * *'
```

- The nightly run catches runner image changes, toolchain or dependency drift, and tests that need long cross-platform or end-to-end coverage; it is a safety net, not the only run of any test required before merge.
- Failures open or update an owned notification (issue or alert) with the failing job and test names. Never add retries, longer sleeps, skips, or `continue-on-error` to make it green.
- Keep the nightly workflow on the default branch and verify it ran the full inventory; a missing or never-started run is a failure to restore, not a pass.

## Persistent image build cache

- Configure a persistent build cache shared across CI runs (registry cache image or cache backend wired through `cache-from`/`cache-to` or builder cache configuration) instead of a fresh ephemeral builder on every run.
- Give each image, architecture, and branch class its own cache scope. The default-branch workflow writes the cache; pull request jobs read where the builder supports read-only cache and never overwrite the default branch's entries.
- Use the largest cache mode that still fits the cache backend for multi-stage builds, and cache mount package downloads inside build steps so they do not land in a committed layer.
- Read cache-hit lines from build logs and re-measure restore/save cost against a cold build. If the cache misses or restore plus push costs more than rebuilding, remove it and record the measurement.
- Never store credentials or secrets in build cache layers; scan the image and build history after cache changes.

## Conditional rebuild and deploy

Gate push-time build, publish, and deploy jobs on whether image inputs changed; never gate a required pull-request check this way.

- Inputs include: Dockerfile and container build files, dependency lockfiles and manifests, source copied into the image, build scripts, build/CI configuration, the base image digest, and the CI workflow or action configuration itself.
- Compute the change set from the event's base to head with full history, and output one explicit decision (`rebuild=true|false`) plus a reason from a job that always runs on push.
- When inputs changed, rebuild, push an immutable digest tag, and deploy that digest; build once and promote the same digest to every environment. Record the digest for the next comparison.
- When inputs are unchanged and the previous verified digest still exists and matches the running workload, reuse that digest without rebuilding, log the reused digest, and record a no-op. Always verify the running digest before recording the no-op.

## Safe fallback and verification

Rebuild and deploy when any of these is true:

| Condition | Safe action |
|---|---|
| Missing or all-zero `before` SHA, force push, rewritten history, manual dispatch, or schedule | Rebuild and deploy |
| Change to the workflow, selection logic, build scripts, Dockerfile, lockfile, shared config, or base image digest | Rebuild and deploy |
| Change detector fails, returns empty without a verified base, or sees an unmapped path | Rebuild and deploy |
| Previous verified digest missing from the registry, or running workload digest differs from it | Rebuild and deploy |
| Inputs unchanged, previous digest verified in registry, and running digest matches it | Skip with logged reason and reused digest |

Prove the policy with deliberate probes on a non-production target, with approval before any live deploy or billed run: change one source input and confirm a rebuild with a new digest; change docs only and confirm the reuse log plus unchanged running digest; remove the base ref or force a detector error and confirm the rebuild fallback; then verify the running deployment digest equals the built artifact.
