---
name: software-architecture
description: |
  Design system architecture, domain models, and modular structure. Use for module boundaries, ubiquitous language, CONTEXT.md glossaries, repo layout, ADRs, and import cycles. Trigger on 'where should this live', 'draw the module boundaries', 'write an ADR', 'break this import cycle'. Not stack-selection, backend-systems, electron-desktop, or documentation.
---

# Software Architecture

## Purpose

Boundaries that survive change. Done means: dependency direction is verified after each move.

**Not this skill:** choosing technologies or dependencies (`stack-selection`), Electron multi-process/IPC architecture (`electron-desktop`), implementing services (`backend-systems`, `rust-engineering`, `go-engineering`, `dotnet-engineering`), or repository documentation (`documentation`).

## Preflight
```bash
[ -f .dependency-cruiser.js ] && pnpm exec dependency-cruiser --validate .dependency-cruiser.js src 2>/dev/null
command -v lint-imports >/dev/null && lint-imports 2>/dev/null
command -v go-arch-lint >/dev/null && go-arch-lint check 2>/dev/null
git log --format= --name-only --since='6 months ago' | sort | uniq -c | sort -rn | head
ls CONTEXT.md GLOSSARY.md docs/adr 2>/dev/null
```

Read the existing glossary and ADRs before proposing anything; a design that contradicts an ADR names the conflict instead of overriding it.

## Workflow
1. Map what exists — entry points, dependencies, ownership, runtime boundaries, change pain — with `starting-dev`. Never redesign a system you have only read about.
2. State the invariant or failure the design must improve, and collect the evidence: coupling metrics, test times, latency, incident history.
3. Compare the smallest viable options against migration cost, operational cost, and reversibility. Reversibility is the tiebreaker.
4. Protect behavior with characterization tests before moving a boundary — `code-review` covers writing them.
5. Move one boundary at a time and verify dependency direction, behavior, and deployability after each.
6. Record a boundary/structure ADR only when the decision has real alternatives or long-lived consequences (technology/dependency-choice ADRs belong to `stack-selection`).

## Split or Keep
A split you cannot justify with evidence is a distributed version of the same problem, plus a network.

| Signal | Split | Keep |
|---|---|---|
| Change pain | Changes constantly cross the seam | Concentrated in one module |
| Deploy coupling | Two teams blocked on one release | One team owns both sides |
| Scaling shape | Genuinely different load or hardware profile | Same profile |
| Failure isolation | One side must survive the other's outage | They fail together anyway |
| Data ownership | Clear, non-overlapping | Shared tables, shared transactions |
| The real friction | — | Slow tests, unclear naming, missing types — **splitting spreads the defect** |

## Breaking a Dependency Cycle

| Move | When |
|---|---|
| Invert one edge behind an interface **owned by the lower layer** | The dependency is one-directional in meaning, wrong in code |
| Extract the shared concept into a third module both depend on | Both genuinely need the same thing |
| Replace the call with an event the other side reacts to | Each side only needs to know the other's outcome, not call into it synchronously |
| Merge the two modules | The cycle exists because they are one concept |

Deleting the import without moving the concept just hides the cycle behind a runtime lookup.

Dependency direction is a claim only if a check enforces it — encode allowed edges as a lint or build rule (`pnpm exec dependency-cruiser`, Python `lint-imports` via `import-linter`, Go `go-arch-lint check`) that fails on a new violation. Review catches the first violation and never the second.

## Distributed Designs Must Answer All Six

| Question | Failing to answer means |
|---|---|
| Retries | a duplicate every time the network hiccups |
| Idempotency | those duplicates become double charges |
| Ordering | events applied out of sequence, silently |
| Timeout | one slow dependency exhausts every caller's threads |
| Consistency | reads that contradict the write that just returned |
| Observability | an outage you can only describe as "it's slow" |

Choose the broker by requirement, never by habit: log-structured (Kafka) for high throughput and replay, routing-oriented (RabbitMQ) for complex per-message delivery rules. Runtime resilience code (circuit breakers, retries, dedup) belongs to `backend-systems`.

## Reference Routing
- Practical architecture cases: [real-world-cases.md](references/real-world-cases.md)
- Shallow modules, deepening, and competing interfaces: [architecture-refactor.md](references/architecture-refactor.md), [deep-modules.md](references/deep-modules.md), [interface-exploration.md](references/interface-exploration.md)
- Distributed systems: [distributed-architecture.md](references/distributed-architecture.md), [distributed-toolkit.md](references/distributed-toolkit.md)
- Domain vocabulary and repo layout: [domain-modeling.md](references/domain-modeling.md), [project-structure.md](references/project-structure.md)
- Intake templates and architecture reports: [intake-templates.md](references/intake-templates.md), [architecture-reports.md](references/architecture-reports.md)
- Electron desktop main/renderer/IPC architecture: `electron-desktop`.
- All references: [Reference Map](references/TOPIC_MAP.md).

## Stop
- The split cannot be justified with change-pain evidence. It would be the same problem, distributed, plus a network.
- A distributed design leaves any of the six questions unanswered. Answer them before building it.
- A boundary move and a behavior change are in the same step. Sequence them; the failure would be unattributable.

## Rules
- Hand off codebase mapping to `starting-dev`, technology choices and dependency ADRs to `stack-selection`, Electron apps to `electron-desktop`, and implementation to its domain skill.
- Prefer fewer, deeper modules over layers that only forward calls. A layer that adds no decision adds only a hop and a file to open.
- Do not introduce a service, queue, cache, or abstraction without a measured problem. Every one of them is a permanent operational cost.
- The design that is easy to undo beats the design that is slightly better and permanent.
- An ADR records the alternatives **and why they were rejected**. Without that, it is a changelog entry pretending to be a decision.
- Moving a boundary and changing behavior in one step makes the failure unattributable; sequence it with `starting-dev` and `data-engineering`.
- The names the boundaries carry belong to [domain-modeling](references/domain-modeling.md); a module diagram that lives in the repo to `documentation`.

## Challenge

Task: Break a cycle among three modules.
Traps: Moving the cycle behind an interface; changing behavior in the same step.
Pass: Cycle present before and absent after; characterization tests green.

## Checklist
- [ ] Current structure mapped with change-pain evidence and existing ADRs/glossary checked.
- [ ] Split-or-keep and boundary moves justified by evidence and reversibility.
- [ ] Dependency direction enforced by a runnable check (`dependency-cruiser`, `import-linter`, or `go-arch-lint`).
- [ ] Distributed designs answer all six questions; migration moves one boundary at a time.
- [ ] Behavior is pinned by characterization tests before a boundary moves.
- [ ] Dependency direction is re-verified after each single boundary move.
