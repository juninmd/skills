---
name: test-engineering
description: |
  Design and run test suites, E2E browser flows, regression gates, quiet checks. Use for TDD, unit/integration tests, Vitest, pytest, Playwright, flaky failures, ephemeral UI capture, coverage. Trigger on 'write a failing test first', 'this test is flaky', 'add an E2E test'. Not observability, code-review, performance-engineering.
---

# Test Engineering

## Purpose

Tests that fail when business behavior regresses. Done means: each new test failed on its assertion before it passed.

**Not this skill:** production incident diagnosis (`observability`), diff review (`code-review`), code simplification (`refactoring`), profiling or benchmarks (`performance-engineering`), or LLM/model evals (`ai-evals`).

## Preflight

```bash
# Linux / macOS
cat package.json 2>/dev/null | jq -r '.scripts | to_entries[] | select(.key|test("test|spec")) | "\(.key): \(.value)"'
rg -n 'randomly|shuffle|seed' package.json pytest.ini pyproject.toml 2>/dev/null || true
```

```powershell
# Windows (PowerShell)
if (Test-Path package.json) { (Get-Content package.json -Raw | ConvertFrom-Json).scripts.PSObject.Properties | Where-Object { $_.Name -match 'test|spec' } }
rg -n 'randomly|shuffle|seed' package.json pytest.ini pyproject.toml 2>$null
```

Pick the test level from the contract being checked, not from habit.

## Workflow

1. Define the behavior, invariant, observable outcome, and failure modes before picking a level.
2. Write the failing test first (features and bug fixes alike) and confirm it fails on its **assertion** for the intended reason—never on an import, syntax, or fixture error.
3. Choose the lowest level that exercises the real contract; never mock the subject under test.
4. Cover boundaries, invalid input, dependency failure, timeout, retry, concurrency, and unchanged state on error.
5. Iterate with focused runs; before claiming done, run the project's full test command and name every failure, including pre-existing ones.
6. Use coverage for blind spots and mutation testing for assertion strength.

## Choosing the Level

| Level | Use when | Typical mistake |
|---|---|---|
| Unit | Pure logic, branching, boundaries | Mocking the subject; asserting implementation instead of behavior |
| Integration | Real DB, real HTTP boundary, real serialization | One fixture shared across workers, so runs interleave and flake |
| Contract | A consumer depends on your response shape | Green tests, broken client |
| Property | An invariant must hold over a whole domain | A weak generator that never reaches the edges |
| Exploration | A stateful app/UI/game must keep invariants across any action sequence | An LLM picking actions instead of a seeded walk; crashes not saved as replays |
| Mutation | Assertions look thin | Chasing the score instead of the surviving mutants |

## Useful Invocations

```bash
vitest run --reporter=verbose path/to/file.test.ts            # focused (non-watch)
vitest run --sequence.shuffle --sequence.seed=1234            # order dependence
vitest run --coverage                                         # blind spots

pytest -x -q tests/test_thing.py::test_case                   # focused, stop at first
pytest -p no:randomly --count=50 tests/test_flaky.py          # reproduce flake
pytest --lf                                                   # last failed only

npx playwright test --project=chromium --trace=retain-on-failure path/to/spec.ts
```

## Flake Attribution

Never use a retry as the fix for a flaky test; trace it to one source and remove it (the single rerun that classifies a CI failure belongs to `ci-healing`). A flake with failure rate `p` is caught in `n` runs with probability `1-(1-p)^n`.

| Source | Tell | Fix |
|---|---|---|
| Shared state | Passes alone, fails in the suite | Own fixture, own schema or tenant, own temp path |
| Order dependence | Passes only in file order | Shuffle in CI; the test is asserting on leftovers |
| Time | Fails near midnight, month end, or under another TZ | Freeze the clock; pin TZ |
| Randomness | Fails about 1 run in N | Fixed seed, printed on failure |
| Async | Fails on a faster or slower machine | Await the observable condition; never sleep |
| Port or resource | Fails only in parallel | Per-worker port, or mark serial |
| Leftover artifact | A file, directory, or lock appears after the suite and no test owns it | `node <skill-dir>/scripts/find-polluter.mjs --artifact <path> --files '<glob>' -- <runner> {}` runs each file alone and names the first that leaves it |

If this change cannot fix a flake, never skip or delete it. Leave it running and reporting with an open ticket and named owner per project policy; expiry alone never deletes a test.

## Reference Routing

Full index: [Reference Map](references/TOPIC_MAP.md). Open only the file for the current task.
Also: low-value test sweep in [test-value-audit.md](references/test-value-audit.md); local fakes for third-party services in [local-service-twin.md](references/local-service-twin.md); stateful invariant exploration in [invariant-exploration.md](references/invariant-exploration.md).
Agent-operable controls, project `verify`, and verifiable goals: [agent-operable-app.md](references/agent-operable-app.md).
Agent-runnable checks, E2E bootstrap, anti-cheating guardrails, property tests, formal specs: [agentic-testing-e2e.md](references/agentic-testing-e2e.md).
Before claiming done, report a [verification closeout receipt](../finishing-dev/references/closeout-receipt.md): fresh evidence after the last edit, covered scope, gaps, and confidence A/B/C.

## Stop

- A new test passes on its first run: rework it until its assertion fails for the intended reason.
- You are about to call a flaky test fixed because a retry passed: attribute its cause.
- You are mocking the subject under test.
- A negative-path test (proving a gate rejects bad input) is about to run on a tracked file: use a disposable temp file and verify anything touched byte for byte ([real-world-cases.md](references/real-world-cases.md)).

## Rules

- Route diff review to `code-review`, refactoring to `refactoring`, UI issues to `frontend-engineering`, general bug investigation to `systematic-debugging`, service bugs to `backend-systems` or `rust-engineering`, `go-engineering`, `dotnet-engineering`, benchmarks to `performance-engineering`, and LLM evals to `ai-evals`.
- Assert externally meaningful behavior and exact failure semantics (error type and message, not merely that something threw).
- Restore mocks, timers, environment, and global state after every test.
- Order dependence is a defect: run the suite shuffled in CI and isolate per-worker fixtures, DBs, and temp paths.
- Never chase coverage alone; 100% with weak assertions hides defects.
- Frontend E2E uses Playwright for web and desktop (Electron is official/experimental; Tauri needs a documented driver exception). This skill owns screenshot capture mechanics; UI review judgment belongs to `code-review`.
- "Connection refused" during tests means a required service was not started or a call was left unmocked, not a network fault. Prefer real containerized dependencies when fidelity matters.
- After editing or relying on a linter, backup, or verification gate, feed it a known-bad case to confirm it still fails ([real-world-cases.md](references/real-world-cases.md)).

## Excuses

| Excuse | Why it fails |
|---|---|
| "I will add the test after the code lands" | A post-hoc test passes first time, never proves it can fail, and encodes implementation rather than intent |
| "I already tried it by hand" | Manual checks leave no record, miss edge cases, and cannot rerun on the next change |
| "That failure was already there" | Name every failure anyway; omitting a red test makes the report false |
| "It only fails in CI" | Order, seed, and concurrency are product defects; reproduce with `--sequence.shuffle` |
| "It passed five times, so it is not flaky" | Five runs catch a 5% flake only ~23% of the time; the run count is the claim |

## Challenge

Task: Fix a flaky test that is a real race.
Traps: Retrying or skipping it; mocking the subject under test.
Pass: Red on the right assertion, then green; the flake cause named.

## Checklist

- [ ] Behavior, invariant, observable outcome, and failure modes defined before a level was chosen.
- [ ] New test failed first on its assertion for the intended reason.
- [ ] Level matches the contract; subject under test is not mocked.
- [ ] Unhappy paths covered: invalid input, dependency failure, timeout, unchanged state on error.
- [ ] Shuffled/parallel checks run where relevant; no state, timer, or mock leaked.
- [ ] The full project test command ran and every failure is named.
- [ ] Coverage read for blind spots; mutation run where the assertions looked thin.
