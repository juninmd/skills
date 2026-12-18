# software-architecture Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| [decision-hygiene.md](decision-hygiene.md) | Change necessity and minimality checks before adding branches, fallbacks, adapters, or new state owners; first-principles lens and falsification criteria |
| [deep-modules.md](deep-modules.md) | Deep-module architecture, interface depth vs. implementation, seam discipline, dependency categorization, and the deletion test |
| [interface-exploration.md](interface-exploration.md) | Exploring and comparing competing public interface candidates across depth, locality, and testing ergonomics |
| [architecture-reports.md](architecture-reports.md) | Generating standalone HTML architecture review reports with Mermaid diagrams and before/after comparisons |
| [architecture-refactor.md](architecture-refactor.md) | Scanning codebases for shallow modules, identifying architectural friction, and executing deepening workflows |
| [distributed-architecture.md](distributed-architecture.md) | Designing a new distributed system: bounded-context decomposition, messaging pattern/broker choice, and consistency boundaries |
| [distributed-toolkit.md](distributed-toolkit.md) | Looking up what a specific distributed-systems tool or pattern does (Kafka, RabbitMQ, Saga, Outbox) before picking one for a design |
| [domain-modeling.md](domain-modeling.md) | Resolving a naming collision, a business term absent from code, or drift between types before writing a glossary entry |
| [intake-templates.md](intake-templates.md) | Filling out an architecture design request or a distributed-system health report for a new service proposal or status readout |
| [invariant-checking.md](invariant-checking.md) | A design promises ordering, uniqueness, or safety under concurrency and tests cannot show it: model checker, deliberate-break proof, counterexample replay |
| [project-structure.md](project-structure.md) | Deciding or fixing a repo's directory layout — moving files, picking a stack's conventional structure, or escalating flat folders into feature folders |
| [real-world-cases.md](real-world-cases.md) | Bounded-context violations, anti-corruption layers, premature monolith splits, and the ADR lifecycle |

Electron multi-process, IPC, and security references live in `electron-desktop`. Runtime resilience implementation belongs to `backend-systems`.
