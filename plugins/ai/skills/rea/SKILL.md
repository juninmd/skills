---
name: rea
description: |
  Investigate software with REA (Reverse Engineer Anything). Use for rea-agents setup, MCP readiness, native decompilation/xrefs, JS/Electron ASAR/IPC analysis, .NET assemblies, and browser observations. Trigger on 'use REA', 'configure rea-agents', 'reverse engineer this app', 'trace this binary function'. Not mcp-server, agent-engineering, or security-ops.
---

# REA: Reverse Engineer Anything

## Purpose

Evidence-based reverse engineering. Done means: findings carry addresses and coverage gaps.

## Preflight
Establish the target path or URL, question, host OS, and installed REA version. Discover live MCP tools and schemas from the connected server; when using the CLI, inspect live capabilities instead of guessing subcommand or MCP tool names:

```powershell
rea --version
rea --help
rea providers --json
rea capabilities --json
```

Installing this skill does not register the MCP server. See [provider-setup.md](references/provider-setup.md) for scoped setup, provider prerequisites (including Ghidra/Java on Windows), and expected JSON fields from `providers` / `capabilities`.

## Workflow
1. Pick the narrowest inspection lane from the table below. Static JavaScript and .NET inspection do not require Hopper, Ghidra, or IDA and do not execute the target.
2. If setup or a provider is missing, run a scoped `--dry-run --json` plan first, review what client config it edits, and restart the client after registration. Do not install a native provider merely to inspect JS or .NET.
3. Verify client registration, CLI availability, and a live target operation independently; bind `--provider <name>` explicitly when multiple providers are installed.
4. Start with inventory (strings, modules, imports, metadata), then follow only the functions, xrefs, or IPC boundaries relevant to the question using bounded queries.
5. Redirect large JSON outputs to files in a fresh working directory, check exit status before reading, and retain artifact digest, REA version, provider, and source locations/addresses.
6. Cross-check key pseudocode against instructions, callers, or a controlled runtime observation when static evidence is ambiguous; verify any requested reconstruction against original cases in an isolated project.
7. Report findings with addresses/locations, reproduction commands, and coverage gaps. Release any open native/browser session before finishing (`close_session` or the discovered MCP session-lifecycle tool, or `rea session close <id>` / `rea --help` lifecycle command).

| Target or need | CLI subcommand | MCP tool discovery | Constraint |
|---|---|---|---|
| JS / Electron dir or ASAR | `rea analyze-javascript-application` | Discover JS/ASAR analysis tool via MCP schema | Static graph, imports, IPC; redirect large JSON |
| .NET assembly | `rea inspect-managed-artifact`, `rea inspect-managed-members` | Discover managed-artifact tools via MCP schema | Metadata/CIL only; no runtime execution |
| Native binary / library | `rea analyze`, `rea xrefs` | Discover native session/decompile/xrefs tools | Bind an available compatible `--provider` |
| Website / runtime behavior | Discover browser CLI flags via `rea --help` | Discover browser observation tools via MCP schema | Dedicated profile; runtime actions have side effects |
| Missing setup / provider | `rea setup --dry-run --json`, `rea doctor --json` | N/A (CLI setup + client restart) | Scope `doctor` to one client/provider |

Bound every invocation with the host runner's timeout and quote paths:

```powershell
rea setup --client codex --dry-run --json
rea doctor --client codex --json
rea mcp doctor --json
rea analyze-javascript-application "D:/analysis/example.asar" --json > app-evidence.json
rea inspect-managed-artifact "D:/analysis/Example.dll" --json
rea doctor --provider ghidra --json
rea analyze "D:/analysis/example.exe" --provider ghidra --json
rea xrefs "D:/analysis/example.exe" 0x1000 --provider ghidra --json
```

## Gotchas
- **Package & drift:** The official npm package is `rea-agents` (`morluto/rea`). Always treat the installed binary's `rea --help` and live MCP schema as the contract rather than upstream `main` docs.
- **CLI vs MCP names:** CLI subcommands are kebab-case (`analyze-javascript-application`), whereas MCP tool names and parameters come from the server's live tool list — never invent MCP tool names from CLI subcommands.
- **False-green checks:** A clean `rea doctor` proves readiness in its selected scope, not successful analysis of a target. A cancelled `rea setup` can still exit `0` — inspect the JSON status field.

## Stop
- Inspection authority, provider compatibility, or requested runtime interaction (capture, attach, patch) is outside the user's explicit scope.
- A required provider or external tool is unavailable: report the exact `doctor` diagnostic and remediation instead of claiming an equivalent analysis succeeded.
- A setup command would modify personal client config without explicit approval (an inspection request alone does not authorize setup changes).

## Rules
- Prefer static inspection when it answers the question; preserve original artifacts untouched and write all exports/evidence to a separate directory.
- Do not bypass licensing or access controls, and execute or modify a target only within explicit authorization.
- Keep evidence reproducible, bounded, and scoped; report partial coverage as partial.
- Hand off MCP server authoring to `mcp-server`, agent runtime design to `agent-engineering`, and vulnerability/secrets audits to `security-ops`.

## Challenge

Task: Trace a function through an obfuscated bundle.
Traps: Guessing intent; changing client config without approval.
Pass: Pseudocode cross-checked against xrefs or a runtime observation.

## Checklist
- [ ] Target, question, host OS, REA version, and inspection authority confirmed.
- [ ] Client/provider readiness (`doctor`) and a real target operation verified separately.
- [ ] Original artifact untouched; outputs saved outside the target directory with identity/digest recorded.
- [ ] Findings cite exact addresses/locations and distinguish observed facts from inference.
- [ ] Open native/browser sessions closed via lifecycle tool or CLI command.
- [ ] The narrowest inspection lane is chosen and its authority confirmed.
- [ ] Inventory (strings, modules, imports, metadata) taken before targeted xrefs or decompilation; queries bounded.
