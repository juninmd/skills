---
name: radar-ia
description: |
  Sweep the AI/coding-agent ecosystem (GitHub trending, Reddit RSS, Hacker News, Hugging Face, coding-agent changelogs) into a dated pt-BR digest plus raw dumps. Use for daily/weekly AI radar digests. Trigger on 'me atualize sobre IA', 'trending do github', 'o que rolou de IA hoje/essa semana'. Not web-research, peer-benchmark, or x-post-reading.
license: MIT
metadata:
  version: "1.2.0"
compatibility: PowerShell 7+ primary (Windows/cross-platform); needs gh CLI and web search/fetch
---

# radar-ia

## Purpose

A dated digest with raw dumps. Done means: the day's pt-BR RADAR file exists with sources.

Sweep sources and produce a dated state-of-the-ecosystem report for AI and coding agents.

**Not this skill:** researching one question or verifying a version (`web-research`), repo-vs-peer gap benchmarks (`peer-benchmark`), or reading public X posts (`x-post-reading`).

## Preflight
```powershell
gh auth status
$radarDir = Join-Path ([System.IO.Path]::GetTempPath()) 'radar-ia'
Get-ChildItem "$radarDir\RADAR_*.md" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
```

Fix the collection window first so the digest compares cleanly against the previous run. If the user sets a deadline ("colete até as 19:30"), run additional collection rounds until then and consolidate once.

## Output contract
```text
<out-dir>/radar-ia/
  RADAR_<YYYY-MM-DD>.md   # pt-BR deliverable
  raw/                    # one timestamped file per source
```
Default `<out-dir>` is the OS temp directory (`[System.IO.Path]::GetTempPath()`), never the working tree unless the user names a path. Never overwrite an old run; filenames carry date and time. Every numeric claim must resolve to a file in `raw/`.

See [references/output-template.md](references/output-template.md) for the fixed 8-section `RADAR_<YYYY-MM-DD>.md` structure, `raw/` filename conventions, and Section 6 target-stack context loading.

## Workflow
1. Start `<skill-dir>/scripts/collect-reddit.ps1 -Range day` in the background (slowest, rate-limited).
2. Collect GitHub trending + 4 `gh api` queries -> `raw/github_*.md`.
3. Collect Hacker News + full-text deep dive of the top 2 posts -> `raw/hackernews_*.md`, `raw/deep_dives_*.md`.
4. Collect Hugging Face trending/papers + coding-agent changelogs + vendor news -> `raw/hf_*.md`, `raw/ferramentas_*.md`.
5. When the Reddit `day` dump completes, analyze it -> `raw/reddit_analise_*.md`.
6. Start `-Range week` in the background (serialized after `day` to protect the IP budget); repeat analysis when it completes.
7. Consolidate `RADAR_<YYYY-MM-DD>.md` in pt-BR following [references/output-template.md](references/output-template.md), verifying every number resolves to a `raw/` file.

## Sources
```powershell
$d45 = (Get-Date).AddDays(-45).ToUniversalTime().ToString('yyyy-MM-dd')
$d14 = (Get-Date).AddDays(-14).ToUniversalTime().ToString('yyyy-MM-dd')
$d60 = (Get-Date).AddDays(-60).ToUniversalTime().ToString('yyyy-MM-dd')
$d35 = (Get-Date).AddDays(-35).ToUniversalTime().ToString('yyyy-MM-dd')

# GitHub (authenticated gh api beats HTML scraping)
gh api "search/repositories?q=created:>$d45+stars:>200&sort=stars&order=desc&per_page=20" --jq '.items[] | "\(.full_name) | \(.stargazers_count)* | \(.language) | \(.created_at[0:10]) | \(.description)"'
gh api "search/repositories?q=topic:claude-code+pushed:>$d14&sort=stars&order=desc&per_page=15" --jq '.items[] | "\(.full_name) | \(.stargazers_count)* | \(.description)"'
gh api "search/repositories?q=topic:mcp+created:>$d60+stars:>300&sort=stars&order=desc&per_page=12"
gh api "search/repositories?q=created:>$d35+stars:>1000+topic:llm&sort=stars&order=desc&per_page=12"

# Reddit: RSS with built-in backoff and subreddit list in scripts/collect-reddit.ps1
& "<skill-dir>/scripts/collect-reddit.ps1" -Range day  -OutDir "$radarDir\raw"
& "<skill-dir>/scripts/collect-reddit.ps1" -Range week -OutDir "$radarDir\raw"

# Hacker News (Algolia, no auth); queries: claude code, codex, copilot, LLM, agent
$since = [int][double]::Parse((Get-Date -Date (Get-Date).AddDays(-3).ToUniversalTime() -UFormat %s))
Invoke-RestMethod "https://hn.algolia.com/api/v1/search?query=<q>&tags=story&numericFilters=created_at_i>$since,points>40&hitsPerPage=8"
```

Each Reddit round takes ~10-15 min and outputs ~90 KB; inspect it in chunks or search for `^## r/`.
Model hubs and changelogs: fetch `https://huggingface.co/models?sort=trending`, `https://huggingface.co/papers`, `https://www.anthropic.com/news`, plus web search for current-month coding-agent changelogs.

| Source | Trap |
|---|---|
| GitHub | Scraped HTML shifts; prefer `gh api` (unauthenticated calls throttle and truncate) |
| Reddit | Direct web fetches and `.json` endpoints return 403; RSS still hits 429 in bursts |
| Hacker News | Title-only reading yields headlines, not findings; fetch full text for the top 2 |
| Model hubs | Trending measures popularity, not quality |
| Vendor changelogs | Undated entries are unusable; record the fetch date |

## Stop
- A source returns 429: back off and serialize. Never run `day` and `week` Reddit rounds concurrently or fire ad-hoc Reddit requests during a run; they share one IP budget.
- A repo claims a token or performance win with no independent benchmark: report it as a claim.
- A source's raw dump comes back empty or stale (old timestamps, cached error page): flag it in the header as "no data this run" and skip its section content. Never invent items or silently drop the source.

## Rules
- Cross-source corroboration is the product: the same signal across Reddit + HN + GitHub trending is a movement; one loud post is noise.
- Separate signal from recurring complaint: usage-limit grumbling is weekly noise; a reproducible model regression is signal.
- Map Section 6 ("Aplicação no seu stack") to the target stack discovered from local `AGENTS.md`, repository manifests, or a user-provided project list — never hardcode private projects.
- Hand off deep verification of a single claim to `web-research`.

## Challenge

Task: Digest a week that has duplicated stories.
Traps: Counting a repost twice; running Reddit rounds in parallel.
Pass: Every performance claim has an independent benchmark or is flagged.

## Checklist
- [ ] Header records collection window and every attempted source (flagging any empty/stale source as "no data this run").
- [ ] `RADAR_<YYYY-MM-DD>.md` follows the 8-section pt-BR template with zero overwritten files in `raw/`.
- [ ] Every numeric claim resolves to a timestamped `raw/` file; unverified benchmarks labeled as claims.
- [ ] Section 6 maps findings to the active repo/user stack rather than hardcoded project names.
- [ ] Raw dumps for each source exist and are non-empty.
- [ ] The day and week Reddit rounds ran serialized.
- [ ] Each performance claim is benchmarked independently or flagged as a claim.
