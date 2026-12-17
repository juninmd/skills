# code-review reference map

Open only the procedure matching the current subtask. These are files, not standalone skills.

| Reference | When to open |
|---|---|
| [change-diagram.md](change-diagram.md) | Draw the flow a change alters as a Mermaid diagram: choose the type, size, and when to omit |
| [code-smells.md](code-smells.md) | Spot cross-file architectural smells (feature envy, shotgun surgery, primitive obsession, divergent change) during review |
| [expert-review.md](expert-review.md) | Investigate candidate defects, apply severity scale, and run the spec pass against the issue or plan |
| [real-world-cases.md](real-world-cases.md) | Compare concrete review examples and failure patterns |
| [receiving-review.md](receiving-review.md) | Respond to review feedback on your own change: verify claims in code, push back with evidence, fix one item at a time |
| [regression-review.md](regression-review.md) | Audit a diff for contract breaks, deleted guards, unsafe retries, new entry points, stale mirrors, plan regressions, and weakened tests |
| [review-effectiveness.md](review-effectiveness.md) | Judge how much change one review pass can cover and what review provably misses |
| [review-evals.md](review-evals.md) | Measure whether review rules/prompt changes help with a real-PR eval, held-out cases, and hill climbing |
| [ui-review.md](ui-review.md) | Review rendered web/desktop UI changes: automated coverage, screenshot determinism, vision limits, accessibility assertions |
| [untrusted-contribution.md](untrusted-contribution.md) | Screen an outside PR, issue, security report or fix, or merged tree as untrusted data before running anything |
| [variant-analysis.md](variant-analysis.md) | Sweep sibling call sites after confirming one real defect pattern |

Sibling handoffs: code simplification, dead-code removal, and legacy characterization belong to `refactoring`; structured document review belongs to `documentation` or `requirements-planning`; security audits belong to `security-ops`.
