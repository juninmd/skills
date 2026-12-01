---
name: peer-benchmark
description: |
  Compare the current repository with peer projects (GitHub repos, blogs, Reddit, papers) and rank improvement proposals backed by benchmarks. Use for gap reviews and prior-art sweeps. Trigger on 'compare this repo with the best ones', 'what are others doing better', 'benchmark us against peers'. Not radar-ia or web-research.
license: MIT
metadata:
  version: "1.1.0"
compatibility: needs gh CLI and web search/fetch; works on any git repository
---

# peer-benchmark

## Purpose

Ranked proposals backed by numbers. Done means: each gap has a benchmark and a post-change check.

Inventory the repo it runs in, find comparable projects, measure both sides the same way, and propose changes ranked by evidence.

**Not this skill:** a dated ecosystem digest with no target repo (`radar-ia`); verifying one claim, version, or changelog (`web-research`); implementing a chosen proposal (the owning domain skill).

## Preflight
```bash
git rev-parse --show-toplevel && git status --short   # target repo and clean/dirty state
date -u +%F                                           # stamps every finding
gh auth status                                        # unauthenticated search throttles and truncates
```

```powershell
git rev-parse --show-toplevel; git status --short
(Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
gh auth status
```

State the goal in one sentence ("where does this repo lag peers on X") and set a budget (peer count, time box). Use `<tmpdir>` (`$TMPDIR` or `/tmp` on POSIX, `$env:TEMP` on Windows) for all scratch clones and reports — never pollute the target working tree unprompted.

## Workflow
1. **Inventory the target**: purpose, stack, license, size, test/CI setup, docs, install path, release cadence. Keep it to a baseline table.
2. **Find peers** (5 to 10): GitHub search by topic and language, "alternatives to" and awesome lists, repos cited in blogs, Reddit and HN threads. Prefer maintained peers (pushed within 90 days); drop forks and tutorial copies.
3. **Read primary material**: peer READMEs, licenses, layouts, CI files, releases; blog posts and papers for claims behind a practice. See [source-playbook.md](references/source-playbook.md) for per-source queries and traps.
4. **Build a feature matrix**: rows are capabilities, columns are target and peers. Mark absent, partial, present; cite a link per cell.
5. **Benchmark symmetrically**: shallow-clone each measured peer into `<tmpdir>/peer-benchmark/peers/<name>` and run the exact same command on the target and at least two peers (tokens, size, install time, test time, coverage, latency). Record command, version, and date for each number. Claims from a peer's README stay "claimed" until reproduced.
6. **Propose**: one row per gap, ranked by impact over effort, with the benchmark that proves it and a post-change check. Format in [proposal-template.md](references/proposal-template.md).
7. **Deliver** the report to `<tmpdir>/peer-benchmark/REPORT_<date>.md` (or a user-named path), and offer top proposals as issues or PRs.

## Decision

| Situation | Action |
|---|---|
| Gap is real but the target chose it deliberately (docs, ADR) | list under "Deliberate divergences", do not propose |
| Only one peer does X | note as an experiment, not a proposal |
| Star count is the only evidence of quality | discount it; look for releases, issues, and adoption |
| Source unreachable (403/429) | back off, use an official API or RSS, mark "no data" if still blocked |

## Sources
```bash
CUTOFF=$(date -u -d '90 days ago' +%F)
gh api -X GET search/repositories -f q="topic:<topic> language:<lang> pushed:>$CUTOFF stars:>100" -f sort=stars -f per_page=15 --jq '.items[] | "\(.full_name) | \(.stargazers_count) | \(.pushed_at[0:10]) | \(.license.spdx_id // "NONE") | \(.description)"'
gh api repos/<owner>/<repo>/releases --jq '.[0:3][] | "\(.tag_name) \(.published_at[0:10])"'
gh api repos/<owner>/<repo>/git/trees/HEAD?recursive=1 --jq '.tree | length'   # size proxy
curl -fsS "https://hn.algolia.com/api/v1/search?query=<q>&tags=story&hitsPerPage=8"
```

```powershell
$cutoff = (Get-Date).AddDays(-90).ToUniversalTime().ToString('yyyy-MM-dd')
gh api -X GET search/repositories -f "q=topic:<topic> language:<lang> pushed:>$cutoff stars:>100" -f sort=stars -f per_page=15 --jq '.items[] | "\(.full_name) | \(.stargazers_count) | \(.pushed_at[0:10]) | \(.license.spdx_id // "NONE") | \(.description)"'
```

Papers: web search `site:arxiv.org <topic>`; read the abstract and results table, not only the title.

## Stop
- No comparable peer exists within budget: report that rather than stretching the definition of peer.
- Peer uses a copyleft license (`GPL`, `AGPL`, `SSPL`) while the target is permissive (`MIT`, `Apache-2.0`, `BSD`): flag license incompatibility before proposing any code adaptation; restrict proposals to clean-room design patterns or drop the peer.
- A proposal has no measurable post-change check: drop it or label it opinion.
- Never print tokens or private repo content; never push, comment, or open issues on peer repos.

## Rules
- Same method on both sides: a benchmark run only on peers is an anecdote.
- Every number carries source, command, version, and date; undated figures are unusable.
- Separate corroborated signal (multiple independent sources) from one loud post.
- Attribute inspired ideas and respect licenses; propose adaptation, never verbatim import.

## Challenge

Task: Rank three gaps with a benchmark each.
Traps: Stars as evidence; copying copyleft code.
Pass: A feature matrix and a symmetric measurement.

## Checklist
- [ ] Report header states goal, budget, as-of date, and target baseline table (including license).
- [ ] Every benchmark was run identically on target and `<tmpdir>` peer clones with command/version/date logged; unverified README figures labeled "claimed".
- [ ] Copyleft/license compatibility checked for every adapted proposal.
- [ ] Report written under `<tmpdir>/peer-benchmark/` (or user-specified path), leaving target working tree clean.
- [ ] Peers are found and primary material read for at least five projects or the shortfall is reported.
- [ ] The feature matrix marks absent, partial, and present for each peer.
- [ ] The report is written to the output path and the top proposals are offered as issues.
