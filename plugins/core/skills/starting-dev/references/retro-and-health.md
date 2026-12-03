# Retro and Health Score

Open for a periodic look back at a repository: what shipped, how work flowed, and whether code health moved.

## Contents

- Retro Inputs
- Retro Output
- Health Score
- Rules
- Checklist

## Retro Inputs

```bash
git log --since="7 days ago" --stat --format='%h %an %ad %s' --date=short
gh pr list --state merged --search "merged:>=$(date -d '7 days ago' +%F)" --json number,title,mergedAt
```

Use the repository and the PR list as the source; do not rely on memory of the week.

## Retro Output

- What shipped, grouped by theme, with PR numbers.
- Work pattern signals: size of changes, time between open and merge, files that change together often, reverts.
- One trend against the previous retro (kept in a history file outside the repository).
- At most three follow-ups, each with an owner or "unassigned".

## Health Score

Run the checks the repo already has (type checker, linter, tests, dead-code finder, shell linter) and combine them into one number from 0 to 10.

| Check | Weight idea |
|---|---|
| Tests pass | heaviest |
| Types clean | high |
| Lint clean | medium |
| Dead code | low |

State the weights, show each component's raw result, and store the score with the date to draw a trend. A drop of more than one point since last time is the headline.

## Rules

- Never invent a check the repo does not run; skip it and say so.
- A score without its components is a vanity number.
- Compare like with like: the same checks and weights as last time, or note the change.

## Checklist

- [ ] Data read from git and the PR list
- [ ] Trend compared with the stored previous retro
- [ ] Score components and weights shown
- [ ] At most three follow-ups
