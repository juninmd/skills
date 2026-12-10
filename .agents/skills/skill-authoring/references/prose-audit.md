# Agent-Facing Prose Audit

Source: [@poteto’s warning about unstructured text](https://x.com/poteto/status/2128593148456898836) and [audit-and-ablation prompt](https://x.com/poteto/status/2128595523787431957).

Treat prose as a hypothesis to test, not an asset to preserve. Choose the lightest enforcement mechanism with [automation-candidates.md](automation-candidates.md); [skill-evals.md](skill-evals.md) owns general behavioral and trigger trials. This procedure adds the prose-specific inventory, three-arm ablation, and leak audit.

## Inventory and Classify

Run from the repository root. The full TSV survives outside the repo; the preview is only for inspection.

```bash
OUT="${TMPDIR:-/tmp}/agent-prose-inventory.tsv"
git ls-files -z --cached --others --exclude-standard |
  while IFS= read -r -d '' f; do
    case "$f" in
      AGENTS.md|CLAUDE.md|GEMINI.md|.cursorrules|*/AGENTS.md|*/CLAUDE.md|*/GEMINI.md|\
      .agents/*.md|.claude/*.md|.cursor/*.md|docs/*.md|specs/*.md|\
      *ARCHITECTURE*.md|*architecture*.md|*SPEC*.md|*spec*.md)
        printf '%8d\t%s\n' "$(wc -c < "$f")" "$f" ;;
    esac
  done | sort -nr > "$OUT"
head -n 20 "$OUT"
```

Extend the path list for host-specific rules. Classify **each claim**, not each file; one file can need all three dispositions.

| Class | Evidence required | Disposition |
|---|---|---|
| Restates code or types | The code, schema, file tree, or generated docs already answer it | Delete the prose; keep the authoritative source |
| Mechanically enforceable | A violating fixture can produce a deterministic failure | Convert to a lint, type, test, compiler check, or hook; prove it fails on the fixture, wire it into CI, then delete the prose |
| Irreducible judgment | No deterministic check can decide the right action | Keep only a concise, context-specific rule; delete generic advice |

Enforce before deleting. A check documented but not run is not enforcement. Turn recurring failures into tests or lints rather than replacement prose.

## Preregister the Ablation

Pick one or two representative real tasks with objective rubrics and stress tests. Freeze the tasks, base revision, judge, probes, and prune rule **before** the first run.

| Condition | Text under test |
|---|---|
| A | Full current instructions and skills |
| B | Domain-only instructions and skills for the selected tasks |
| C | Minimal root instructions only; zero skills or extra docs |

Example prune rule: `For each task, take the median of 3 total scores; average task medians for each condition. Drop the larger text set unless it beats the next smaller set by at least 2 points. Ties and deficits drop the larger set.`

Prepare clean condition commits that differ **only** in that text. Keep model, harness, tools, task prompt, base code, permissions, and spend limits identical. Run three fresh isolated replicates per condition per task, with no shared session or writable state.

## Audit and Grade

1. Save transcripts, diffs, built artifacts, automated probe results, and cost for every replicate.
2. For the leak audit, distinguish text automatically present in context from files actually opened and skills actually invoked. List docs and skills never opened; do not confuse mere presence with an observed read.
3. Run probe tests against each candidate artifact in a pristine environment. Keep probes independent of candidate-written graders.
4. Randomize candidate labels and strip branch names, SHAs, condition names, transcripts, and agent notes. Give a separate judge model only the task, rubric, blinded diff, and built artifacts. Calibrate it on a few hand-labeled examples.
5. Apply the frozen prune rule. Report where extra text helped, hurt, or changed nothing, plus every failing probe and unopened file.
6. Delete text that fails the rule. Unopened in two tasks is a routing observation, not evidence to delete unrelated domain skills.

## Scorecard Template

| Task | Condition | Replicate scores (probe + judge) | Task median | Probe median | Judge median | Mean cost | Unopened text |
|---|---|---|---|---|---|---|---|
| `<task>` | A | `<a1> / <a2> / <a3>` | `<median>` | `<median>` | `<median>` | `<cost>` | `<files or none>` |
| `<task>` | B | `<b1> / <b2> / <b3>` | `<median>` | `<median>` | `<median>` | `<cost>` | `<files or none>` |
| `<task>` | C | `<c1> / <c2> / <c3>` | `<median>` | `<median>` | `<median>` | `<cost>` | `<files or none>` |

Record totals, pairwise deltas, the kept condition, and prune actions below the table. A worked repository example lives in [PREREGISTRATION.md](../../../ablation/PREREGISTRATION.md) and [RESULTS.md](../../../ablation/RESULTS.md).

## Stop

- Fewer than three isolated replicates, non-blind grading, or condition commits differing in code: the comparison supports no prune claim.
- Probes saturate near their ceiling: add discriminating stress cases before interpreting small score deltas.
- Traces or artifacts are missing: mark the result unreviewed; do not fill gaps with a plausible narrative.
