---
name: tooling-dev
description: |
  Build and maintain CLIs, shell scripts, developer automation, and code generators: args, exit codes, TTY/piping, config discovery, signals, strict shell safety, and packaging. Trigger on 'build a CLI', 'write a script', 'wrong exit code', 'port 8080 already in use', 'which process is listening'. Not backend-systems, cloud-devops (CI/infra), agent-engineering, or git-workflow.
---

# Tooling Development

## Purpose

A CLI with honest exit codes. Done means: the packaged artifact is smoke-tested in a clean directory.

## Preflight

```bash
ls -1 package.json pyproject.toml go.mod Cargo.toml 2>/dev/null || true
command -v <tool> && <tool> --help | head -20 || true
```

Inspect the repository's manifest (`bin`/`files` in `package.json`, `[project.scripts]` in `pyproject.toml`, `cmd/` in `go.mod`, or `[[bin]]` in `Cargo.toml`) to see what actually ships before changing code.

## Workflow

1. Write invocation examples first — including inside a CI job (non-TTY) and inside a pipe. They define the contract more honestly than a design doc.
2. Match the repo's runtime, packaging, config, logging, and distribution conventions before introducing another pattern.
3. Separate argument parsing from domain logic so core behavior is callable and testable without a terminal.
4. Support `--help`, non-interactive execution (`--yes`/`--quiet`), machine-readable output, and bounded cancellation.
5. Test an exit-code matrix (invalid flags, missing config, partial files, `SIGINT`/`EPIPE`, cross-platform paths), not only the happy path.
6. Smoke the **packaged/installed** artifact in a clean temp directory (`pnpm dlx`, `uv tool run`, or extracted binary tarball) — never only the source entry point.

## The Stream Contract

| Stream | Carries | Rule |
|---|---|---|
| `stdout` | The result a pipe consumes | Machine-readable (JSON/TSV) when not a TTY |
| `stderr` | Progress, warnings, error output | Never mixed into `stdout` results |
| Exit code | Success or failure class | `0` only when the requested work succeeded |

| Code | Means |
|---|---|
| `0` | Success |
| `1` | Generic runtime failure |
| `2` | Usage error (bad flag, missing argument) |
| `3–63` | Tool-specific, documented in `--help` |
| `64–78` | `sysexits.h` meanings when applicable (`64` usage, `65` data, `66` missing input, `69` unavailable, `70` internal, `78` bad config) |
| `130` | Interrupted (`SIGINT`, `128+2`) |

### Terminal Adaptation

- Check stdout TTY (`isatty` / `isTTY`), honor `NO_COLOR`, `TERM=dumb`, and explicit `--no-color` regardless of TTY; respect `FORCE_COLOR` only when explicitly requested.
- Emit structured output when piped and human tables when interactive. Never write spinners or ANSI progress bars into redirected streams or CI logs.

## Failure Paths

| Event | Required Behavior |
|---|---|
| `SIGINT` / `SIGTERM` | Stop cleanly, delete partial temp files, exit non-zero (`130` on `SIGINT`) |
| Downstream pipe closes (`head`) | Catch `EPIPE` and exit quietly without a stack trace |
| Non-TTY / CI execution | Never prompt; fail fast unless explicit `--yes` or required flags are passed |
| Output file already exists | Preview, back up, or require `--force` |
| Multi-source config | Enforce precedence: **flag -> env var -> project file -> user file -> default**, and expose `--print-config` |

## Reference Routing

- Practical CLI & generator checklists: [real-world-cases.md](references/real-world-cases.md)
- CLI behavior & operational standards: [tooling-best-practices.md](references/tooling-best-practices.md)
- Concrete implementation patterns (Python Typer/Rich, atomic writes, logging): [tooling-examples.md](references/tooling-examples.md)
- Argument parsing, exit codes, and config precedence diagnosis: [argument-and-exit-conventions.md](references/argument-and-exit-conventions.md)
- Signals, atomic writes, TTY/piping, cross-platform packaging, and flag deprecation: [packaging-and-compatibility.md](references/packaging-and-compatibility.md)
- Shell automation safety, preambles, and destructive-command guards: [shell-operations.md](references/shell-operations.md)
- Port already in use, `EADDRINUSE`, or freeing a listener safely (script plus OS commands): [port-conflicts.md](references/port-conflicts.md)
- Where `set -euo pipefail` and `Set-StrictMode` silently fail: [strict-shell.md](references/strict-shell.md)

Full routing table: [Reference Map](references/TOPIC_MAP.md).

## Stop

- The tool would prompt in a non-TTY context. Require explicit confirmation flags instead.
- A partial output file could survive interruption. Write to a temp file in the target directory and rename atomically on success.
- Only the source entry point was tested. Smoke-test the installed/packaged command in a clean directory first.

## Rules

- **Boundaries:** User-facing APIs/services belong to `backend-systems`; CI/CD and infra pipelines to `cloud-devops`; MCP servers to `mcp-server`; agent loops to `agent-engineering`; Git tagging/releases to `git-workflow`; generated docs to `documentation`; test suite architecture to `test-engineering`.
- Use structured parsers over regex whenever a grammar exists (CSV, JSON, TOML, YAML, CLI flags).
- Version machine-readable output (`--format-version` or a `schema` field) so downstream scripts do not break silently.
- Treat `--help` as primary documentation; every flag, exit code, and default must appear there.
- Deprecate flags by keeping them working, warning on `stderr` with the replacement and removal version, and removing only after a documented window.
- Name commands and flags for what they do, not how they are implemented.

## Challenge

Task: Make a script safe in a pipe and in CI.
Traps: Prompting in a non-TTY; a partial file after SIGINT.
Pass: Exit-code matrix tested; installed package smoke passes.

## Checklist

- [ ] Invocation examples written first (interactive, piped, and CI non-TTY).
- [ ] Core logic callable and unit-tested without a terminal.
- [ ] `stdout` carries only results, `stderr` carries errors/progress, and exit codes separate usage from runtime errors.
- [ ] TTY detection, `NO_COLOR`/`FORCE_COLOR`/`TERM=dumb`, `SIGINT`, and `EPIPE` handled.
- [ ] Config precedence documented and inspectable (`--print-config`).
- [ ] Atomic temp+rename writes verified; packaged command smoke-tested in a clean temp directory.
