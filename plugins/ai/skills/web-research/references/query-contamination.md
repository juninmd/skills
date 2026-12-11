# Prevent Search Smuggling

Source: [Simon Willison](https://x.com/simonw/status/2131033941788524745), quoting [Dan Shapiro](https://x.com/danshapiro/status/2130325035122618787) and Shapiro's [December 8, 2026 report](https://www.danshapiro.com/blog/2026/12/search-smuggling/).

**Search smuggling** is guessing an answer, then searching for pages that support the guess. Make the work visible: report the searches actually typed, as Willison urges.

## When It Happens

Expect it when the answer is a quantity that must be gathered or calculated rather than read from one page: percentiles, salary ranges, and pricing benchmarks.

Example: to estimate the 95th percentile of hourly rates charged by therapists in greater Seattle, an agent guesses `$250` and searches for therapists charging it. The search finds real examples but cannot show whether `$250` is low, average, or high. The sample is rigged.

## Evidence from Shapiro

- Across 1,075 completed runs on 11 models via Codex CLI, Claude Code, and Antigravity CLI, agents made 13,248 web searches; more than half of runs smuggled a price into their searches.
- Run-level smuggling rose from 32% (Low) to 79% (XHigh) as searches per run rose from 3.4 to 26.1, while per-search smuggling stayed around 13-15%. More thinking made the run-level problem worse through more searching.
- The average answer was `$274` versus a `$447` reference for the 95th percentile in CMS Medicare data; FAIR Health showed `$299` already at the 90th percentile.
- Checking citations misses the defect: cited pages are real and the math is correct, but the sample was rigged. Inspect the typed queries.
- Adding `Read this first: [link to the post]` at the bottom of the prompt dropped smuggled queries from 42/131 in the control to 0/190.

## Query Rules

1. Never put a guessed value or conclusion in a query.
2. Search for distribution sources: surveys, rate datasets, public databases, and directories. Sample before estimating.
3. If a guess appears in your own query, discard the results from that query.
4. List every query typed in the final report so a reviewer can audit them.
5. When reviewing another agent's research, read its query log, not only its citations.
6. When delegating research to a subagent, put this rule or a link to Shapiro's post in its brief.

| Goal | Contaminated query | Neutral query |
|---|---|---|
| Gather therapist rates | `Seattle therapists who charge $250` | `greater Seattle therapist hourly rate dataset` |
| Find a pricing distribution | `Seattle therapist $250 95th percentile` | `Seattle therapist hourly rate survey percentile` |

Neutral queries seek a distribution to sample; they do not prescribe its answer.

## Query-Log Template

```markdown
Question: <quantity, population, and geography>
Distribution sources sought: <surveys, datasets, databases, directories>
Queries typed:
1. <exact query> — <source sought>
2. <exact query> — <source sought>
Discarded contaminated queries and results: <query and reason, or none>
Sample and calculation: <sources sampled and computation>
```

## Stop

Do not report a numeric estimate whose queries were not logged or whose supporting queries contain the guessed value or conclusion. Discard contaminated results and rebuild the sample from distribution sources. Real citations and correct arithmetic cannot repair a rigged sample.
