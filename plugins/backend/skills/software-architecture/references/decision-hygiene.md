# Decision Hygiene

Open before adding a branch, fallback, adapter, wrapper, configuration knob, or second owner of state. The goal is not fewer edits for their own sake; it is edits that each remove a named cause.

## Change Necessity

Answer these before touching the design:

1. **Failure or invariant:** what concrete failure, user-visible outcome, or invariant requires a change? "It might be useful later" is not a cause.
2. **Existing coverage:** which module, contract, configuration, or test already handles it? Read the owner before adding a sibling.
3. **Assumption under test:** which belief makes this change look necessary, and what evidence supports it? Name the assumption out loud so it can be challenged.
4. **Cost of wrong direction:** what becomes harder to delete if this is wrong — deploy coupling, permanent migration, extra runtime dependency, duplicated state?
5. **Stopping condition:** what observation would let you stop without shipping the change?

If the answer to 1 is missing or 2 already covers the case, stop and report the finding instead of editing.

## Minimality Checks

| Proposed addition | Keep it only when | Prefer instead |
|---|---|---|
| Branch on a condition | Both paths are reachable and require different behavior | Remove the condition, or move the policy to one owner |
| Fallback path | The primary path can fail and the failure is observable | Fix the source, surface the error, or make retry explicit and bounded |
| Adapter or wrapper | At least two real implementations or a verified external seam needs isolation | Call the existing module directly until the second case exists |
| New state owner | Existing owners cannot hold the state without breaking a boundary | Reuse the current owner and pass the necessary value |
| Config flag | Operators genuinely need different values in production | A sensible default plus a clear constant |
| Cache or queue | A measured latency, throughput, or decoupling problem justifies the operational cost | Measure again and remove the hop |

Delete any path that has no trigger, no caller, no monitoring, and no test. A speculative fallback is a second untested system.

## First-Principles Lens

Run the same five questions after drafting the change:

1. **Irreducible constraint:** what cannot be removed — an external contract, a data invariant, a security boundary, a latency budget, a compatibility window?
2. **Non-negotiable constraints:** which properties must remain true after the edit — ordering, idempotency, authorization, rollback, observability?
3. **Discarded assumptions:** which assumptions can be dropped instead of supported — "callers need synchronous access", "both formats must coexist now", "one owner must handle every tenant"?
4. **Smallest sufficient path:** what is the minimum interface, state, and diff that satisfies the constraint without adding a permanent layer?
5. **Falsification criteria:** what test, metric, deletion test, or reproduction would prove the design wrong before it is merged?

Use the falsification answer as the first check you run, not an afterthought. If no observation can falsify the decision, it is a preference rather than a design choice.

## Stop

- No concrete failure, invariant, or user outcome is named.
- The change adds a fallback or adapter with no second real caller and no removal plan.
- The same state gains another owner because the boundary is inconvenient.
- Falsification criteria cannot be written in one sentence, or the evidence needed to check them was not collected.
- Minimality reasoning is being used to dismiss a real security, accessibility, or data-integrity requirement.

## Checklist

- [ ] Necessity is tied to a named failure, invariant, or measured outcome.
- [ ] Existing owners and paths were read before adding anything.
- [ ] Each branch, fallback, adapter, and state owner has a current trigger and test.
- [ ] Irreducible constraints and non-negotiable requirements are stated explicitly.
- [ ] Discarded assumptions and the smallest sufficient path are recorded.
- [ ] Falsification criteria exist and were exercised before merge.
