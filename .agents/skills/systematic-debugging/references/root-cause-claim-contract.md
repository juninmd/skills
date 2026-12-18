# Root-Cause Claim Contract

Use this contract before writing "root cause" in a response, commit, or incident note. A plausible story is a hypothesis; a root cause is a claim backed by evidence that could have failed.

## Evidence Required Before Claiming a Cause

| Requirement | Evidence that satisfies it | What does not count |
|---|---|---|
| Reproducible failure | One command, already run, fails on the user's exact symptom | Reading code and spotting a suspicious line |
| Observed mechanism | Traced values or events showing how the cause produces the symptom | A theory that fits the stack trace |
| Falsifiable prediction | A stated change that should make the symptom vanish, then observed | A fix that also changes unrelated behavior |
| Competing causes excluded | Recorded experiments ruling out the other ranked candidates | Never testing the second candidate |
| Red before, green after | Same command fails before the fix and passes after it | A test added after the change that never failed |
| Explanation of all symptoms | Every observed signal and timing traces to the same cause or a named independent cause | Fixing one symptom while another remains unexplained |

If any row is missing, report a **candidate cause with the next experiment**, not a root cause.

## Causal Topology

Classify what kind of failure you are fixing before choosing the repair.

| Topology | Shape | Required response |
|---|---|---|
| Single root | One defect produces every observed symptom | Fix that origin, add one regression test, verify adjacent paths |
| Independent compound | Two or more unrelated defects each produce a symptom or failure | Fix each cause separately; a green run on one does not clear the other |
| Conjunctive cluster | Multiple conditions together produce the failure; removing any one prevents it | Name every required condition, fix each unsafe condition along a real path, and test the combined scenario |
| Symptom plus cause | A real defect triggers a downstream crash whose guard is also missing | Fix the origin first, then add the downstream guard only if the value can reach it another way |

Do not flatten a compound or conjunctive failure into "the" root cause. Do not widen a single-root fix into unrelated cleanup.

## Anti-Disguise Check

Before proposing a workaround, check whether it removes the cause or only hides the signal.

| Proposed action | Disguise when | Acceptable when |
|---|---|---|
| Add retry | The failure is deterministic or masking a race | A documented transient dependency with bounded retries, jitter, and a test for the retry policy |
| Add fallback value | It hides invalid input or a broken contract | The contract defines a safe degraded value and the path is observable |
| Raise timeout | The work is slow for an unexplained reason | Measured load proves the timeout was mis-sized and the new bound is justified |
| Catch and log | The error is swallowed and the operation reports success | The caller handles the failure explicitly and returns a defined outcome |
| Add sleep | It guesses at async completion | Never; wait on an observable condition with a deadline |
| Add null guard | It silences the crash while the bad value still spreads | The value legitimately may be absent and every producer honors the contract |

Reject the workaround and return to the diagnosis layers if the check fails.

## After Three Failed Fix Attempts

Stop. Report the reproduced behavior, each attempt with its observed result, and the eliminated candidates. Re-evaluate the architecture, boundary, or assumption that the failures share before a fourth attempt. A fourth patch on the same model turns one bug into stacked workarounds.

A fix that makes a symptom disappear without an explanation is not a cause; keep the status unresolved or the investigation open.
