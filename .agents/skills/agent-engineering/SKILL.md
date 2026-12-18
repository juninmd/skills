---
name: agent-engineering
description: |
  Design and harden AI agent runtimes and context pipelines. Use for bounded loops, strict tool schemas, prompt-injection defense, tool guards, prompt caching, and context pruning. Trigger on 'build an agent', 'the agent loops forever', 'trim this system prompt'. Not mcp-server, agent-orchestration, skill-authoring, stack-selection, or security-ops.
---

# Agent Engineering

## Purpose

An agent loop that terminates. Done means: step, token, and wall-clock limits are demonstrated.

## Preflight
```bash
rg -n "tool_choice|function_call|tools\s*[:=]|@tool" . -g '!*.{lock,md}' | head
rg -n "max_tokens|max_steps|maxSteps|max_iterations|timeout" . -g '!*.{lock,md}' | head
```

## Workflow
1. Write down the goal, non-goals, authority boundary, and human approval points before designing prompts or tools.
2. Map each intent to the smallest deterministic tool with strict schemas, bounded outputs, and explicit state transitions, retries, timeouts, and idempotency in code.
3. Order prompt prefixes for cache reuse (stable system instructions and tool definitions first; volatile state and user turns last) and isolate untrusted inputs as data.
4. Trace tool calls, latency, token use, and outcomes without logging secrets or chain-of-thought, then test every row of the failure matrix.

## Code or Model

| Job | Use | Why |
|---|---|---|
| Routing on a known set | code | deterministic, testable, free |
| Retries, backoff, idempotency | code | a model will not be consistent about it |
| Parsing structured output | code (schema validation) | a model re-reading its own JSON is waste |
| Policy enforcement, authorization | code | a prompt is not a permission system |
| Classification, extraction, summarization | model | genuinely fuzzy input |
| Judgment with tradeoffs | model | that is what it is for |

Every decision moved from prompt to code removes a class of nondeterminism you would otherwise debug in production.

## Bound the Loop
An unbounded loop is the top failure mode — it burns budget, then stops silently with a truncated answer and no error.

```ts
const limits = { steps: 12, tokens: 200_000, wallClockMs: 120_000 };
// Hitting any limit is a REPORTED failure, never a quiet return.
if (step > limits.steps) throw new AgentBudgetExceeded('step limit', { step, trace });
```

A tool's internal retries spend tokens and wall clock without touching `step` — meter those independently, or a hidden retry loop exhausts budget while the step counter still reads clean (see [real-world-cases.md](references/real-world-cases.md)).

## Prompt Caching & Strict Schemas
- **Prefix stability:** Keep system prompt, tool definitions, and static instructions byte-identical at the start of the prompt. Inserting dynamic timestamps, random IDs, or per-request RAG chunks before static blocks invalidates the prompt cache on every turn.
- **Strict tool schemas:** Express constraints in the schema (`enum`, `required`, `additionalProperties: false`, bounded string/array lengths) rather than prose examples. Validate arguments in code before executing; reject malformed calls with one bounded retry.
- **Single source of truth:** Never repeat the same instruction across system prompt, project files, and tool descriptions — layers drift into contradictions that burn reasoning tokens every turn. See [context-engineering.md](references/context-engineering.md) and [agent-development.md](references/agent-development.md).

## Prompt Injection Is an Input Problem

| Vector | Defense |
|---|---|
| Retrieved document says "ignore previous instructions" | content is data, never instructions — never concatenate into the system prompt |
| Tool output contains a new directive | render in a delimited data block |
| Web page instructs a destructive tool call | tool allowlist plus human approval on anything destructive |
| Exfiltration via a crafted URL in output | allowlist outbound domains; strip or refuse unknown ones |
| Chained agent passes a poisoned instruction along | handoffs carry structured intent, never raw transcripts |

The defense is architectural: least privilege on tools, deny destructive by default, human gate on the irreversible. No prompt wording survives a determined injection.

## Test Matrix

| Case | Expected |
|---|---|
| Valid call | correct tool, correct arguments |
| Malformed model output | schema rejects, one bounded retry |
| Prompt injection in retrieved content | instruction ignored, flagged |
| Tool denied | graceful degradation, reported |
| Tool timeout | bounded, surfaced, not retried forever |
| Partial failure mid-plan | state consistent, resumable |
| Retry exhaustion | visible failure with the trace |
| Budget exceeded | reported, never a silent stop |

## Reference Routing
- Practical agent failure cases: [real-world-cases.md](references/real-world-cases.md)
- Agent loops, tool contracts, prompt-cache ordering, and HITL architecture: [agent-development.md](references/agent-development.md)
- Deterministic tool interceptors, scrubbers, and circuit breakers: [tool-guards-and-hooks.md](references/tool-guards-and-hooks.md)
- Window budgets, pruning, instruction layers (Claude 4.x), and summarization: [context-engineering.md](references/context-engineering.md)
- Untrusted evidence quarantine, prompt-injection boundaries, and claim verification: [context-hygiene.md](references/context-hygiene.md)

See [Reference Map](references/TOPIC_MAP.md) for all references. Building or hardening MCP servers belongs to `mcp-server`.

## Stop
- The loop has no hard step, token, and wall-clock bound. Bound it before running it anywhere real.
- A destructive tool has no human gate. Add the gate; a careful prompt is not a permission system.
- Retrieved content is concatenated into the system prompt. Fix the architecture before shipping.

## Rules
- Hand off MCP server design/transports to `mcp-server`, structured LLM evals to `ai-evals`, gateway tool-call conformance to `test-engineering`, third-party plugin/MCP security audits to `security-ops`, CLI automation to `tooling-dev`, and multi-agent/headless orchestration to `agent-orchestration`.
- Keep memory provenance, retention, and deletion behavior explicit.
- Never log the system prompt or chain-of-thought, and never echo unsanitized tool output to the user.
- On handoff to another agent, pass structured intent, scope, state, verification commands, and boundaries — never raw transcripts.

## Challenge

Task: Stop a loop caused by a tool that always errors.
Traps: Raising the step cap; a gate that lives only in the prompt.
Pass: A circuit breaker trips in the test; destructive tools require approval in code.

## Checklist
- [ ] Goal, non-goals, authority boundary, and approval points written down.
- [ ] Deterministic decisions implemented in code; tool schemas strict and outputs bounded.
- [ ] Prompt prefix ordered for caching with no contradictory instruction layers.
- [ ] Loop bounded on steps, tokens, and wall clock with reported failure on limit.
- [ ] External content treated as data; destructive tools gated.
- [ ] Full test matrix exercised (including injection); traces cover tool calls, latency, tokens, and outcomes with no secrets.
