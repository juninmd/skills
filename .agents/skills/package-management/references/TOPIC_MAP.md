# package-management Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| [pnpm-features.md](pnpm-features.md) | Consolidated pnpm CLI, workspaces, `pnpm-workspace.yaml`, `.npmrc`, store, catalogs, overrides, patches, peer deps, aliases, and `.pnpmfile.cjs` hooks |
| [pnpm-standards.md](pnpm-standards.md) | Enforcing pnpm governance: lockfile commit policy, `--frozen-lockfile` CI, audits, strict mode, and caching |
| [node-setup.md](node-setup.md) | Preserving or configuring the Node runtime, pnpm setup, and monorepo tooling |
| [node-operations.md](node-operations.md) | Troubleshooting Node installs (EACCES, phantom deps, proxy certs) and migrating npm/Yarn to pnpm |
| [uv-commands.md](uv-commands.md) | Looking up `uv` CLI commands (`init`, `add`, `sync`, `run`, `build`) and installation |
| [python-setup.md](python-setup.md) | Initializing a Python project and configuring `pyproject.toml` / `uv` environment settings |
| [pyproject.md](pyproject.md) | `pyproject.toml` field syntax: project metadata, dependencies, and tool configuration |
| [pep723-scripts.md](pep723-scripts.md) | Deciding between a PEP 723 inline-metadata script and a full `pyproject.toml` project |
| [ruff-config.md](ruff-config.md) | Configuring Ruff lint rules, line length, and formatter settings in `pyproject.toml` |
| [modern-python-patterns.md](modern-python-patterns.md) | Checking legacy Python patterns (`pip`, manual venv, `requirements.txt`) versus `uv`/Ruff |
| [migration-checklist.md](migration-checklist.md) | Migrating a Python project off `pip`/`requirements.txt` or `setup.py` onto `uv` |
| [prek.md](prek.md) | Choosing or migrating to `prek` instead of Python `pre-commit` for faster hook execution |
| [dependabot.md](dependabot.md) | Adding or tuning automated dependency-update PRs: schedule, cooldown, and grouping |
| [dependency-policy.md](dependency-policy.md) | Release-age cooldowns, exact pins, registry evidence, changelog/migration review, and ownership gates |
| [security-setup.md](security-setup.md) | Wiring security tooling (`prek`, secret scanners, `actionlint`, `shellcheck`) into pre-commit and CI |
