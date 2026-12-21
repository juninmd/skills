
# Incremental Delivery

## Contents
- Preflight
- Workflow
- Vertical, Not Horizontal
- Tracer Bullet
- Cross-Cutting Concerns Resist Slicing
- Landing Discipline
- Quantitative Split Heuristics
- Mandatory Preview Before Creating Issues
- Feature Flags Are Code You Must Test
- Stop
- Rules
- Checklist

## Preflight
```bash
git log --oneline origin/main..HEAD | wc -l    # how long has this branch been alive
git diff --stat origin/main...HEAD            # is this still one slice?
rg -n 'featureFlag|isEnabled\(' src/ | head    # what flags already exist
```

Describe the end state and find the thinnest path a real user could exercise before slicing anything.

## Workflow
1. Describe the end state, then find the thinnest path through it a real user could exercise.
2. Build that path end to end as a tracer bullet — real boundaries, narrow behavior, no stubs.
3. Slice the rest vertically. Each slice crosses every layer it needs and leaves the system working.
4. Order slices by **uncertainty removed**, not by ease of writing. The scary slice goes first, while there is still time to be wrong.
5. Choose the landing discipline per slice (below).
6. A slice with a schema change slices the data too — delegate the expand/backfill/contract shape to `data-engineering`.
7. Before creating any issue, render the mandatory slice preview below and get explicit approval; never publish issues from an unapproved preview.
8. After each slice, re-plan from what you learned instead of executing a plan written before you knew anything.

## Vertical, Not Horizontal

| Horizontal (lies) | Vertical (ships) |
|---|---|
| All models → all endpoints → all UI | One entity, end to end, for one user action |
| Demonstrates nothing until the last week | Demonstrates something on day one |
| Integration risk discovered at the end | Integration risk discovered first |
| Cannot be released partway | Every step is releasable |

A step that only makes sense together with the next one is not a step.

## Tracer Bullet
Real boundaries, narrow behavior, no stubs: one request travels the whole system and comes back. It proves the wiring, the deploy, and the assumptions — the three things a design document cannot.

**Decide up front whether the tracer ships.** Nobody ever comes back to replace it; if you do not choose, it becomes production by default.

## Cross-Cutting Concerns Resist Slicing
Auth, i18n, tenancy, and audit logging cut through every layer of every slice; there is no vertical cut that leaves them out. Treat the concern itself as slice zero, a tracer bullet every later slice must reuse, rather than a return trip through each slice already shipped.

1. Build the mechanism once, at the narrowest scope that proves it: one route wired through real auth middleware, one string routed through the real i18n lookup — before slicing the features that will lean on it.
2. Every following slice consumes that mechanism through its established seam; it does not reimplement a check or a lookup inline.
3. When the concern's shape is still unknown — which claims will authorization need, does i18n require pluralization on day one — slice zero's job is answering exactly that question, not shipping a feature. Record the answer as a decision, not a debt.
4. Retrofitting the concern onto slices shipped without it costs more than building it first: every one of those slices becomes a slice plus a return trip.

| Concern | Slice-zero mechanism | Feature slices then do |
|---|---|---|
| Auth / authorization | one protected route, real middleware, real token validation | add routes behind the same middleware; add per-resource checks as new rules, never new middleware |
| i18n | one string routed through the real lookup/formatting library, with a fallback locale | replace literal strings with lookups as each slice ships; no slice ships a hardcoded user-facing string after slice zero |
| Multi-tenancy | one query scoped by tenant at the data layer | every later query reuses the same scoping, never a per-feature filter bolted on |
| Audit logging | one write path emits a structured audit event | every mutating slice emits through the same event shape |

## Landing Discipline

| Situation | Land it as |
|---|---|
| Default | Trunk the same day, flagged off if not ready to be seen |
| Slice blocked on unmerged review of the previous one | Stacked PR — shallow, merged bottom-up, whole stack rebased after each merge |
| Cannot be reverted alone | **Split it** — this is the signal, not an exception |
| Needs a week of work before anything runs | Wrong slice; find a thinner path |

A branch living longer than a day or two is a merge conflict accruing interest.

## Quantitative Split Heuristics

Use numbers to decide when a slice is too big or too small; adjust the ceiling only through the repository's delivery config.

| Signal | Split when | Keep as one slice when |
|---|---|---|
| Production change | More than **500 changed production lines** (tests, fixtures, generated files, and lockfiles excluded) | Under the ceiling and one behavior changes |
| File spread | More than **10 production files** or more than **3 layers** without a tracer reason | Touches only the layers the behavior needs |
| Time to review | A reviewer needs more than **30–45 minutes** or more than one sitting | One sitting covers the diff and its tests |
| Observable outcome | More than **one independent acceptance outcome** or user story | One outcome with its own verification command |
| Revert safety | The slice cannot be reverted alone without breaking another change | Revert restores the prior green state |
| Uncertainty | A single slice carries two or more unproven assumptions | The slice proves the riskiest assumption first |
| Duration | More than **one working day** before anything is demoable | A tracer or flagged slice lands within a day |
| Slice count | Fewer than **2** slices hide a missing seam; more than **7** suggests slices are too thin | 3–7 independently verifiable slices, ordered by risk |

Splitting by horizontal layer is never a valid cut. When a slice exceeds a threshold, find the seam by behavior, by flag, or by dependency boundary; do not shrink it by moving tests or generated files out of the count.

## Mandatory Preview Before Creating Issues

Issue creation is a public write and requires a preview that the requester explicitly approves. Render the preview in the conversation or as a temp artifact, never straight into the tracker.

```markdown
## Slice preview — <feature>
Done means: <single observable condition>
Size budget: <measured or estimated production lines> / 500 per slice

| # | Title | Outcome | Acceptance check | Est. lines | Blocked by | Flag / landing |
|---|---|---|---|---|---|---|
| 1 | ... | ... | ... | ... | none | ... |

Out of scope: ...
Open decisions: <question — recommended answer>
```

Before creating issues, confirm:

1. Every slice has one observable outcome and a verification command.
2. Estimated or measured production lines are within the ceiling, or the split is revised.
3. Dependencies and landing order are explicit; the riskiest assumption is first.
4. The requester approved the preview or corrected it. In a headless session, record the preview and do not create issues without authorization.

Publishing after approval follows [to-issues-process.md](to-issues-process.md); the issue body stays behavioral and never ties an agent brief to `file:line` references ([agent-brief.md](agent-brief.md)).

## Feature Flags Are Code You Must Test

| Rule | Why |
|---|---|
| Default off, and the off path is what is already in production | The flag adds no risk until deliberately flipped |
| Exercise the **on** path in CI | Otherwise the flagged code breaks the day someone enables it |
| Flip the kill switch once in a real environment before shipping | An untested rollback is not a rollback |
| Record the removal condition when you add it | Otherwise the flag is permanent, and so is the dead branch behind it |

## Stop
- The branch has lived longer than a day or two. Land what is green behind a flag rather than growing it.
- A flag is being added with no removal condition. Write the condition, or the dead branch behind it is permanent.
- A slice preview was not approved, or its production estimate exceeds the ceiling: stop before creating issues and revise the split.

## Rules
- Every step leaves the build green and the product usable.
- No abstraction on slice one. Wait for the third case to show what actually varies; slice two is usually a coincidence.
- If a slice cannot be reverted alone, split it. This rule has no exceptions worth taking.
- Work in progress behind a flag still costs review, merge conflicts, and cognitive load. Ship it or delete it — do not park it.
- The plan after slice three should differ from the plan before slice one. If it does not, the slices were not teaching you anything.
- Sequencing the delivery is here; executing the pull requests belongs to `finishing-dev`, and running the full stage loop to `starting-dev`.

## Checklist
- [ ] End state described, and the thinnest exercisable path identified.
- [ ] First slice runs end to end through real boundaries, no stubs.
- [ ] Slices ordered by uncertainty removed; the scary one first.
- [ ] Every step ships independently and leaves trunk releasable.
- [ ] Every slice revertible alone; anything that is not was split.
- [ ] Quantitative split heuristics applied; no slice exceeds the production-line ceiling without a recorded reason.
- [ ] Slice preview rendered and approved before any issue was created.
- [ ] Each flag has an exercised on-path, a tested kill switch, and a written removal condition.
