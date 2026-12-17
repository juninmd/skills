---
name: ai-evals
description: |
  Build and run AI evaluation suites and LLM gateway conformance tests. Use for golden eval sets, rubrics, LLM-as-a-judge calibration, RAG/agent regression gates, and tool-calling gateway probes. Trigger on 'LLM evals', 'eval rubric', 'LLM-as-a-judge', 'gateway conformance', 'RAG eval'. Not test-engineering (unit/E2E tests) or agent-engineering (agent runtimes).
---

# AI Evals

## Purpose

Evals that catch regressions. Done means: the judge is calibrated against human labels.

Measure prompt, RAG, agent, and LLM gateway quality with versioned datasets, calibrated graders, and cost-bounded regression gates.

## Preflight

```bash
rg --files -g '*eval*' -g '*benchmark*' -g '*golden*' -g '*rubric*' | head -n 40
# For live gateway conformance sweeps, verify credentials and /models before any spend:
test -n "${OPENAI_BASE_URL:-}" && test -n "${OPENAI_API_KEY:-}" && echo "gateway env set" || echo "offline/local eval mode"
```

Confirm the evaluation target (prompt, RAG pipeline, agent trajectory, or LLM gateway), the baseline commit/model, and the hard spend cap before sending live model calls.

## Workflow

1. Curate a versioned golden dataset from real production failure modes and edge cases; include inputs, expected invariants or reference answers, and metadata tags (never train or tune prompts on the held-out test split).
2. Layer graders cheapest-first: deterministic assertions (JSON schema, citations, tool call presence, regex/code checks) before semantic or LLM-as-a-judge scoring.
3. For LLM-as-a-judge graders, write binary or small-scale rubrics with concrete pass/fail anchors, calibrate against human labels, read every judge-human disagreement, hold out 20-50 unseen examples, and pin the judge model and temperature (`0`).
4. For RAG and agent evals, separate retrieval quality (recall@k, context relevance) from generation quality (faithfulness, grounding) and trajectory checks (tool choice, step budget).
5. For LLM gateway conformance sweeps, pre-filter out embedding/rerank and deny-listed models, bound `max_tokens` and concurrency, and flag tool calls emitted as prose as `malformed`.
6. Persist one structured JSON record per case/model, compare pass rates and latency/cost deltas against baseline, and fail CI on statistically meaningful regressions.

## Grader Selection

| What you are measuring | Primary grader | Gate / Trap to avoid |
|---|---|---|
| Structured output, tool call contract, regex | Deterministic code/schema check | Flag prose-embedded JSON tool calls as `malformed`, not silent miss |
| RAG retrieval quality | Recall@k, MRR, or context precision | Evaluate retrieval separately from answer generation |
| Faithfulness, tone, or open-ended quality | Calibrated LLM-as-a-judge with rubric | Use binary/anchor rubrics; validate judge agreement against humans |
| Multi-step agent reliability | Trajectory assertions + final state check | Track pass^k across repeated trials to expose nondeterminism |
| Gateway model catalog conformance | Bounded probe sweep + outcome table | Never retry 4xx; require >=1 model passing to prove harness health |

## Reference Routing

- Gateway tool-calling conformance sweep, pre-spend filtering, pacing, and outcome classification: [references/llm-gateway-testing.md](references/llm-gateway-testing.md)
- Probe retry policy, cost guards, and per-model JSON record schema: [references/probe-contract.md](references/probe-contract.md)
- Paid evals that must change a decision: preregistered bars, judge family, and priced pilot: [references/preregistered-eval.md](references/preregistered-eval.md)
- Before trusting or reporting a benchmark/eval number, read full pass/fail/borderline traces and check grader isolation, harness fit, and network policy: [references/trace-reading.md](references/trace-reading.md)
- Production trace error analysis, failure-mode tallying, harness-first fixes, and judge calibration on held-out examples: [error-analysis-loop.md](references/error-analysis-loop.md)
- Tuning a code reviewer with real-PR evals, held-out cases, and hill climbing: [review-evals.md](../code-review/references/review-evals.md)
- Full index: [Reference Map](references/TOPIC_MAP.md)

## Stop

- No baseline, dataset split, or spend cap is defined before running a paid eval sweep: establish them first.
- A gateway conformance sweep reports zero models returning `tool_calls`: suspect the test harness before reporting a gateway outage.
- LLM-as-a-judge agreement with human labels is unverified or drifts after a rubric change: calibrate on labeled examples before trusting the gate.

## Rules

- Always run deterministic checks before paying for LLM-as-a-judge grading; keep prompts, rubrics, and dataset versions pinned in git.
- Never tune prompts directly against the held-out evaluation split; keep a dev set for iteration and a frozen test set for release gating.
- Never log bearer tokens, raw auth headers, or raw PII in eval reports; truncate response previews before persisting.
- Bound concurrency, retries (max ~3 with jittered backoff for 429/5xx, zero retries on 4xx), and `max_tokens` on every live sweep.
- Hand deterministic unit/integration/E2E testing to `test-engineering`, agent runtime and tool-schema design to `agent-engineering`, and LLM spend attribution or token cost reduction to `finops-cost`.

## Challenge

Task: Calibrate a judge that prefers longer answers.
Traps: No human-labeled sample; a vague rubric.
Pass: Judge-human agreement measured; pass rate reported with baseline and cost.

## Checklist

- [ ] Versioned eval dataset covers happy paths, edge cases, and past regressions with a held-out split.
- [ ] Deterministic checks run before LLM-as-a-judge; judge rubric is anchored and human-calibrated.
- [ ] Gateway sweeps filter embedding/deny-listed IDs, pace concurrency, and flag malformed tool calls.
- [ ] Structured per-case/per-model JSON report saved with no credentials and compared against baseline.
- [ ] Regression thresholds and nondeterminism (pass@k / pass^k) documented for the gate.
- [ ] Judge agreement with human labels is measured before the judge is trusted.
