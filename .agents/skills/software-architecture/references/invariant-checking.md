# Invariant Checking

Open when a design promises ordering, uniqueness, or safety under concurrency or failure, and tests alone cannot show it holds.

## Contents

- Preflight
- Pick the Promise
- Pick the Tool
- Prove the Check Can Fail
- Replay the Counterexample
- Stop
- Rules
- Checklist

## Preflight

```bash
rg -n "invariant|exactly once|at most once|never|always" docs src -g '!*.lock' | head -20
which tlc java 2>/dev/null; which lean 2>/dev/null
```

```powershell
rg -n "invariant|exactly once|at most once|never|always" docs src -g '!*.lock' | Select-Object -First 20
Get-Command java, lean -ErrorAction SilentlyContinue
```

Find the sentences in code and docs that promise something. Those promises, not the whole system, are what you model.

## Pick the Promise

Choose the one whose violation costs the most: lost money, corrupted data, duplicated side effects, a stuck queue. Model that promise and leave the rest.

## Pick the Tool

| Question | Cheapest tool |
|---|---|
| Can these events interleave into a bad state? | model checker over a small state machine |
| Does this function satisfy a precise property for all inputs? | property tests first, then a proof assistant if the stakes justify it |
| Does the schema forbid illegal states? | types and constraints in the database |

Start with the cheapest tool that can answer. Reach for a model checker for ordering questions; a proof assistant is for properties that must hold for every input.

For **autosave, retries, or sync**, use TLA+ for ordering problems with this prompt:
> Model the sync logic in TLA+. State the invariants in English. Reproduce each counterexample in the actual implementation, and only then fix it.
Use Lean for properties over all inputs: a combo multiplier is never above 10, or a refund is never more than the charge. With either, you are testing a model of your code, so it can be wrong: read the rules and demand the repro.

## Prove the Check Can Fail

A property that has never failed proves nothing.

1. Write each property as a hard invariant. Never weaken one to make a run pass.
2. Break the model on purpose, in a scratch copy, in the way the property is meant to prevent.
3. Confirm the checker reports a violation. If it stays green, the property is not checking what you think.
4. Keep a short record of which promises are modeled and which commit the model matches.

## Replay the Counterexample

A checker's shortest failing trace is a bug report.

1. Take the minimal trace and turn each step into a call or event against the real code.
2. If the real code reproduces the failure, fix it and keep the trace as a regression test.
3. If it does not, the model diverges from the code; fix the model.

## Stop

- The model grows past one screen: narrow the promise.
- Every property passes on the first run: break one on purpose before trusting any.

## Rules

- Model promises, not systems.
- Invariants are never weakened to turn a run green.
- A trace that cannot be replayed against real code does not count as a finding.

## Checklist

- [ ] One high-cost promise chosen and named
- [ ] Cheapest sufficient tool used
- [ ] Each property fails on a deliberately broken variant
- [ ] Counterexample replayed against the real code
- [ ] Model-to-commit record kept

**Sources:** [Addy Osmani on X](https://x.com/addyosmani/status/2132737146096353512).
