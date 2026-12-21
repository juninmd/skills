# PR Size Budget

Open before requesting review or when a diff keeps growing. A reviewable pull request has a bounded production change; oversized diffs get split or explicitly justified.

## Contents

- Preflight
- Default Budget
- Counting Production Lines
- Oversized PR Handling
- Configuration
- Stop
- Rules
- Checklist

## Preflight

```bash
git fetch origin
BASE=$(git merge-base origin/BASE HEAD)
git diff --numstat "$BASE"...HEAD
```

Confirm the real base branch and inspect generated files, tests, and lockfiles separately so they do not distort the production count.

## Default Budget

The default ceiling is **500 changed production lines** per pull request, where changed lines are additions plus deletions. The ceiling is configurable per repository (see Configuration), but 500 is the fallback when no setting exists.

The budget ignores:

- test files and test fixtures (`tests/`, `__tests__/`, `*.test.*`, `*.spec.*`, fixture directories),
- generated files (codegen output, snapshots, compiled assets, vendored code),
- lockfiles (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `uv.lock`, `Cargo.lock`, `go.sum`, and equivalents).

Docs-only changes are not counted as production lines; still keep a docs PR focused on one concern.

## Counting Production Lines

```bash
git diff --numstat "$BASE"...HEAD | awk '
  $3 ~ /(^|\/)(tests?|__tests__|fixtures?|__snapshots__)\// { next }
  $3 ~ /\.(test|spec)\.[^/]+$/ { next }
  $3 ~ /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|uv\.lock|Cargo\.lock|go\.sum|poetry\.lock)$/ { next }
  $3 ~ /(^|\/)(generated|dist|build)\// { next }
  $3 ~ /\.(min\.(js|css)|map)$/ { next }
  { added += $1; deleted += $2; files += 1 }
  END { printf "production: +%d -%d = %d lines across %d files\n", added, deleted, added + deleted, files }
'
```

If the repository has a codegen list or a `GENERATED` marker convention, name those paths in the exception list rather than guessing. State the measured number in the PR body when the PR is near or over the ceiling.

## Oversized PR Handling

When production lines exceed the ceiling, choose the smallest valid split:

| Situation | Action |
|---|---|
| Diff has independent seams (refactor, schema, feature path, cleanup) | Split into stacked PRs, bottom-up, each green and revertible |
| Feature is large but one vertical slice can ship behind a flag | Land the slice with the flag off; keep the rest in the stack |
| Mechanical rename or generated move inflates the count | Isolate it in its own commit or PR and label it mechanical |
| One concern genuinely needs more than 500 lines | Keep it as one PR only with an explicit justification in the PR body: why it cannot split, the review order, and the risk areas |
| Reviewers are already engaged and splitting would discard their reading context | Record the exception, request commit-by-commit review, and keep the diff bounded from here |

Never split by horizontal layer (all models, then all endpoints, then all UI); split by independently verifiable behavior, matching [incremental delivery](../../requirements-planning/references/incremental-delivery.md).

## Configuration

Set the ceiling where the repository keeps delivery policy, for example:

```json
{ "delivery": { "maxProductionLines": 500 } }
```

Read the repository's actual config file before relying on it; a PR that changes the ceiling needs owner approval and a stated reason. When no config exists, use the 500-line default and say so.

## Stop

- Production count exceeds the ceiling with no split plan and no written justification: stop and propose the split before requesting review.
- A split would leave an intermediate PR red or unable to be reverted alone: adjust the seams; do not push broken intermediates.
- A generated or lockfile change hides unrelated edits: separate and re-review; never hand-edit generated output to lower the count.
- The repository's configured ceiling is missing or contradictory: report it and fall back to 500.

## Rules

- Count production lines only; tests, fixtures, generated files, and lockfiles are excluded from the ceiling.
- The ceiling is a default to split against, not a reason to hide scope in generated files.
- Justified exceptions live in the PR body with a review order, never in a private message.
- Keep each stacked PR independently green and revertible.
- A ceiling change is a policy change: owner approval and a reason in the PR.

## Checklist

- [ ] Base branch resolved and production line count measured.
- [ ] Tests, fixtures, generated files, and lockfiles excluded from the count.
- [ ] Count within the configured ceiling, or split plan or justification recorded in the PR body.
- [ ] Oversized diff split by behavior, with green intermediate states.
- [ ] Ceiling configuration read from the repository or the 500-line default stated.
