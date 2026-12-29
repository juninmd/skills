# Audit ledger and regression hunt
Owned by `finishing-dev`; this file is not a standalone skill. It turns "the app still works" into rows that each close with evidence.

## Plan the audits
```bash
node <skill-dir>/scripts/audit-plan.mjs --base origin/BASE        # table; exit 1 on a blocker signal
node <skill-dir>/scripts/audit-plan.mjs --base origin/BASE --json # same plan for a reviewer brief
```
The planner diffs the merge base against the working tree, untracked files included, and maps paths to audits: regression, smoke, contracts, migrations, dependencies, security, ci-infra, ui, performance, resilience, observability, docs. It is a floor, not a ceiling: add a row for any surface you see in the diff that its path patterns miss (a hot loop in a file not named after a queue, an event emitted from a service file). A path match can be N/A, but only with a one-line reason. Line signals read only text it can see: untracked files over 1 MB, binaries, and symlinks enter the plan by path alone, and docs are exempt from breakpoint and focused-test rules.

| Signal | Meaning |
|---|---|
| `BLOCKER` | focused test, breakpoint, conflict marker, or secret-bearing file in the candidate: fix before review |
| `JUSTIFY` | deleted or skipped test, runtime change with no test edit, contract change with no docs edit: fix it or write the reason in the PR body |

## Regression hunt
1. **Baseline.** In a separate worktree at the merge base, run the project's own lint, typecheck, test, and build commands; record the green set. Classification (green to red, pre-existing, new coverage, flaky) follows `test-engineering`'s regression gate.
2. **Candidate.** Run the same commands on the candidate. Any green-to-red transition blocks; a renamed test is matched by id, not reported as lost.
3. **Bug fixes.** Revert only the fix inside the candidate and show the new test failing on its assertion, then passing with the fix.
4. **Critical paths.** Grep callers of every changed exported symbol, list the user flows they serve, and run those flows' end-to-end or smoke checks on the candidate. Smoke means build plus start and health (`curl -fsS .../health`) or `--help`, with the real output line. Live-target proof goes to `homologate`.
5. **Reviewer lens.** Give the `code-review` subagent the plan and its regression-review signals; give `security-ops` the security, dependency, and ci-infra rows.

## Contract diff
Diff the base contract against the head contract with a tool; "it is additive" is a claim, not evidence. Extract the base side with `git show origin/BASE:PATH > "$OUT/base.EXT"`. Flags drift between versions: read the installed tool's `--help` first, and when no tool is available record a manual key-by-key diff and say that no tool ran.

| Surface | Base vs head check |
|---|---|
| OpenAPI | `oasdiff breaking "$OUT/base.yaml" PATH --fail-on ERR` |
| Protobuf | `buf breaking --against '.git#branch=BASE'` |
| GraphQL | `graphql-inspector diff "$OUT/base.graphql" PATH` |
| TypeScript package | `api-extractor run` report diff, or `.d.ts` output of both refs diffed |
| Python package | `griffe check PACKAGE -a BASE` |
| Rust crate | `cargo semver-checks --baseline-rev BASE` |
| CLI | `--help` and exit codes of base build vs head build |
| Env and config | key sets of `.env.example` or the config schema; every new required key has a default or a migration note |
| Database | migration up, down, up on a disposable database; schema dump diff |
| Events and JSON schema | schema diff plus the list of every consumer and hand-kept mirror |

A breaking result needs a major-version or expand, migrate, contract plan, consumer updates in the same change or a tracked follow-up, and a CHANGELOG entry under the right category.

## Ledger in the PR body
Every planned row ends in one state. A row left blank is open, and an open row keeps the PR draft.

| Audit | Result | Evidence |
|---|---|---|
| regression | pass | `pnpm test` base 212 green, head 214 green, 0 green to red |
| contracts | pass | `oasdiff breaking` returned 0 ERR, 1 WARN (new optional field) |
| ui | N/A | path matched `index.html` of a fixture; no rendered surface changed |
