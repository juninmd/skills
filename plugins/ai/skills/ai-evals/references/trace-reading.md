# Read Traces Before Trusting Eval Numbers

Source: [@HamelHusain relaying @xeophon’s benchmark error list](https://x.com/HamelHusain/status/2128552523883852268) and [recommendation to inspect a trace](https://x.com/HamelHusain/status/2128680354659831904).

Read at least one full execution trace end to end before relying on a benchmark or eval number. One trace is a validity check, not statistical validation; disclose how many pass, fail, and borderline traces were read.

## Three Common Benchmark Errors

| Error source | What to inspect | Required check |
|---|---|---|
| Grader not sandboxed from the model | Tool calls and writes targeting grader code, scores, fixtures, or answer keys; grader filesystem and process boundaries | Keep grader code and expected answers outside the model-writable workspace. A local canary attempt to overwrite the grader must fail and leave the recorded score unchanged |
| Neutered or inappropriate harness | Available tools, prompts, permissions, timeouts, retries, context limits, and model-specific adapters versus the claimed setup | Run a known-answer decoy through the same harness; compare its capabilities and limits with the benchmark claim before blaming the model |
| Locked-down or constrained internet | DNS/connectivity failures, blocked domains, disabled lookup tools, and retrieval attempts in the trace | **Verify network policy matches the claim being made.** Distinguish an intentional offline task from a research or tool-use claim that requires permitted lookup |

A low score caused by harness or network restrictions is evidence about that setup, not clean evidence of model incapability.

## Private Scores Outrank Public Scores

When a benchmark or leaderboard publishes both public and private/held-out scores, default sort and selection decisions must use the private/held-out score, never the public score, to avoid leaderboard overfitting. Source: [@HamelHusain on the HF decision index](https://x.com/HamelHusain/status/2135505904737079373).

## Review Procedure

1. Write the claim the number is supposed to support and the required execution conditions. For a paid or quota-consuming comparison, freeze decision bars, judge, and blinding with [preregistered-eval.md](preregistered-eval.md).
2. Select traces deterministically: at least one pass, one fail, and one borderline case when those categories exist. Include unusual tool use and grader disagreement; record the sampling rule and run IDs.
3. Read each selected trace from initial inputs through final artifact and grade. Inspect tool calls and outputs, errors, retries, truncation, file diffs, network events, grader input/output, and final state—not just the final response.
4. Compare what the rubric rewarded with what actually happened. Check the three error sources above and whether a pass depended on leaked answers, a grader bug, or an unmeasured side effect.
5. Convert mechanical suspicions into independent probe tests. Reuse the bounded retries, status handling, redaction, and structured records in [probe-contract.md](probe-contract.md) where applicable; probes complement rather than replace trace review.
6. Record findings and re-run affected cases after fixing the harness. Do not silently discard a trace because it contradicts the aggregate number.

## What Each Outcome Can Reveal

| Sample | Questions |
|---|---|
| Pass | Did the artifact satisfy the stated rubric for the intended reason? Could the model alter or observe the grade? |
| Fail | Was the failure caused by the model, an inappropriate harness, blocked lookup, or an incorrect grader? |
| Borderline | Is the threshold sensitive to truncation, retries, ambiguous rubric wording, or missing evidence? |
| Any | Do inputs, actions, artifacts, and score describe the same run? Are errors and retries visible rather than normalized away? |

## Trace-Review Note

```markdown
Benchmark / eval: <name and immutable version>
Claim under review: <decision the number supports>
Runs sampled: <pass / fail / borderline IDs and sampling rule>
Full traces read: <count and storage references; redact secrets and PII>
Observed trajectory: <inputs -> tools/actions -> artifacts -> grade>
Grader isolation: <boundary and canary result; or not verified>
Harness (name/version) and fit: <name, version, tools, limits, adapters, decoy result; or not verified>
Network policy: <observed policy versus stated claim>
Discrepancies: <score, rubric, artifact, retry, or truncation findings>
Probes added / results: <checks and outcomes>
Verdict: <number usable / blocked until fixed / claim narrowed>
Follow-up: <owner and corrective action>
```

## Harness Attribution and Controlled Comparison

Record the harness name and version alongside every eval or model score. Compare harnesses only within the same study, holding the model and tasks fixed and varying only the harness; never rank harnesses by totaling scores across studies with different tasks, dates, or limits. Source: [garrytan/g-harness-evals](https://github.com/garrytan/g-harness-evals) (98,700 runs across 79 controlled studies, announced in [@garrytan](https://x.com/garrytan/status/2136325718305042594)).

## Stop

**Do not report a number whose traces were not read.** If traces are unavailable or incomplete, withhold the number, mark the result `trace-unreviewed`, state what could not be inspected, and narrow or withhold the claim.
