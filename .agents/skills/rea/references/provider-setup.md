# REA Provider Setup and Diagnostics

## Prerequisites
- **Package:** `rea-agents` (CLI binary `rea`). Verify runtime and version with `node -v && rea --version` against the installed package's `package.json` `engines.node` requirement rather than assuming a fixed Node floor.
- **Static lanes (JS/Electron ASAR, .NET assemblies):** Need only the `rea` CLI / MCP server. Do not install Ghidra, IDA, or Hopper for static JS or managed-code analysis.
- **Native lane (Ghidra on Windows/Linux/macOS):** Requires a compatible JDK (`JAVA_HOME` set and `java -version` on `PATH`) plus a local Ghidra installation (`GHIDRA_INSTALL_DIR` or configured provider path). On Windows, verify headless analyzer invocation with `rea doctor --provider ghidra --json` before running `rea analyze`.
- **Browser lane:** Requires a reachable browser/CDP profile; always use a dedicated profile directory so cookies and active sessions are isolated.

## Scoped Setup and Doctor Commands
Scope `setup` and `doctor` to one client or one provider so unrelated missing providers do not mask readiness:

```powershell
# Inspect what setup will touch before applying
rea setup --client codex --dry-run --json

# Verify MCP registration and server health
rea doctor --client codex --json
rea mcp doctor --json

# Verify one native provider
rea doctor --provider ghidra --json
```

After registering the MCP server for a client, restart the client before checking live MCP tools.

## Expected JSON Fields
Inspect `rea providers --json` and `rea capabilities --json` to confirm what the installed version supports:

| Command | Key fields to verify |
|---|---|
| `rea providers --json` | Provider `id`/`name`, `available` or `status`, `path`/`version`, and any `errors`/`missing` array |
| `rea capabilities --json` | Supported target lanes (`javascript`, `managed`, `native`, `browser`), active provider bindings, and feature flags |
| `rea setup --dry-run --json` | `status` (check for `cancelled` even on exit `0`), target config file paths, and planned changes |
| `rea doctor --json` | Scoped `ok`/`status` boolean, per-check results, and remediation hints |

## Session Lifecycle
Native and browser sessions allocate external processes or project locks:
- In MCP mode, inspect the server's live tool list for session lifecycle tools (e.g., `close_session` / `dispose` / `disconnect`) and invoke them once evidence is captured.
- In CLI mode, check `rea --help` for session cleanup subcommands and confirm no orphaned headless Ghidra or browser process remains after the run.
