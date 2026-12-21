# Engineering Guidelines Interview

Open when onboarding a repository or module that needs durable engineering rules, or when a team wants its conventions captured as enforceable guidance instead of folklore. The output is a short repository guide plus optional per-module `GUIDELINES.md` deltas.

## Contents

- Preflight
- The 15-Topic Interview
- Output Model
- Per-Module GUIDELINES.md
- Precedence
- Domain Criticality Levels
- Stop
- Rules
- Checklist

## Preflight

```bash
git ls-files '*GUIDELINES.md' AGENTS.md CLAUDE.md 2>/dev/null
rg -n 'critical|tier|slo|on-call|pii|payment' docs/ .github/ 2>/dev/null | head -30
```

Check existing instructions first. Do not ask what the code, CI, or committed docs already answer; propose the observed answer and ask only for confirmation or correction. In a headless session, record each unanswered topic as an assumption with a blocker instead of inventing policy.

## The 15-Topic Interview

Ask one topic at a time, attach a recommended answer derived from the repository, and record only decisions that differ from defaults or need emphasis.

| # | Topic | Question | Record as |
|---|---|---|---|
| 1 | Architecture and boundaries | Which modules own which behavior, and where may dependencies point? | Ownership map and forbidden imports |
| 2 | Domain language and naming | Which domain terms are canonical, and which names are banned? | Glossary and naming rule |
| 3 | Error handling | Which errors are expected, how are they typed, and what reaches the user? | Error taxonomy and boundary rule |
| 4 | Input validation and trust | Where is untrusted input validated, and what is the default for unknown fields? | Validation boundary and reject rule |
| 5 | Data and persistence | Who owns schema changes, transactions, and retention? | Migration and data-access rule |
| 6 | API and contracts | How are public interfaces versioned and how are breaking changes handled? | Compatibility rule |
| 7 | Concurrency and idempotency | Which operations may retry, and how are duplicates prevented? | Idempotency key and locking rule |
| 8 | Security and secrets | What is the trust boundary, and how are credentials and authorization checked? | Least-privilege and secret rule |
| 9 | Testing strategy | Which level owns which behavior, and what must every change test? | Test pyramid and regression rule |
| 10 | Observability | What is logged, measured, and alerted for a new path? | Log fields, metric, and alert expectation |
| 11 | Performance and limits | What latency, memory, or query budget applies to hot paths? | Measured budget and limit rule |
| 12 | Dependencies and supply chain | When may a dependency be added, and who reviews upgrades? | Addition and lockfile rule |
| 13 | Configuration and environments | Where do settings live, what is the default, and what is forbidden in code? | Config source and secret rule |
| 14 | Compatibility and deprecation | How long do old clients or data shapes live, and how are they removed? | Deprecation window and removal rule |
| 15 | Delivery and rollback | How does a change ship, flag, migrate, and roll back? | Release, flag, and rollback rule |

For each answer, push for an observable rule: a path, a command, a type, or a check. "Be careful" is not an answer; "reject unknown fields at the boundary" is.

## Output Model

Write the repository guide as a short file with one section per topic that has a non-default decision. Keep it under 200 lines:

```markdown
# Engineering Guidelines

## Scope
Applies to the whole repository unless a module GUIDELINES.md tightens it.

## Decisions
### 4. Input validation
- Validate at the HTTP boundary; reject unknown fields by default.
- Domain services accept typed values only.

### 9. Testing strategy
- Every bug fix ships a failing regression test first.
```

Omit topics whose default is obvious and unchanged; the interview is a prompt, not a requirement to produce fifteen sections. Link the guide from the repository instruction file instead of duplicating it.

## Per-Module GUIDELINES.md

A module may carry its own `GUIDELINES.md` when its rules differ from the repository guide:

- **Record only deltas.** Restating the repository rule makes drift inevitable.
- **Tighten or specialize only.** A module can add stricter checks, narrower allowed dependencies, or a higher criticality level. It cannot relax a repository or universal rule.
- **Name the scope explicitly** at the top: which directory, package, or service the file covers.
- **Point back** to the repository guide for everything not listed.
- **Keep it small:** a module file that copies the repository guide is a bug; delete the duplicate and keep the delta.

```markdown
# Payments Module Guidelines

Scope: `services/payments/**`
Inherits: root `GUIDELINES.md`
Criticality: critical

## Deltas
- Money uses minor-unit integers; floats are rejected in review.
- Every state change requires an idempotency key and an audit event.
- Module changes require both correctness and security review.
```

## Precedence

Resolve conflicts in this order:

1. User instruction for the current task.
2. Universal safety invariants (see `security-ops` layered guardrails).
3. Repository `GUIDELINES.md` and committed instructions.
4. Module `GUIDELINES.md`, which may only tighten or specialize the repository rule.

When a module rule loosens a repository rule, the repository rule wins and the conflict is reported for correction. When two files at the same layer disagree, ask the owner which is current before editing.

## Domain Criticality Levels

Assign one level per domain or module; the level sets the minimum evidence and review depth.

| Level | Typical domains | Minimum evidence | Review depth |
|---|---|---|---|
| **Critical** | Payments, authentication, authorization, personal data, irreversible migrations | Full regression gate, adversarial chaos pass, rollback or forward-fix plan, explicit owner approval for risky steps | Correctness and security reviewers, both required |
| **High** | Core user flows, shared contracts, background jobs with side effects | Regression gate, contract or migration check, observability note | Correctness reviewer; security reviewer when a trust boundary changes |
| **Standard** | Internal features, UI without sensitive data, tooling | Scoped tests and the repository's normal gates | One correctness review |
| **Experimental** | Prototypes, spikes, throwaway branches | Smoke check and a written exit or promotion condition | Lightweight review; must not ship as production by default |

Criticality never lowers a universal or repository rule. Raising a module's level is a tightening and belongs in its `GUIDELINES.md`; lowering it requires owner approval and a recorded reason.

## Stop

- The answer would weaken a safety invariant or a repository rule: reject it and offer the tightening option.
- A topic has no owner and no safe default: record it as an open decision instead of inventing a rule.
- Two modules claim conflicting ownership of the same contract: escalate before writing either guide.
- The interview turns into a full rewrite of the repository instructions: stop and route authoring to the repository instruction-file procedure.

## Rules

- Ask only what code, CI, and docs do not already answer; propose observed defaults.
- Record decisions as enforceable rules, not preferences.
- Module guides carry deltas only and may only tighten.
- Every critical domain names its extra gates and rollback expectation.
- Keep the repository guide and module files short; delete duplicated prose.

## Checklist

- [ ] All 15 topics considered; unchanged defaults omitted with a reason.
- [ ] Each recorded rule names a path, command, type, or check.
- [ ] Repository guide linked from the instruction file, not duplicated.
- [ ] Module `GUIDELINES.md` files list only deltas and inherit the root.
- [ ] Precedence documented; no module rule weakens a repository or universal rule.
- [ ] Each domain has a criticality level matching its evidence and review depth.
