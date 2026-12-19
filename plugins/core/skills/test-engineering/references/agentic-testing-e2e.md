# Agentic Testing and E2E Verification

Open when a coding agent writes, runs, or trusts validation checks, or when E2E outcomes must be verified beyond a single screen.

## What Makes a Check Agent-Runnable

| Criterion | Required behavior |
|---|---|
| One-step execution | A single command runs the check; no manual login or service startup |
| Unambiguous result | Pass or fail is clear from the exit status and output |
| Informative failure | Reports the observed value, e.g. `Expected total $40, got $45`, not `Test failed` |
| Deterministic | Same result on every run; no flaky retries |
| Fast enough | Cheap enough to run repeatedly during the agent loop |

## Guard Against Cheating and Assumption Mirroring

- **Give explicit examples:** supply concrete input/output pairs instead of ambiguous prose specs.
- **Require red before green:** write a reproduction test before fixing a bug, and confirm the new test fails on its assertion for the intended reason first. Red-before-green mechanics are in [tdd-methodology.md](tdd-methodology.md).
- **Verify multiple E2E outcomes:** check both the confirmation page and the persisted order history (or equivalent) so hardcoded responses fail.
- **Use real containerized services:** run against real services such as Postgres instead of mocked databases.
- **Protect the E2E folder in two layers:** configure edit hooks and require CI manual review of the E2E folder; edit hooks alone do not block shell edits such as `sed`.

## Bootstrap E2E With a Coding Agent

1. Identify critical user journeys from the codebase.
2. Have a human review and prune the list ("what would wake you up at 3am") and confirm the expected behavior is not a bug.
3. Set up Playwright.
4. Make one complex end-to-end journey pass first with seeded data and a one-line command.
5. Add the remaining journeys one at a time and intentionally break each feature to confirm its test catches it.
6. Run on a real browser with user-facing label selectors and condition waits, never fixed sleeps.
7. Document the command in `AGENTS.md` or `CLAUDE.md`, wire verification hooks, and package the launch/verify loops into reusable skills (`/run`, `/verify`, `/run-skill-generator`).

## Escalate Beyond Examples

- **Property-based testing:** cover round trips, boundaries, idempotence, and consistency. Pair at least two properties so trivial implementations such as always returning `0` fail.
- **Formal specifications:** model concurrency, locking, or retries in TLA+; verify the spec by breaking the design on purpose and confirming the model checker flags it.

## Stop

- A check needs manual login or service startup: make it one-step before relying on it.
- A test passes on first run, fails ambiguously, flakes, or requires retries: rework it before trusting the result.
- The agent can change E2E tests without review: add edit hooks and CI review for the E2E folder.
- Only one E2E outcome is checked, or a property is weak enough for a trivial implementation to pass: strengthen the check.

## Checklist

- [ ] Validation check runs in one step with unambiguous pass/fail, informative failure output, deterministic results, and fast repeat runs.
- [ ] Specs use explicit input/output examples, not ambiguous prose.
- [ ] Reproduction test failed before the bug fix; every new behavior test was red first.
- [ ] E2E flow checks multiple outcomes, including persisted state.
- [ ] Integration uses real containerized services such as Postgres, not mocked databases.
- [ ] E2E folder is protected by edit hooks and CI manual review.
- [ ] Critical journeys were human-reviewed before automation.
- [ ] One complex journey passes first with seeded data and a one-line command; remaining journeys were added one by one and proven by intentionally breaking each feature.
- [ ] Browser tests use user-facing label selectors and condition waits, no fixed sleeps.
- [ ] Verification command is documented in `AGENTS.md` or `CLAUDE.md`, hooks are wired, and launch/verify loops are packaged as reusable skills.
- [ ] Property tests pair at least two complementary properties.
- [ ] TLA+ spec for concurrency, locking, or retries was proven by intentionally breaking the design and watching the model checker flag it.

**Sources:** [Addy Osmani on X — testing for coding agents](https://x.com/addyosmani/status/2133821323004760171); [Addy Osmani on X — E2E verification skills](https://x.com/addyosmani/status/2134195032739754184).
