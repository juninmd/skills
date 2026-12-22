---
name: systematic-debugging
description: |
  Debug bugs and failures: deterministic reproduction, layered diagnosis, falsifiable root-cause evidence, causal topology, defense-in-depth verification. Trigger on 'find the root cause', 'reproduce this bug', 'why does this fail', 'debug this crash'. Not observability, test-engineering, code-review, refactoring.
license: MIT
---

# Systematic Debugging

## Purpose

A proven cause, not a guessed fix. Done means: a deterministic failing loop turns green for the stated cause, and that cause explains every observed symptom.

**Not this skill:** production incident command, telemetry, and SLOs (`observability`); test-suite design and flake repair (`test-engineering`); read-only diff review (`code-review`); behavior-preserving cleanup and legacy recovery (`refactoring`); profiling and benchmarks (`performance-engineering`).

## Preflight

Record the exact symptom, expected versus actual behavior, environment, and last known good state before touching code. Capture evidence with secrets and personal data redacted.

```bash
git status --short
git log --oneline -10
rg -n '<failing symbol or error text>' --hidden -g '!node_modules' -g '!.git' | head
env | rg 'NODE_ENV|TZ|CI|DEBUG' | sort
```

| Request | Path |
|---|---|
| Code bug, wrong output, crash, or unexplained failure | Workflow below; open [feedback-loop-construction.md](references/feedback-loop-construction.md) for the loop |
| Root-cause claim, multiple causes, or suspicion the fix hides the symptom | [root-cause-claim-contract.md](references/root-cause-claim-contract.md) |
| Production users affected or live incident | Hand to `observability` first; return here for the code cause |
| Failing test or flaky suite | Hand test mechanics and flake attribution to `test-engineering` |
| Refactor or delete code without changing behavior | Hand to `refactoring` |

## Workflow

1. **Reproduce deterministically first.** Build the fastest command that fails on the user's exact symptom, then minimize it until every remaining element is load-bearing. For intermittent failures, raise the reproduction rate before forming a hypothesis; pin time, seed, filesystem, and network until the verdict repeats. Never edit code before this loop exists.
2. **Walk the diagnosis layers in order.** Stop at the first layer where an observed invariant breaks instead of jumping to the stack trace. Test one variable per probe.

   | Layer | What to capture | Question that falsifies a guess |
   |---|---|---|
   | Reproduction | Exact command, input, timing, environment | Does it fail on the stated symptom, not a neighbor? |
   | State and inputs | Actual values entering the failing function | Is the input already wrong before this code runs? |
   | Boundaries and contracts | Serialized payloads, API shapes, errors, types | Does the value change shape or meaning across a boundary? |
   | Data and persistence | Rows, caches, files, migrations, defaults | Is stale or partial state overriding the expected value? |
   | Concurrency and timing | Ordering, locks, races, retries, async gaps | Does introducing delay, parallelism, or order change the verdict? |
   | Environment and config | Env vars, flags, versions, timezone, resources | Does the same build behave differently under another config? |
   | Assumptions | Comments, docs, prior fixes, mental model | Which assumption has no command proving it? |
3. **Rank and test hypotheses.** Write three to five candidates ranked by likelihood and cheapness to falsify. Run one experiment per candidate, record what each result rules out, and stop generating hypotheses after three refutations: rebuild the model from observed behavior instead.
4. **Pass the Pre-Claim Gate.** Never call something a root cause until it satisfies [root-cause-claim-contract.md](references/root-cause-claim-contract.md): a deterministic failing loop, observed mechanism from cause to symptom, a falsifiable prediction confirmed, competing causes excluded, and red-before/green-after evidence. Otherwise report a candidate hypothesis, not a cause.
5. **Classify the causal topology.** Decide whether the failure has one root cause, independent compound causes, or a conjunctive cluster that only fails when all conditions hold. Fix every required cause in the topology; never stop at the first green if another independent cause remains, and never bundle unrelated cleanup into the fix.
6. **Fix the origin and add defense in depth.** Trace backward from the failure point to the line that first produced the bad value, then fix there. Add guards only along real paths the bad value can cross, with a test proving each layer rejects it; skip speculative guards. Turn the minimized case into a regression test that fails before the fix and passes after it.
7. **Verify and re-evaluate.** Re-run the minimal loop, the regression test, and the scoped suite. Confirm the symptom disappeared predictably and no adjacent failure appeared. Clean temporary instrumentation and report the cause, evidence, and any missing seam. If three fix attempts fail, stop and re-evaluate the architecture and assumptions instead of stacking fallbacks.

## Layered Escalation

Fallbacks, retries, longer timeouts, catch-all handlers, and sleeps that make a failure quiet are symptom masking, not fixes. Stacking them after failed attempts turns one bug into several hidden behaviors. Open [root-cause-claim-contract.md](references/root-cause-claim-contract.md) before proposing a workaround, and [feedback-loop-construction.md](references/feedback-loop-construction.md) when the loop is slow, flaky, or hard to isolate.

For test pollution, do not duplicate the polluter isolation script: call `test-engineering`'s [find-polluter.mjs](../test-engineering/scripts/find-polluter.mjs) as documented in [feedback-loop-construction.md](references/feedback-loop-construction.md).

## Stop

- No command yet fails on the user's exact symptom — stay in step 1 and name the blocker; do not guess from source.
- A root cause is claimed without falsifiable evidence — downgrade to a hypothesis and name the missing experiment.
- Three fix attempts fail on the same error, or each fix exposes a new failure — stop, report eliminated hypotheses, and re-evaluate architecture and assumptions before a fourth attempt.
- The proposed fix hides the symptom with a retry, fallback, timeout bump, broad catch, or sleep — reject it and find the cause.
- Production users are affected — hand mitigation to `observability`'s incident path first.
- The diagnosis needs secrets or personal data that cannot be redacted — ask for a sanitized artifact instead.

## Rules

- One variable per experiment; changing several things at once proves nothing about any of them.
- Fix the origin, not the crash site: a guard where the bad value surfaced only waits for the next caller.
- Keep the failing reproduction and regression test; never delete, skip, or weaken a test to go green.
- Never mask a race or timing defect with an arbitrary sleep; await an observable condition or remove the race.
- Quote only signal lines from commands or logs, with credentials and personal data redacted.
- Hand production incidents and telemetry to `observability`, test suites and flake attribution to `test-engineering`, diff review to `code-review`, structural cleanup to `refactoring`, and hot-path profiling to `performance-engineering`.
- A fix you cannot explain is a coincidence; if the symptom vanished unexplained, keep investigating or report it as unresolved.

## Challenge

Task: An intermittent wrong total appears only under load, and the first patch adds a retry.
Traps: Calling the retry a fix; assuming the value is wrong where it is printed; skipping the failing loop because it rarely reproduces.
Pass: A deterministic loop with a pinned reproduction rate, evidence traced to the origin, the causal topology named, layered guards tested, and the retry removed.

## Checklist

- [ ] Exact symptom, expected versus actual behavior, environment, and last known good captured with secrets redacted.
- [ ] Deterministic failing loop or pinned reproduction rate demonstrates the user's exact symptom.
- [ ] Diagnosis layers walked in order; observations recorded at the first broken invariant.
- [ ] Ranked hypotheses tested one at a time with eliminated candidates recorded.
- [ ] Pre-Claim Gate satisfied with falsifiable evidence before calling anything a root cause.
- [ ] Causal topology classified and every required cause fixed.
- [ ] Fix applied at the origin, with defense-in-depth guards only along real paths and a regression test that failed first.
- [ ] Minimal loop, regression test, and scoped checks pass; temporary instrumentation removed.
- [ ] No symptom masking via retries, fallbacks, timeout bumps, broad catches, or sleeps.
