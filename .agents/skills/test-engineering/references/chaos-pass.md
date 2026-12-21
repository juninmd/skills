# Adversarial Chaos Pass

Open after the implementation is green and before calling a PR ready, or when a change touches validation, money, state, or an external boundary. The pass attacks the change with concrete inputs and reports which attacks the code killed and which survived.

## Contents

- Preflight
- Target Selection
- Attack Catalog
- Classification
- Intent Check
- Round Limits and Rules
- Findings to Regression Tests
- Report Format
- Stop
- Checklist

## Preflight

```bash
git status --short
git diff --stat origin/main...HEAD
pnpm test -- --runInBand     # the project's real suite; must be green before any attack
```

Gate: **never start an adversarial pass on a red baseline.** A failing suite hides which attack caused which failure, and a surviving attack cannot be distinguished from pre-existing breakage. Fix or classify the red baseline first with [regression-gate.md](regression-gate.md).

## Target Selection

Pick one bounded target and record it before attacking:

| Target | Source | Typical use |
|---|---|---|
| PR diff | `git diff origin/BASE...HEAD` | Pre-merge review of a candidate branch |
| Local diff | `git diff` plus relevant untracked files | Working tree before commit |
| Task files | Explicit file list from the task or plan | Focused pass on one module or endpoint |

Name the entry points, the public interfaces, and the invariants that must hold. Do not attack unrelated code; unrelated findings become separate tasks.

## Attack Catalog

Run at least one concrete attack from each applicable class. Skip a class only with a one-line reason (for example, "no numeric money field in this diff").

| # | Class | What to try | Example |
|---|---|---|---|
| 1 | Boundaries | Zero, one, max, max+1, empty, oversized, off-by-one | `quantity=0`, `quantity=INT_MAX`, page size at the cap |
| 2 | Nulls and absence | Missing field, null, undefined, empty string, missing optional relation | `{}` body, `customerId: null`, deleted referenced row |
| 3 | Money and precision | Rounding, currency mismatch, negative totals, float drift, overflow | `0.1 + 0.2`, `-1` refund, mixed currency, large minor units |
| 4 | Hostile dependencies | Timeout, 5xx, malformed response, slow response, partial write, duplicate callback | Upstream returns 200 with HTML; webhook delivered twice |
| 5 | Concurrency and idempotency | Parallel duplicate requests, retry after timeout, interleaved updates, lost update | Two submits with the same idempotency key; concurrent stock decrement |
| 6 | Hostile payloads | Unicode, control chars, very long strings, nested structures, injection attempts | `../../outside.txt`, `"; DROP TABLE`, 1 MB field, RTL override |
| 7 | Impossible state | Contradictory flags, deleted-while-referenced, state transition skipped, clock skew | Paid order with zero items; shipped before payment; expired token still accepted |
| 8 | Contract violation | Missing required field, wrong type, unknown enum, extra field, wrong version | Client sends string where integer is required; v2 payload to v1 endpoint |

## Classification

Every attack ends in exactly one of three states:

| Verdict | Meaning | Next action |
|---|---|---|
| **KILLED** | The code rejected, handled, or safely contained the attack | Record the evidence line; keep or add the assertion if coverage is thin |
| **SURVIVED** | The code accepted the attack and produced a wrong, unsafe, or corrupt result | Confirm intent, then fix or file; the reproduction becomes a regression test |
| **INCONCLUSIVE** | The setup failed, the environment was unreliable, or the result is ambiguous | Retry at most twice with a cleaner setup; if still ambiguous, record the blocker |

Do not soften a SURVIVED into INCONCLUSIVE because the fix looks large. Do not report KILLED from reading code alone; run the attack or cite an existing test that actually exercises it.

## Intent Check

Before declaring a bug, confirm the observed behavior is not intentional or documented:

1. Search the spec, issue, README, and inline contract for the rule.
2. Check the existing tests for an assertion that encodes the same behavior.
3. When the behavior is deliberate but undocumented, record it as a documentation gap, not a bug.
4. When the intent is still unclear, mark the finding **needs product decision** with the two candidate outcomes.

A confirmed bug needs a failing reproduction through a public interface, not a code-reading argument.

## Round Limits and Rules

- **Production code is read-only during the pass.** Do not edit production code while attacking; fix only after the round is classified so the evidence stays clean.
- Maximum **3 rounds** per target. A fourth round means the attack plan is unfocused or the baseline is unstable.
- Maximum **2 retries** per INCONCLUSIVE case. After that, report the environment or setup blocker.
- Each round ends with a classification table; start the next round only after the previous one is recorded.
- Tests and fixtures written to reproduce an attack live outside the production diff until the finding is accepted.

## Findings to Regression Tests

Every SURVIVED attack becomes a durable test, with the rule depending on the PR state:

| State | Required test | Effect |
|---|---|---|
| Open PR | A failing, non-skipped regression test committed with the fix | Blocks the PR until the fix turns it green |
| Already merged | A skipped test with a linked issue and owner, plus a fix task | Visible debt; does not block unrelated work |
| Needs product decision | A test marked pending with the recorded question | Revisit when the decision lands |

The test must fail on the attack before the fix and pass after it. Delete throwaway probe scripts once the assertion lives in the suite.

## Report Format

```markdown
### Chaos pass — <target> @ <sha>
Baseline: `<command>` green
Rounds: <n>/3

| Class | Attack | Verdict | Evidence |
|---|---|---|---|
| Boundaries | quantity=0 | KILLED | 422 invalid_quantity (orders.test.ts) |
| Hostile deps | upstream timeout | SURVIVED | 500 after 30s; no retry cap |

Survived: <count> (fix PR / issue links)
Inconclusive: <count> (reason and retries)
Not applicable: <class> — <one-line reason>
```

## Stop

- Baseline is red: stop and fix or classify it first.
- A SURVIVED finding needs production code edits during the pass: finish the round, record the evidence, then leave the pass to implement the fix.
- Round limit or retry limit is reached: report what remains unverified instead of extending silently.
- An attack would touch production data, real credentials, or a live third-party service: use a fixture or local twin, or stop and name the blocker.

## Checklist

- [ ] Green baseline captured with its command and result.
- [ ] Target, entry points, and invariants recorded.
- [ ] All 8 attack classes considered; skipped classes have a reason.
- [ ] Every attack classified as KILLED, SURVIVED, or INCONCLUSIVE.
- [ ] Intent checked before any SURVIVED finding was declared a bug.
- [ ] Production code untouched during the pass; rounds and retries within limits.
- [ ] Every accepted finding has a regression test or a skipped test plus fix task.
- [ ] Report lists evidence, survived count, inconclusive count, and gaps.
