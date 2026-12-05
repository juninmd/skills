# Optimization Campaign

A method for a quantitative target whose true benchmark is far slower than
generating an edit: a TPU kernel suite that takes tens of minutes, a serving
benchmark near 1.5 hours per candidate, a CPU trace that runs for more than a
day. A standard agent loop then gets a handful of true evaluations and guesses
with the rest. The campaign spends most edits on a fast proxy, keeps the proxy
honest with rank statistics, and lets only a clean room produce the score.

When the true Verify runs in seconds, use [metric-loop](metric-loop.md): one
Goal/Scope/Metric/Verify/Guard loop, a true evaluation every iteration. Use this
campaign only when that loop would spend its budget waiting.

## Contents

- Optimization Contract
- Target and Yardstick Co-discovery
- Two-Loop Search
- Yardstick Fidelity: Noise-Filtered Kendall Tau
- Clean-Room Evaluation and Anti-Gaming
- Where It Paid Off
- Before Finishing
- Sources

## Optimization Contract

Write the contract before any edit. Everything below stays frozen for the
campaign unless the owner re-contracts it explicitly.

| Field | Written as |
|---|---|
| Metric and direction | e.g. median requests/s, higher-is-better; or median wall time, lower-is-better |
| True benchmark | one command that prints a number, reported as the median of repeated runs |
| Correctness guard | the test suite or checksum that must stay green for every candidate |
| Allowlisted paths | every file a worker may change; everything else frozen |
| Done threshold | the score that ends the campaign, stated with its units |
| Hard stop | budget, wall clock, or plateau; at least one is mandatory |
| Noise floor | the smallest true-score difference treated as real, measured on the untouched tree |

Measure the baseline before letting anyone touch code. Repeat the canonical
benchmark on the untouched tree at least five times, then keep the median and a
noise floor. Half the range is enough for a first cut; use median absolute
deviation when outliers are plausible. Report a later win only when it clears
that floor. Deeper statistics, independent processes, and instruction-count
gates: [measurement-methodology](measurement-methodology.md).

```bash
for run in 1 2 3 4 5; do
  ./bench/run.sh | tail -1
done | sort -n | awk '{score[NR]=$1} END {print "min", score[1], "median", score[int((NR+1)/2)], "max", score[NR], "floor", (score[NR]-score[1])/2}'
```

A small repeatable spread across those runs is the noise floor, not a failure.
If the spread is larger than the gain you hope to find, or two warmed-up identical
runs still disagree by more than a few percent, fix determinism (seed, warmup,
samples) before spending a worker on it.

## Target and Yardstick Co-discovery

A target is worth aggressive search only when both halves exist: a region with
score-weighted headroom and a fast proxy that ranks edits the way the true
benchmark does. Discover them together.

| Question | Evidence | Kill or keep |
|---|---|---|
| How much of the true score does this region carry? | profile share, cost per request, frame, or trace | below a few percent: pick another region |
| How much is reducible? | Amdahl bound, roofline headroom, instruction mix | no headroom: a faster bad algorithm is still bad |
| Can a proxy be built 20x to 50x faster? | reduced inputs, hot-loop harness, filtered test subset, static cost model | no proxy: the target cannot support a campaign |
| Does the proxy include correctness? | a local test or checksum in the same harness | timer only: reject it, Goodhart waits there |

The yardstick's absolute scale does not matter; its rank order does. A proxy 20x
to 50x faster screens out the unpromising majority before an expensive
evaluation; in the study it removed more than 80% of edits. Hand-written static
microbenchmarks do not scale and drift toward the proxy, so build one reusable
harness per target.

## Two-Loop Search

| Loop | Cost | Runs | Gate |
|---|---|---|---|
| Inner | seconds | yardstick plus a local correctness check on an isolated branch | keep only edits above local measurement noise; revert the rest |
| Outer | minutes to hours | clean-room true evaluation, milestones only | full test suite and canonical benchmark; append a ledger row |

Workers may try a different algorithm or memory layout, not only parameter
tweaks; a proxy can rank a class of edits only if that class is represented in
the search. The inner loop never dispatches the true benchmark. The outer loop
does not run on every edit: it runs when a worker has a milestone it believes
in, and it is dispatched to the Evaluator, never to the author.

## Yardstick Fidelity: Noise-Filtered Kendall Tau

After every true evaluation, pair the yardstick score with the confirmed true
score for the same candidate. Across candidates, drop every pair whose true
scores differ by no more than the benchmark's noise floor: timing jitter must
not create signal. On the resolved pairs, compute Kendall's tau-b. Score both lists in the
contract's direction, or negate lower-is-better values so a better candidate is
larger on both axes. Mixed directions invert tau.

| Result | Meaning | Action |
|---|---|---|
| tau >= 0.5 | the yardstick ranks candidates like the true benchmark | trust it; promote confirmed gains that clear the noise floor |
| tau < 0.5 | weak or inverted agreement | stop trusting its ranking; inspect the candidates |
| passes the yardstick, fails the real test suite | the yardstick lies about correctness | rebuild it; keep the branch and lessons |
| wrong candidate ranks first | rank inversion | rebuild it in place; do not discard the worker slot |

Drift is normal, not an exception: in the empirical study more than 40% of
initially valid yardsticks drifted as the code changed. Re-test after every true
evaluation instead of trusting yesterday's proxy.

```python
from itertools import combinations
from math import sqrt


def kendall_tau(yard, true, noise_floor):
    """Noise-filtered Kendall tau-b. Pairs inside the noise floor are unresolved."""
    concordant = discordant = yard_ties = 0
    for i, j in combinations(range(len(yard)), 2):
        dy = yard[i] - yard[j]
        dt = true[i] - true[j]
        if abs(dt) <= noise_floor:
            continue
        if dy == 0:
            yard_ties += 1
        elif (dy > 0) == (dt > 0):
            concordant += 1
        else:
            discordant += 1
    denominator = sqrt((concordant + discordant + yard_ties) * (concordant + discordant))
    if denominator == 0:
        return None
    return (concordant - discordant) / denominator


if __name__ == "__main__":
    yard = [1.02, 0.97, 1.11, 0.99, 1.08]
    true = [10.1, 9.8, 11.0, 9.9, 10.9]
    tau = kendall_tau(yard, true, noise_floor=0.15)
    print("insufficient pairs" if tau is None else f"tau-b = {tau:.3f}")
```

`None` means fewer than two resolved pairs; report that instead of a fake 1.0.
A yardstick tie stays in the tau-b denominator and is not counted as concordant.

## Clean-Room Evaluation and Anti-Gaming

The author never grades its own edit. Apply only the allowlisted diff to a
pristine checkout of the baseline branch.

1. Copy the allowlisted files; reject any hunk outside them.
2. Audit the diff for benchmark gaming before running it.
3. Run the full correctness suite, then the canonical benchmark; record the median of repeated runs.
4. Append one row to an append-only ledger outside every worker checkout. Workers cannot write it.

| Gaming smell | What to look for |
|---|---|
| input-keyed lookup | benchmark inputs mapped to precomputed outputs |
| timer manipulation | clock reads replaced, sleeps removed, timers patched |
| loosened tolerances | numeric epsilon or assertion thresholds widened |
| skipped tests | `skip`, `xfail`, deleted tests, narrowed selectors |
| goalpost edits | changes to Verify, Guard, Scope, or the benchmark harness |
| hardcoded score | expected timing or score returned instead of measured |

A ledger row carries timestamp, candidate id, branch/sha, allowlisted paths,
yardstick score, true median, tests pass, verdict, and notes. One row per
evaluation, appended by the Evaluator only.

When the campaign stops, the Victory Auditor ignores worker claims and re-reads
the full ledger timeline. It re-applies the published diff to a pristine
baseline, audits it against every original constraint and anti-gaming rule, and
re-executes the complete test and benchmark commands from scratch. Any failure
rejects the result and resumes the campaign.

## Where It Paid Off

In the reported campaigns, up to 2.69x on DeepSeek-V4 TPU kernels against the
existing Pallas reference (1.00x, written by performance engineers); a DPC4 CPU
prefetcher at +5.0% against the best human +3.5% and prior AI +3.8%, in 9.6 days
and 2,244 graded candidates instead of 40+ days and 12,000+; and Borg offline
replay candidates (not production-validated) including 55.1% fewer TPU
interruptions. Treat these as evidence that the method transfers, not as a
forecast for another codebase.

## Before Finishing

- [ ] Contract froze metric direction, true command, guard, allowlist, done threshold, and hard stop.
- [ ] Baseline median and noise floor measured on the untouched tree.
- [ ] Yardstick clears tau >= 0.5 against true scores and includes a correctness check.
- [ ] Every promotion has a clean-room ledger row with a median true score, not a proxy claim.
- [ ] Final Victory Auditor rerun passed from scratch against every original constraint.

## Sources

- The Antigravity & Google Research Team, "Autonomous Codebase Optimization
  with Antigravity & Gemini", 3 Dec 2026,
  https://antigravity.google/blog/autonomous-codebase-optimization-with-teamwork/
  (method also reported under the DuoDiscover research).
