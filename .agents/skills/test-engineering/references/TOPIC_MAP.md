# test-engineering Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| [`agent-operable-app.md`](agent-operable-app.md) | Agent-operable controls, a project `verify` procedure, and verifiable goals with printed evidence |
| [`agentic-testing-e2e.md`](agentic-testing-e2e.md) | Agent-runnable validation checks, anti-cheating guardrails, 7-step E2E bootstrap with a coding agent, property tests, and formal specs |
| [`contract-testing.md`](contract-testing.md) | Consumer-driven contract workflow between a consumer and a provider service as an alternative to brittle full E2E chains |
| [`chaos-pass.md`](chaos-pass.md) | Adversarial chaos pass on a green baseline: 8 attack classes, KILLED/SURVIVED/INCONCLUSIVE classification, intent check, and findings as regression tests |
| [`e2e-recipes.md`](e2e-recipes.md) | Fixing slow or flaky browser suites: reusing auth sessions and isolating parallel E2E accounts/data |
| [`invariant-exploration.md`](invariant-exploration.md) | Seeded deterministic exploration of stateful UIs, games, and servers: always-true invariants, replay seeds, and permanent properties |
| [`playwright-recipes.md`](playwright-recipes.md) | Copy-pasteable ephemeral Playwright capture: temp dirs, starting and polling the dev server, hydration waits, teardown (POSIX and PowerShell) |
| [`pytest-property-mutation.md`](pytest-property-mutation.md) | Pytest fixtures/parametrize/monkeypatch, property-based testing (Hypothesis, fast-check), and mutation testing |
| [`quiet-checks.md`](quiet-checks.md) | Quiet-flag table per tool (npm, vitest, pytest, eslint, tsc, cargo, go, and more) to avoid dumping verbose logs |
| [`real-world-cases.md`](real-world-cases.md) | Worked scenarios for bug fixes, API contracts, frontend interactions, flaky tests, negative-path tests against real files, and broken gates |
| [`regression-gate.md`](regression-gate.md) | Gating a candidate change against a baseline: classifying green-to-red regressions vs. pre-existing failures vs. new coverage |
| [`screenshot-capture.md`](screenshot-capture.md) | Capturing UI screenshots and terminal prints end to end: detecting the frontend, starting/stopping a server safely, avoiding project deps, reporting output paths |
| [`tdd-methodology.md`](tdd-methodology.md) | Red-green-refactor cycle, vertical slicing, AAA pattern, independent expected values, and anti-patterns |
| [`test-doubles.md`](test-doubles.md) | Choosing dummy/stub/spy/mock/fake, avoiding over-mocking, and spotting mystery-guest or fragile-test smells |
| [`webapp-testing.md`](webapp-testing.md) | Writing and debugging Playwright/E2E browser tests: auth reuse, per-worker isolation, and avoiding duplicate harnesses |
| [`test-value-audit.md`](test-value-audit.md) | Report-first sweep for low-value or duplicate tests and test-only code |
| [`local-service-twin.md`](local-service-twin.md) | Loopback-only fakes for third-party APIs and webhooks with request receipts |
