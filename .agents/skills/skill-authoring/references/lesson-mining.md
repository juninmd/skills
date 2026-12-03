# Lesson Mining

Open after a long or painful session, when deciding which of its lessons deserve to change a skill, an instruction file, or a check.

## Contents

- Preflight
- Workflow
- Triage Table
- Routing a Lesson
- Stop
- Rules
- Checklist

## Preflight

```bash
git log --since="7 days ago" --oneline | head -30
rg -n --hidden "TODO|FIXME|workaround" . -g '!*.lock' | head -20
```

```powershell
git log --since="7 days ago" --oneline | Select-Object -First 30
rg -n --hidden "TODO|FIXME|workaround" . -g '!*.lock' | Select-Object -First 20
```

Locate the transcript or notes for the session, and list the skills it touched. A lesson with no owning skill is a candidate for a new rule elsewhere, not for a new skill.

## Workflow

1. Scan the session for corrections, retries, reversals, and surprises. Each one is a raw candidate.
2. Apply the six-month test: would this still be true and useful in half a year? Drop tool-version trivia and one-off project facts.
3. Find the owning skill. A lesson that fits no existing skill goes to the backlog, not into a new file.
4. Ask whether a check can enforce it. A lint rule, test, type, or hook beats a sentence; write prose only for what no check can verify.
5. Sort every candidate into Accepted, Rejected, or Backlog (table below) and show the list.
6. Edit skills only after the person approves the Accepted list.

## Triage Table

| Outcome | Condition | Action |
|---|---|---|
| Accepted | durable, routed to one skill, not already covered | draft the smallest edit |
| Rejected | transient, already covered, or contradicts a house rule | record why, in one line |
| Backlog | durable but ownerless, or needs more evidence | note the evidence still missing |

## Routing a Lesson

| The lesson is about | It belongs in |
|---|---|
| a repeated mistake a tool can detect | a lint, test, type, or hook, before any prose |
| when a skill should or should not trigger | that skill's description and the eval file |
| a step agents skip | the skill's workflow plus a compliance measurement |
| a gotcha inside one subtask | that skill's reference file |
| something no skill owns yet | the backlog |

A repeated instruction is a sign the mechanism is missing: the third time you type the same sentence, build the check.

## Stop

- No edit is approved yet: draft, do not write.
- A lesson only holds for this one project: leave it in project notes.

## Rules

- Lessons enter skills one at a time, each with a reason.
- Never grow a skill past its budget to fit a lesson; move depth into references.
- Rejected lessons are recorded so they are not rediscovered next week.

## Checklist

- [ ] Each candidate passed the six-month test
- [ ] Each Accepted lesson names its owning skill
- [ ] Enforceable lessons became checks before prose
- [ ] Accepted, Rejected, Backlog shown to the person
- [ ] No skill edited before approval
