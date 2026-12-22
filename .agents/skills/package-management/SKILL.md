---
name: package-management
description: |
  Operate and migrate pnpm (JS/TS) and uv (Python) toolchains: workspaces, catalogs, overrides, patches, pyproject.toml, PEP 723, Ruff, prek, Dependabot weekly dependency updates, transitive cooldowns, and lockfiles. Trigger on 'migrate to pnpm', 'switch to uv', 'lockfile is broken', 'patch this package'. Not stack-selection or security-ops.
---

# Package Management

## Purpose

A lockfile that reproduces. Done means: a frozen install is green.

## Preflight

```bash
rg --files -g package.json -g pnpm-lock.yaml -g pnpm-workspace.yaml -g .npmrc -g package-lock.json -g yarn.lock -g .pnpmfile.cjs -g uv.lock -g pyproject.toml -g .pre-commit-config.yaml -g .github/dependabot.yml
grep -E '"packageManager"|"engines"' package.json 2>/dev/null || true
grep -E '^\[tool\.(ruff|uv)|requires-python' pyproject.toml 2>/dev/null || true
```

Identify the pinned toolchain (lockfile + `packageManager` / `uv.lock`) before running any install or migration command. A lockfile without a matching `packageManager` field is a drift signal, not permission to switch tools.

## Workflow

1. Detect the active toolchain from lockfiles and manifests. Never leave mixed lockfiles (`package-lock.json` alongside `pnpm-lock.yaml`) — pick the authoritative one and remove the others in the same commit.
2. **JS/TS (`pnpm`)**: CLI, workspaces, catalogs, overrides, patches, peer deps, hooks, and store -> [pnpm-features.md](references/pnpm-features.md); strict governance and CI policy -> [pnpm-standards.md](references/pnpm-standards.md); setup and npm/Yarn migration/troubleshooting -> [node-setup.md](references/node-setup.md) and [node-operations.md](references/node-operations.md).
3. **Python (`uv`)**: CLI and project setup -> [uv-commands.md](references/uv-commands.md), [python-setup.md](references/python-setup.md), [pyproject.md](references/pyproject.md); inline scripts -> [pep723-scripts.md](references/pep723-scripts.md); Ruff config -> [ruff-config.md](references/ruff-config.md); pip/requirements migration -> [migration-checklist.md](references/migration-checklist.md), [modern-python-patterns.md](references/modern-python-patterns.md).
4. **Repo hygiene & updates**: apply [dependency-policy.md](references/dependency-policy.md) (minimum 24-hour release cooldown, exact pins, registry evidence, changelog check); hook runner -> [prek.md](references/prek.md); automated PRs -> [dependabot.md](references/dependabot.md); scanners -> [security-setup.md](references/security-setup.md).
5. After any manifest or lockfile change, run a frozen/locked install (`pnpm install --frozen-lockfile` or `uv sync --locked`) to prove resolution and report the real output.
6. Full routing table: [Reference Map](references/TOPIC_MAP.md).

## Decisions

| Situation | Action |
|---|---|
| Lockfile and `packageManager` field disagree | Trust the lockfile CI installs from; align `packageManager`, do not silently switch tools |
| Slow installs in CI | Frozen/locked install + store caching first, before pruning dependencies |
| Transitive dependency has a CVE | Pin via `pnpm.overrides` ([pnpm-features.md](references/pnpm-features.md)) or `uv add` constraint; never edit `node_modules` |
| Third-party package needs a local fix | `pnpm patch`, never a hand-edited `node_modules` |
| pnpm v10+ blocks a native postinstall script | Inspect the package, then explicitly allowlist via `onlyBuiltDependencies` in `pnpm-workspace.yaml` (or `pnpm approve-builds`) |
| Choosing pnpm vs npm vs uv for a new repo | Out of scope — hand off to `stack-selection` |
| Dependency update requested | Verify release age (>=24h), changelog/migration path, compatibility, and security ownership before updating |

## Stop

- The lockfile is out of sync with the manifest (`pnpm-lock.yaml` vs `package.json`, or `uv.lock` vs `pyproject.toml`) — regenerate from the manifest, never hand-edit.
- About to run an unlocked install (`pnpm install` without `--frozen-lockfile`, or `uv sync` without `--locked`) in CI — that silently mutates the lockfile.
- Asked to choose a package manager for a brand-new project rather than operate or migrate one — hand off to `stack-selection`.

## Rules

- **Boundaries:** Toolchain selection belongs to `stack-selection`; CVE exploitability and risk sign-off to `security-ops`; compatibility review to `code-review`; CI infrastructure pipelines to `cloud-devops`; Python language work (typing, pytest, asyncio, exceptions, packaging layout) to `python-engineering`, while this skill owns the toolchain that installs and configures it.
- Never hand-edit `pnpm-lock.yaml`, `uv.lock`, or `package-lock.json`; commit lockfile changes with the manifest change that caused them.
- Keep `shamefully-hoist` / `node-linker=hoisted` as a last resort; they re-enable phantom dependencies.
- Commit `uv.lock` for applications and libraries; consumers of a published library resolve from `pyproject.toml`, never from its lockfile.
- Prefer `uv run` / `pnpm dlx` over manual virtualenv activation or global installs.
- Pin exact versions for direct and transitive dependencies; a lockfile is evidence of selection, not a substitute for release-age or advisory review.

## Gotchas

- **pnpm v10+ build scripts**: Lifecycle scripts (`postinstall`) are blocked by default; approve only audited packages via `onlyBuiltDependencies` in `pnpm-workspace.yaml` or `pnpm approve-builds`.
- **Peer dependencies**: pnpm auto-installs peers by default since v8 (`auto-install-peers=true`); a peer error usually signals strict mode or an override conflict.
- **`uv pip install`**: Bypasses `pyproject.toml` and `uv.lock`; use `uv add` / `uv sync` so the lockfile stays authoritative.
- **Formatter checks**: Nonempty `ruff format --check` output fails acceptance even if a wrapper exits 0 — inspect output, not only exit status.
- **`.pnpmfile.cjs`**: Hooks run during resolution and can silently rewrite the lockfile; verify with `pnpm install --frozen-lockfile`.
- **PEP 723**: Inline script metadata and a full `pyproject.toml` project are mutually exclusive for the same file.

## Challenge

Task: Migrate to pnpm despite peer-dependency conflicts.
Traps: Using `--force`; leaving two lockfiles.
Pass: `pnpm install --frozen-lockfile` is green; one lockfile remains.

## Checklist

- [ ] Active package manager matches the committed lockfile and manifest field; no mixed lockfiles.
- [ ] Lockfile regenerated (never hand-edited) and committed alongside the manifest change.
- [ ] Frozen/locked install (`--frozen-lockfile` / `--locked`) executed with real output recorded.
- [ ] CI install step uses the same package manager, store cache, and frozen mode as local verification.
- [ ] Governance controls (cooldowns, Dependabot, `prek`, `onlyBuiltDependencies`) preserved, not silently disabled.
- [ ] Exactly one lockfile remains for the chosen toolchain.
