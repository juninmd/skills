# PR Mining and Opportunity Scoring

## Contents

- Evidence window
- Distilling user-facing promises
- Opportunity families
- White-space check
- Scoring rubric
- Rejection list
- Candidate card

## Evidence window

Scan the owner's recent delivery history before proposing anything. Use the last 60-90 days of merged PRs, the last 60 merged PR bodies, open PRs, open issues, README/docs promises, and the current code under `SCOPE`.

```bash
gh pr list --state merged --limit 60 --json number,title,mergedAt,body,additions,deletions,files
gh pr list --state open --limit 50 --json number,title,headRefName,files
gh issue list --state open --limit 50 --json number,title,labels,body
git log --since='90 days ago' --pretty='%h %ad %s' --date=short -- "$SCOPE" | head -80
rg -n -g '!node_modules' -g '!.git' -e 'TODO|FIXME|ROADMAP|next' . | head -40
```

Read the outputs in groups: repeated themes, screens, commands, and user words matter more than code volume. Note what the owner keeps investing in even when the PR titles are terse. If the forge history is unavailable, fall back to `git log`, docs, issues, and tests, and record that history coverage was limited.

## Distilling user-facing promises

For each merged PR, write one line with four fields:

- **Promise**: what a user can now do or see that they could not before.
- **Surface**: screen, route, CLI command, API endpoint, notification, or file output.
- **Evidence**: PR number, changed path, test name, or screenshot reference.
- **Repeated value**: does this extend a pattern the owner already ships (same screen, same action family, same ergonomics, same feedback loop, same measurement)?

Group promises into value themes. Strong innovation candidates extend a theme with a visible gap, not a fresh internal concept nobody asked for. A feature that exposes existing data through a usable control, closes a loop the product already starts, or removes repeated manual steps is high signal. A refactor, dependency bump, test-only change, or bugfix is not a feature candidate even when its title starts with `feat`.

## Opportunity families

Search for gaps in these five high-impact families. A strong wave names the family in the candidate card and chooses a feature whose value a user can see or measure.

| Family | Signals in merged PRs and code | High-impact candidate | Required proof |
|---|---|---|---|
| Visible user-facing feature | A workflow starts and stops halfway; actions exist only in API, config, or CLI; a repeated manual workaround appears in docs or issues | Close the loop with a visible action, result, or saved state on the owning surface | Before shows the missing step or dead end; After shows the completed flow |
| Visual/interactive widget | Data is rendered as raw text, static table, or log line; missing filter, sort, search, zoom, preview, drag, inline edit, command palette, or state feedback; no keyboard path | Turn existing data into a focused interactive control with clear loading, empty, error, and focus states | Before/After screenshots at the same viewport and data; interaction, keyboard, and accessibility checks |
| Game-feel and ergonomics | Extra clicks or keystrokes, slow or ambiguous feedback, missed undo, cramped mobile or terminal layout, weak defaults, noisy confirmation | Fewer steps, faster feedback, clearer state, undo, shortcuts, or accessible defaults without changing the core contract | Measured step count, time, or interaction cost before/after; visual or terminal capture; boundary tests |
| Knowledge, memory, and brain workflow | Capture is lost, recall is hard, context does not survive a session, duplicates pile up, notes lack links/tags/summaries/reminders, no import/export or delete | A capture, recall, organize, summarize, remind, or export workflow that helps a user retain and reuse their own knowledge | Seeded fixture shows Before/After retrieval or workflow; persistence, empty/error, privacy, delete, and export tests |
| Measured optimization | Visible waiting, repeated requests or renders, oversized payload or bundle, wasted tokens or cost, cache misses, duplicate compute | Preserve behavior while reducing latency, steps, bytes, requests, tokens, or cost on the same fixture | Reproducible baseline and post-change measurement with the same command and data; regression tests prove behavior did not move |

Knowledge, memory, and brain workflows handle personal data. Before scoring one, confirm where the data lives, what is encrypted or excluded, how users export or delete it, and how the change rolls back. If any of those are undefined, shrink the slice or reject it.

## White-space check

A candidate only enters scoring after the white-space check proves no one else is covering the same user-facing promise. Search four places and record the exact queries and outcomes in `$OUT/discovery.md`:

```bash
gh pr list --state open --search '<candidate terms>' --json number,title,headRefName
gh pr list --state merged --search '<candidate terms>' --json number,title,mergedAt
gh issue list --state open --search '<candidate terms>' --json number,title
rg -n --hidden -g '!node_modules' -g '!.git' '<candidate symbol or label>' .
```

Classify the result:

| Result | Meaning | Action |
|---|---|---|
| No open PR, no recent merge, no code path for the behavior | clean white-space | keep candidate |
| Adjacent files touched by an open PR but different behavior | low collision | keep, note overlap in the wave contract |
| Open PR implements the same behavior or a superset | conflict | reject candidate |
| Recent merge shipped the promise | already done | reject candidate |
| Open issue describes the same feature with no PR | unclaimed | keep only if you can implement it fully in one wave |

Zero conflict means no open or recently merged PR covers the same user-facing promise. Never start implementation while a conflicting PR remains open; pick a backup candidate instead.

## Scoring rubric

Score each surviving candidate from 0 to 5 on every dimension, multiply by its weight, subtract the effort penalty, and keep the highest total. Every score needs a one-line evidence note.

| Dimension | Weight | 0 | 3 | 5 |
|---|---|---|---|---|
| User-facing promise | x3 | internal or invisible | useful visible addition | core flow users ask for by name |
| Visual/interactive value | x2 | no visible change | new visible control, widget, or output | changes the primary screen or interaction state |
| Game-feel and ergonomics | x2 | adds friction | comparable effort | fewer steps, clearer feedback, faster path, accessible |
| Measured delta | x2 | no observable change | countable improvement | measurable before/after on steps, latency, visibility, tokens, or cost |
| White-space confidence | x2 | open PR conflict | no direct conflict, adjacent work | proven empty across PRs, issues, tests, and code |
| Effort penalty | -1 | one small file | several files plus tests | multi-day or cross-system work (score 1-5, subtract) |

Total = `3*promise + 2*visual + 2*ergonomics + 2*delta + 2*whiteSpace - effort`. Maximum is 50.

Selection gate: total >= 32, user-facing promise >= 3, visual/interactive value >= 3, white-space confidence >= 3, and effort <= 3. Tie-break by higher measured delta, then lower effort, then earlier user-visible surface. A measured optimization without a reproducible baseline scores delta 0 and is rejected, not estimated. A knowledge or memory candidate includes its retention, export/delete, and rollback notes in `Risks` before it can pass the gate.

## Rejection list

Reject before scoring or drop immediately when any item is true:

- Bugfix, regression repair, dependency bump, refactor, test-only change, or internal tooling.
- Read-only idea pitch, HTML prototype, design mock, or PRD without shipped behavior.
- Duplicate or subset of an open PR, recent merge, or documented roadmap item already in progress.
- Requires a paid account, new secret, production credential, or unreviewed external service.
- Breaking contract or destructive data migration that cannot be reversible in one PR.
- Optimization without a measurable baseline, or a claim whose only proof is an adjective.
- Knowledge or memory feature with unclear privacy, retention, export/delete, or rollback boundary.
- No reproducible user-facing delta or no real Before/After evidence path.
- Candidate larger than one focused PR; split or choose a smaller high-impact slice.

## Candidate card

Write one card per scored candidate to `$OUT/discovery.md`:

```text
Candidate: <short name>
Family: visible feature | visual/interactive widget | game-feel/ergonomics | knowledge/memory workflow | measured optimization
Promise: <user can now ...>
Surface: <screen/command/endpoint>
Evidence: <merged PR numbers, paths, issue, measurement>
Scores: promise 4, visual 4, ergonomics 3, delta 4, white-space 5, effort 2
Total: 12 + 8 + 6 + 8 + 10 - 2 = 42
White-space probes: <queries and results>
Delta metric: <observable before -> expected after>
Risks: <dependencies, privacy, edge cases, rollback concern>
Decision: ship | backup | reject (reason)
```
