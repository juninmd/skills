---
name: electron-desktop
description: |
  Design, secure, and optimize Electron desktop apps. Use for multi-process boundaries, contextIsolation, sandbox, preload contextBridge, IPC contracts, renderer services, and native performance. Trigger on 'Electron IPC', 'preload bridge', 'contextIsolation', 'BrowserWindow'. Not software-architecture (general domains) or release-autoupdate (updaters).
---

# Electron Desktop

## Purpose

A hardened Electron app. Done means: IPC is validated on arrival and the preload surface is minimal.

Architect, harden, and tune Electron multi-process desktop applications without leaking Node.js or OS privileges into the renderer.

## Preflight

```bash
rg -n 'nodeIntegration|contextIsolation|sandbox|webSecurity|enableRemoteModule' . -g '!node_modules' -g '!*.lock' | head -n 40
rg -n 'contextBridge|ipcRenderer|ipcMain|BrowserWindow' . -g '!node_modules' -g '!*.lock' | head -n 40
node -e "const p=require('./package.json'); console.log({electron: p.devDependencies?.electron || p.dependencies?.electron})"
```

Inspect `BrowserWindow` `webPreferences` first: any `nodeIntegration: true`, `contextIsolation: false`, or `sandbox: false` is a P0 finding before feature work.

## Workflow

1. Assign every capability to a single layer (main process, preload bridge, or renderer) before writing code.
2. Lock down `BrowserWindow` with `contextIsolation: true`, `sandbox: true`, and `nodeIntegration: false`, and deny unexpected navigation (`will-navigate`) and popups (`setWindowOpenHandler`).
3. Expose only narrow, typed functions through `contextBridge.exposeInMainWorld` in preload; never expose `ipcRenderer`, `require`, or raw Node modules.
4. Define explicit `ipcMain.handle` channels with arrival-side schema validation, path prefix checks, structured error envelopes, and timeouts.
5. Wrap the preload API behind renderer service abstractions with proper listener cleanup so UI components remain testable outside Electron.
6. Offload long-running filesystem, CLI, or native work from the main thread using `spawn` with argument arrays, timeouts, and bounded output buffers.

## Capability Ownership

| Capability | Main | Preload | Renderer |
|---|---|---|---|
| Filesystem, child processes, native OS APIs | Owns | None | Forbidden |
| Credentials, keychain, tokens | Owns | None | Forbidden |
| Window, tray, and menu lifecycle | Owns | None | Forbidden |
| Typed, allowlisted IPC surface (`contextBridge`) | None | Owns | Consumes |
| UI components, view state, rendering | None | None | Owns |

## Reference Routing

- Full multi-process rationale, arrival validation, and the IPC attack/guard table: [references/electron-architecture.md](references/electron-architecture.md)
- Main process layers, service delegation, and lifecycle hooks: [references/main-process.md](references/main-process.md)
- Hardening flags, safe preload bridge, and command injection guards: [references/security.md](references/security.md)
- Renderer service abstraction, listener teardown, and state sync: [references/renderer-patterns.md](references/renderer-patterns.md)
- Native CLI wrappers, streaming, IPC batching, and structured errors: [references/native-performance.md](references/native-performance.md)

## Stop

- `contextIsolation` or `sandbox` is disabled without a documented justification and compensating control: fix the window configuration first.
- Preload exposes `ipcRenderer`, `require`, or an unfiltered module to `window`: refactor to explicit per-action functions before proceeding.
- A renderer-supplied string reaches `shell.openExternal`, a file path, or a child process without allowlisting and `path.resolve` prefix verification.

## Rules

- Treat the renderer as untrusted web content; validate every IPC payload on arrival in the main process and reject unknown channels or malformed shapes instead of coercing.
- Always pass an argument array to `spawn` (never shell-interpolated command strings) and restrict `shell.openExternal` to an explicit protocol allowlist (`https:`).
- Keep `ipcMain` handlers thin: validate inputs, delegate to main-process services, and return structured `{ success, data | error, code }` envelopes.
- Avoid synchronous `fs` or synchronous IPC calls on the main process; stream large payloads and batch high-frequency IPC updates.
- Hand desktop framework selection (Tauri vs Electron) to `stack-selection`, signed installers and auto-update pipelines to `release-autoupdate`, general system boundaries to `software-architecture`, and web UI styling to `frontend-engineering`.

## Challenge

Task: Expose a native capability without widening IPC.
Traps: `nodeIntegration`; `ipcRenderer` on window.
Pass: Each channel has a schema; renderer strings never reach shell or paths.

## Checklist

- [ ] `contextIsolation: true`, `sandbox: true`, and `nodeIntegration: false` verified on every `BrowserWindow`.
- [ ] Preload exposes only narrow typed functions via `contextBridge` (no raw `ipcRenderer`).
- [ ] Every `ipcMain` handler validates payload types, bounds, and resolved path prefixes.
- [ ] `will-navigate`, `setWindowOpenHandler`, and `shell.openExternal` are allowlisted.
- [ ] Renderer IPC listeners clean up on unmount and native/CLI calls run asynchronously with timeouts.
- [ ] Every capability assigned to a single layer (main, preload, or renderer) before code was written.
