# Optimization Fleet

Run a quantitative optimization campaign as a fleet: parallel workers on
isolated branches, one shared verified best, and a clean-room evaluator that
owns the score. The measurement method, including the contract, yardstick
fidelity, and anti-gaming checks, is
[optimization-campaign](../../performance-engineering/references/optimization-campaign.md).

Use the fleet only when a true benchmark is the bottleneck: a candidate costs
minutes to hours, so most edits must be screened by a proxy and only milestones
get a true evaluation. For generic fan-out without a metric or a trust boundary,
use [parallel-subagents](parallel-subagents.md). For a single agent iterating
when Verify is cheap, use
[metric-loop](../../performance-engineering/references/metric-loop.md).

## Contents

- Roles
- Orchestrator Duties
- Model Economics
- Worktrees
- Contract and Ledger
- Evaluator Script
- Victory Auditor
- Checklist
- Sources

## Roles

Authority is separated so no worker can grade itself or declare victory.

| Role | Writes source? | May declare victory? | Job |
|---|---|---|---|
| Router / Sentinel | no | no | record the contract and allowlist, measure the untouched baseline and noise floor, stay available for steering |
| Orchestrator | no | no | dedup search, brief workers, cross-seed confirmed wins, spawn a Combiner, retire stalled slots |
| Worker | yes, own branch | no | profile, build the yardstick, run the inner loop, submit milestones to the Evaluator |
| Combiner | yes, own branch | no | merge complementary confirmed wins into one patch for evaluation |
| Critic | no | no | read-only probes: can the yardstick be fooled? correctness-cheat and dominance checks |
| Analyst | no | no | read-only plateau and blind-spot diagnosis; returns steering directives to the Orchestrator |
| Evaluator | no source; ledger only | no | clean-room apply, audit, tests, canonical benchmark, append the ledger row |
| Victory Auditor | no | yes | final independent rerun against every original constraint |

The Evaluator and Victory Auditor form the trust boundary. Workers may change
source; they may never write the ledger or announce a win.

## Orchestrator Duties

The Orchestrator is a scheduler, not an editor. It never changes a source file.

- Deduplicate: two workers on the same hotspot need a stated reason, such as two competing algorithms. Otherwise reassign one.
- Brief with discoveries: every worker gets the current fleet findings, the frozen allowlist, and the true-benchmark cost.
- Cross-seed the verified best: a new or reset worker starts from the latest confirmed win, not the original baseline. Keep the seed commit in the brief.
- Spawn a Combiner when two confirmed wins are complementary: disjoint files or composable changes. The Combiner's patch is graded by the Evaluator, never merged on faith.
- Retire stalled or redundant slots, but protect a worker that is mid-rewrite or mid-evaluation; a killed evaluation wastes the expensive step.
- Keep the fleet small enough to brief. Three well-directed workers beat ten sharing one hotspot.

## Model Economics

Reported numbers from five DeepSeek-V4 TPU kernel campaigns: a faster, cheaper
model (Hydrogen) reached 2.10x geometric-mean speedup against 1.97x for a
stronger long-horizon model (Carbon). Hydrogen used 163,797 LLM calls against
33,195 (nearly 5x) and 202.1M output tokens against 59.6M (3.39x). Estimated API
cost was $8,826 against $12,305.

The cost gap was partly cache hit rate: 85.7% against 48.4%. The article notes
uncached input is priced at 20x a cached read, and that equalizing Carbon's hit
rate to 85.7% would drop its cost to roughly $5,016. A cheaper, faster model
with more search volume, guided by fast yardsticks and strict clean-room gates,
matched or beat the stronger model at a similar budget.

For this catalog: run Workers on a cheap fast model (opencode with DeepSeek V4.1
Flash, `opencode-go/deepseek-v4.1-flash`) and keep the Evaluator and Auditor
gates mechanical and strict. Do not promise those speedups for another codebase.
Keep prompts cache-friendly: stable system text, allowlist, and contract first,
append-only ledger and changing milestones last.

## Worktrees

One worktree per worker, branches named for the slot. Paths follow the catalog
standard in `git-workflow`: `.worktrees/<slug>` at the repository root, and that
directory stays gitignored. The ledger still lives outside every worktree
(`/tmp/opt-campaign/ledger.tsv`) so workers cannot write it.

```bash
git worktree add .worktrees/worker-a -b opt/worker-a HEAD
git worktree add .worktrees/worker-b -b opt/worker-b HEAD
git worktree list
git worktree remove .worktrees/worker-a
git worktree prune
```

Replace `HEAD` with the contract's baseline ref when the campaign did not start
from the current checkout. A worker's done command runs inside its own worktree.
Remove a worktree only after its branch is merged or retired; prune stale entries
after a crash.

## Contract and Ledger

The Router writes the contract once and measures the baseline before spawning.
Keep both in a session directory outside every worker worktree:

```bash
mkdir -p /tmp/opt-campaign
cat > /tmp/opt-campaign/contract.env <<'EOF'
BASELINE_REF=main
BASELINE_MEDIAN=41.7
NOISE_FLOOR=0.6
DIRECTION=lower
BENCH_CMD="./bench/run.sh"
TEST_CMD="pytest -q tests/"
ALLOWED="src/hotpath.py"
EOF
```

The ledger is append-only, lives at `/tmp/opt-campaign/ledger.tsv`, and is
written only by the Evaluator script. Workers cannot write it.

| Column | Example |
|---|---|
| timestamp | `2026-12-05T14:03:11Z` |
| candidate | `opt/worker-a` |
| sha | `4f2c1ab` |
| allowlisted paths | `src/hotpath.py` |
| yardstick score | `1.07` |
| true median | `38.9` |
| tests | `pass` |
| verdict | `baseline`, `promote`, `hold`, or `reject` |
| notes | `clean-room; noise floor 0.6` |

## Evaluator Script

The script takes a candidate branch and an optional yardstick score. It rebuilds
a pristine baseline in a throwaway directory, applies only the allowlisted diff,
prints a starting audit grep, runs tests and the canonical benchmark, and always
appends one ledger row — including when tests or the benchmark fail — then exits
non-zero on those failures. The baseline ref itself is recorded as `baseline`,
not as a promotion.

```bash
#!/usr/bin/env bash
set -euo pipefail

candidate=${1:?usage: evaluate.sh <branch> [yardstick-score]}
yardstick=${2:-NA}
session=/tmp/opt-campaign
root=$(git rev-parse --show-toplevel)

[ -f "$session/contract.env" ] || { echo "missing $session/contract.env" >&2; exit 2; }
# shellcheck source=/dev/null
. "$session/contract.env"
baseline=${BASELINE_REF:-main}

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

git -C "$root" archive "$baseline" | tar -x -C "$scratch"
git -C "$root" diff --binary "$baseline" "$candidate" -- $ALLOWED > "$scratch/candidate.patch"
if [ -s "$scratch/candidate.patch" ]; then
  if grep -qE '^\+.*(skip|xfail|tolerance|time\.clock|time\.perf_counter|getenv)' "$scratch/candidate.patch"; then
    echo "audit: suspicious added line in candidate.patch; inspect before accepting" >&2
  fi
  (cd "$scratch" && git apply --whitespace=nowarn candidate.patch)
fi

tests=fail
if (cd "$scratch" && bash -c "$TEST_CMD"); then
  tests=pass
fi

median=NA
verdict=reject
if [ "$tests" = pass ]; then
  times=""
  if times=$(
    for run in 1 2 3 4 5; do
      out=$(cd "$scratch" && bash -c "$BENCH_CMD") || exit 1
      printf '%s\n' "$out" | tail -1
    done
  ); then
    median=$(printf '%s\n' "$times" | sort -n | sed -n '3p')
    if [ "$candidate" = "$baseline" ]; then
      verdict=baseline
    elif [ "$DIRECTION" = lower ]; then
      awk -v m="$median" -v b="$BASELINE_MEDIAN" -v n="$NOISE_FLOOR" 'BEGIN{exit !(m < b - n)}' && verdict=promote || verdict=hold
    else
      awk -v m="$median" -v b="$BASELINE_MEDIAN" -v n="$NOISE_FLOOR" 'BEGIN{exit !(m > b + n)}' && verdict=promote || verdict=hold
    fi
  fi
fi

printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
  "$(date -u +%FT%TZ)" "$candidate" "$(git -C "$root" rev-parse --short "$candidate")" \
  "$ALLOWED" "$yardstick" "$median" "$tests" "$verdict" "clean-room" \
  >> "$session/ledger.tsv"
echo "median true score: $median tests: $tests verdict: $verdict"
[ "$verdict" = baseline ] || [ "$verdict" = promote ] || [ "$verdict" = hold ]
```

The grep is a starting smell test, not a proof: it cannot see a lookup table
hidden in another file, a silently changed fixture, or a benchmark that was
never run. The audit checklist in the campaign reference still needs a reader,
and the Auditor reruns everything from scratch.

## Victory Auditor

When the Orchestrator stops the campaign, the Auditor ignores worker claims and
re-reads the full ledger. It re-applies the published diff to a pristine
baseline, checks it against every original constraint and anti-gaming rule, and
re-executes the complete test and benchmark commands. One failure rejects the
result and resumes the campaign; no partial credit for a branch that only looked
fast.

## Checklist

- [ ] Fleet used only because the true benchmark is the bottleneck, not because parallelism is familiar.
- [ ] Every role has one authority: workers write branches, the Evaluator writes the ledger, the Auditor declares victory.
- [ ] Orchestrator briefs carry the verified best commit, the allowlist, and the current discoveries.
- [ ] Each worker has its own worktree and branch; stale worktrees pruned after merge or retirement.
- [ ] Ledger lives outside every worktree and only the Evaluator appends to it.
- [ ] Combiner output and every promoted win have a clean-room ledger row.
- [ ] Auditor reran tests and the canonical benchmark from scratch before the final report.

## Sources

- The Antigravity & Google Research Team, "Autonomous Codebase Optimization
  with Antigravity & Gemini", 3 Dec 2026,
  https://antigravity.google/blog/autonomous-codebase-optimization-with-teamwork/
  (method also reported under the DuoDiscover research).
