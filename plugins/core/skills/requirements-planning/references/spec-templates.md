# Spec-First Design Templates and Checklists

Reusable components for executable implementation plans.

## 1. Compact Plan Template
Use when a full PRD is overkill but the change spans multiple steps or decisions:

```markdown
## Plan: <title>
### Goal
<outcome and observable acceptance criteria>
### Scope
| IN | OUT |
|---|---|
### Evidence and assumptions
<repository findings, constraints, unresolved decisions>
### Decisions and trade-offs
| Decision | Choice | Reason |
|---|---|---|
### Milestones
1. <action> — owner: <skill/subsystem>; depends on: <...>; verify: `<command>`
   - Consumes: <names and signatures this slice takes from earlier slices>
   - Produces: <names, parameters, and return types later slices rely on>
### Test strategy
- <unit/integration/E2E or smoke check, and the failure path>
### Risks, rollout, and rollback
| Risk | Mitigation | Rollback |
|---|---|---|
### Residual risks and handoff
<remaining uncertainty, owning skill, any missing decision or authority>
```

## 2. Handoff Plan Template
Assume the reader has no context. Provide exact paths and steps.
- **File Map:** Create/Modify/Test/Delete responsibilities.
- **Tasks:** Bite-sized checkboxes.
- **Failing-Test-First:** Step-by-step verification.
- **Commands:** Exact strings for pass/fail results.

## 3. Design Validation Checklist
- [ ] Existing project patterns were inspected.
- [ ] The chosen design is a single path.
- [ ] Scope is small enough for one implementation pass.
- [ ] Assumptions are explicit and low risk.
- [ ] No placeholders remain.

## 4. Plan Validation Checklist
- [ ] Files and modules to change are named.
- [ ] Every task has exact steps and expected output.
- [ ] Tests or smoke checks are listed with commands.
- [ ] Internally consistent (types, routes, paths).
- [ ] Rollback or cleanup needs are noted.
