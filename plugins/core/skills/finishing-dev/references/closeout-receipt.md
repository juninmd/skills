# Verification Closeout Receipt

Owned by `finishing-dev`; this file is not a standalone skill. Use it for every task, including bug fixes, refactors, analyses, configuration changes, and documentation updates, not only pull requests.

A closeout receipt states what was actually verified after the final change and what remains uncertain. It prevents a passing command from one edit ago, an inherited summary from a previous session, or an unexecuted reading from sounding like proof.

## Contents

- Required Fields
- Fresh Evidence Rule
- Confidence Levels
- Resumed Sessions and Inherited Claims
- Completion Versus Acceptance
- Receipt Template
- Rules
- Checklist

## Required Fields

Every closeout names:

| Field | Meaning |
|---|---|
| Task | The concrete deliverable and its scope boundary |
| Candidate | Commit, diff, file set, or artifact that was verified; note dirty or untracked files |
| Evidence | Commands or tools run in this session after the last edit, with the observed output line |
| Covered scope | Paths, targets, environments, and behaviors those checks actually exercised |
| Uncovered risk | Paths, environments, edge cases, or consumers not exercised, and why |
| Confidence | `A`, `B`, or `C` with a one-line justification |
| Inherited claims | None, or each older claim corrected with the current observation |
| Completion | Task completion state separate from requirement acceptance |
| Acceptance | Accepted or pending, with each requirement mapped to evidence or an explicit gap |

## Fresh Evidence Rule

- Evidence must come from after the last edit to the candidate. Any edit after a check invalidates that check for touched paths; rerun it or list it as stale and unverified.
- Distinguish what you executed from what you only read, inferred, or assumed. A diff read is inspection, not runtime proof.
- Quote the command and the output line that supports the claim. "Should pass", a previous session's log, and a tool that never emitted a result do not count.
- A check that does not apply is stated as `N/A` with the reason; silence is not `N/A`.
- On a resumed session, confirm the candidate still matches the one previously checked before reusing any evidence.

## Confidence Levels

| Level | Meaning | Examples |
|---|---|---|
| `A` | Direct end-to-end or automated proof of the claimed behavior | Full affected test suite passing on the final candidate, real entry point exercised and observed at the consumer, reproduced failure fixed and re-run green |
| `B` | Partial or scoped proof with named gaps | Focused unit or integration tests, one environment or platform, synthetic input, contract check without live consumer verification |
| `C` | Static or unexecuted check only | Code reading, diff review, typecheck, lint, syntax check, or reasoning with no behavior execution |

Confidence describes evidence strength, not task importance or severity. A small config change can earn `A` when a direct check proves the effective result; a large feature tested only with mocks remains `B` or `C`. Never upgrade a level because the change looks simple or because an earlier run passed.

## Resumed Sessions and Inherited Claims

A resumed or compacted session may carry claims such as "tests pass", "reviewed", or "done" that refer to an older tree or never produced a result. Treat them as unverified until checked against the current candidate.

1. List inherited claims that affect completion or acceptance.
2. Check whether the candidate changed since the claim was recorded.
3. Re-run the relevant check or mark the claim unverified and explain the gap.
4. Correct the inherited claim in the receipt instead of repeating it. Write "previous 'all tests pass' corrected: 2 failures on current candidate" rather than silently dropping it.

## Completion Versus Acceptance

Task completion means the requested work was performed in the repository or artifact. Requirement acceptance means every stated acceptance criterion is demonstrated by evidence a consumer or owner can trust. They can differ:

- The code is written and scoped tests pass, but one acceptance criterion requires a live target: completion is done, acceptance is pending.
- Docs or analysis are delivered, but no requirement list existed: state the assumption used and mark acceptance pending owner confirmation.
- All tests pass, but an unrequested behavior changed outside scope: completion is not acceptance until the spec gap is resolved.

Report both explicitly. Passing checks never substitutes for checking the requirement list line by line, and completing the edits never implies the owner accepted the result.

## Receipt Template

```markdown
# Closeout Receipt

Task: <deliverable and scope boundary>
Candidate: <commit/diff/file set; dirty or untracked paths noted>
Last edit: <step or timestamp>

Evidence:
- `<command or tool>` -> `<observed output line>` (covered: <paths/targets>)

Scope covered: <what the evidence exercised>
Uncovered risk: <what remains unproven and why>
Inherited claims: <none | corrected: old claim -> current observation>

Task completion: <complete | incomplete>
Requirement acceptance: <accepted | pending: <criterion -> evidence or gap>>
Confidence: <A | B | C> - <reason for the level>
```

## Rules

- Never close with evidence from before the last edit to the relevant path.
- Never upgrade confidence because of time spent, code size, or a previous green run.
- Always separate task completion from requirement acceptance.
- Always correct inherited claims on resumed sessions rather than inheriting them silently.
- Route live-target proof to `homologate`, missing behavioral tests to `test-engineering`, and diff review to `code-review`.
- Keep the receipt brief: commands, literal output lines, scope, gaps, and the confidence reason only.

## Checklist

- [ ] Evidence was produced after the last edit to the verified candidate.
- [ ] Covered scope and uncovered risk are both stated explicitly.
- [ ] Confidence is `A`, `B`, or `C` with a justification matching the evidence type.
- [ ] Inherited claims are either re-verified on the current candidate or corrected.
- [ ] Task completion and requirement acceptance are reported separately with each criterion mapped.
- [ ] Every unrun check is named as unrun or `N/A` with a reason.
