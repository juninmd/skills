# Restate the Goal Before Acting

Source: [swyx’s deep-dive post about the “In Your Own Words” skill](https://x.com/swyx/status/2128724609763877013). The source supplies the restatement idea; the workflow and examples below are implementation guidance.

For a non-trivial request, restate the user’s goal in your own words before editing or running consequential actions. Use three to five lines: goal, observable success, scope, and load-bearing assumptions. This checks alignment; it is not an interview or a request for generic confirmation.

## Template

```text
Goal: <the user’s outcome, not an invented implementation>
Done means: <observable result and verification command or check>
Scope: <included work>; excludes <adjacent work>
Assumptions: <only material unknowns, or “none”>
```

Inspect readily available code, specs, and prior decisions before writing the assumptions line. Do not turn facts you can look up into assumptions.

## Continue or Wait

Follow the repository’s Actions table, not a blanket “please confirm” ritual.

| Situation | Action after the restatement |
|---|---|
| Headless, with an unresolved ambiguity affecting scope, security, or acceptance | State the assumption, proceed, and flag it; existing destructive-action halts still apply |
| Interactive, with no material ambiguity | Proceed; do not wait for applause or a yes to your own summary |
| Interactive, where proceeding would change scope, security, or acceptance | Ask a focused question with a recommendation and wait |
| The user corrects the restatement | Update it, then proceed if no material ambiguity remains |

A restatement must not silently upgrade a request, weaken a security boundary, or replace the user’s acceptance criterion with an easier one.

## Good vs Bad

Request: “Add the team name to the CSV export without changing the JSON API.”

Good:

```text
Goal: Include each exported user’s team name in CSV only.
Done means: The CSV has the team column and existing JSON contract tests pass unchanged.
Scope: Export serialization and its tests; excludes JSON and database schema changes.
Assumptions: “Team name” means the existing `team.name` field.
```

Bad:

```text
Goal: Improve exports across the product.
Done means: Exports work better and look consistent.
Scope: Update whatever related APIs need it.
Assumptions: The user probably wants JSON changes too.
```

The bad version widens scope, has no observable finish line, and converts an explicit exclusion into an assumption.

## When Not to Restate

Skip it for a trivial, reversible one-file edit with no behavior change, a simple read-only lookup, or execution of an already confirmed brief. Do not re-open settled decisions merely to produce the template.

Use the neighboring procedures for different jobs:

- Test demand and wedge before a spec with [forcing-questions.md](forcing-questions.md).
- Resolve product or acceptance decisions through [requirements-clarification.md](requirements-clarification.md).
- Create a durable behavioral handoff for unattended execution with [agent-brief.md](agent-brief.md).

## Stop

If the goal or success check cannot yet be stated observably, use requirements clarification rather than hiding that gap in fluent prose. In headless mode, record the unresolved assumption and its reversal cost, proceed, and flag it; existing destructive-action halts still apply.
