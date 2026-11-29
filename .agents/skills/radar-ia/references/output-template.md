# Radar IA Output Template

Reference for `RADAR_<YYYY-MM-DD>.md` structure, `raw/` filenames, and target-stack context loading.

## Directory and `raw/` Naming

```text
<out-dir>/radar-ia/
  RADAR_<YYYY-MM-DD>.md
  raw/
    reddit_day_<YYYY-MM-DD_HHmm>.md
    reddit_week_<YYYY-MM-DD_HHmm>.md
    reddit_analise_<YYYY-MM-DD_HHmm>.md
    github_<YYYY-MM-DD_HHmm>.md
    hackernews_<YYYY-MM-DD_HHmm>.md
    deep_dives_<YYYY-MM-DD_HHmm>.md
    hf_<YYYY-MM-DD_HHmm>.md
    ferramentas_<YYYY-MM-DD_HHmm>.md
```

Never overwrite previous timestamped dumps. Every numeric claim in the final digest must cite the corresponding source URL and resolve to a file in `raw/`.

## Fixed 8-Section Structure (pt-BR)

Keep sections and order:

1. **Header**: collection window (start/end UTC or local with timezone) and complete source status list (marking any failed/empty source as `"no data this run"`).
2. **`## TL;DR`**: 6 to 8 numbered items, each naming a concrete change with a measured number and link.
3. **`## 1. Reddit`**: subsections `"Da semana"` and `"Do dia"`, summarizing corroborated discussions with links.
4. **`## 2. GitHub trending`**: tables for daily, weekly, newly created fast-growing repos, and coding-agent/MCP harness ecosystem.
5. **`## 3. Hacker News`**: points/title/link table plus full-text deep dive of the 2 most relevant posts.
6. **`## 4. Ferramentas`**: current releases and breaking changes across major coding agents and CLIs (e.g., Claude Code, Codex, Copilot, Gemini/Antigravity, Cursor) with fetch dates.
7. **`## 5. Modelos e pesquisa`**: Hugging Face trending models, Hugging Face papers, and major lab announcements.
8. **`## 6. Aplicação no seu stack`**: `Achado -> Ação` table grounded in the user's actual stack.

## Loading Section 6 Target-Stack Context

Determine the user's stack dynamically in this order:
1. Explicit project/stack list provided in the user's prompt or an optional user config file.
2. Local workspace `AGENTS.md` and repository manifests (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `Dockerfile`, `.github/workflows/`).
3. If running outside any project with no stack specified, group actions by generic role (e.g., CLI/agent workflows, backend/API, infra/CI) rather than inventing or hardcoding private projects.

Prefer compact tables over prose and link every source directly.
