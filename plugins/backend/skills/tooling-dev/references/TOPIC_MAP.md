# tooling-dev Reference Map

Read only the files needed for the current task.

| Reference | Open when |
|---|---|
| [real-world-cases.md](real-world-cases.md) | Starting a new CLI command, generator, cross-platform script, integration tool, flag deprecation, or release packaging — a checklist per scenario |
| [tooling-best-practices.md](tooling-best-practices.md) | Choosing CLI interface conventions, UX patterns, and testing strategy |
| [tooling-examples.md](tooling-examples.md) | Copying concrete implementation patterns: Typer+Rich, structured logging, atomic writes, argument parsing |
| [argument-and-exit-conventions.md](argument-and-exit-conventions.md) | Designing flag parsing (`--`, negative numbers, repeated flags), exit codes, or diagnosing config precedence |
| [packaging-and-compatibility.md](packaging-and-compatibility.md) | Handling signals mid-operation, atomic file writes, TTY/piping, cross-platform paths, packaging, or flag deprecation |
| [shell-operations.md](shell-operations.md) | Writing safe bash/PowerShell automation scripts, preambles, dry-runs, and destructive-command guards |
| [strict-shell.md](strict-shell.md) | Auditing edge cases where `set -euo pipefail` or `Set-StrictMode` silently swallows errors |
| [port-conflicts.md](port-conflicts.md) | A port is in use (`EADDRINUSE`) and you must list the owner, stop it gracefully, and confirm the port is free |
