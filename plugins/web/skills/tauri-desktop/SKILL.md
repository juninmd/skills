---
name: tauri-desktop
description: |
  Build, secure, and test Tauri 2 apps (Rust core, system webview). Use for #[tauri::command], State, Channel streaming, capabilities, permission scopes, CSP, mock-runtime IPC tests, webview differences. Trigger on 'tauri.conf.json', 'capabilities', 'invoke handler'. Not release-autoupdate (updater signing) or stack-selection (framework choice).
---

# Tauri Desktop

## Purpose

A Tauri 2 app whose webview can call only what it must. Done means: every command is typed and tested, every window has a least-privilege capability, and `cargo clippy` and the mock-runtime tests pass.

Frontend is untrusted web content; the Rust core owns files, processes, secrets, and the network. Pick Tauri over Electron through `stack-selection`.

## Preflight

```bash
cargo tauri info 2>/dev/null | rg -i 'tauri|rustc|webview|node' | head -n 12
rg -n '"identifier"|"windows"|"permissions"|"remote"' src-tauri/capabilities | head -n 40
rg -n 'invoke_handler|generate_handler|\.manage\(|AppManifest' src-tauri | head -n 20
rg -n '"csp"|withGlobalTauri|freezePrototype|dangerousRemoteDomainIpcAccess' src-tauri/tauri.conf.json
```

Run `rustc --version` and `cargo tauri --version` before adding plugins: the `fs` plugin needs Rust 1.94 or newer. Layout, Vite wiring, and plugin scopes are in [frontend-and-setup.md](references/frontend-and-setup.md).

Tauri 1 markers (`allowlist`, `tauri::api`, `@tauri-apps/api/tauri`) mean a v1 app: stop and plan the v2 migration first. Wide grants (`fs:default` with `$HOME/**`, `shell:allow-execute` without args, `"csp": null`, a `remote` capability on `*`) are P0 findings.

## Workflow

1. Confirm the `src-tauri/src/lib.rs` layout and Vite wiring against [frontend-and-setup.md](references/frontend-and-setup.md), then decide the owner for each capability: Rust command, official plugin (scoped), or frontend only. Default to a Rust command with a typed signature over a broad plugin permission.
2. Write the command: `#[tauri::command]`, owned arguments, `Result<T, AppError>` with a `Serialize` error enum, no `unwrap()`. Register it once in `generate_handler!`. See [commands-and-state.md](references/commands-and-state.md).
3. Share state with `.manage()` and `State<'_, T>`: `std::sync::Mutex` for short sync sections, `tokio::sync::Mutex` only when a guard crosses an `.await`. Never block the main thread: use `async` commands or `spawn_blocking`.
4. Stream progress with `Channel<T>` per call; use events only for app-wide broadcasts.
5. Grant access: one file per window role in `src-tauri/capabilities/`, explicit `windows`, scoped `allow`/`deny` paths, and a build-time allow-list through `AppManifest::commands`. See [security-hardening.md](references/security-hardening.md).
6. Set a strict CSP, no `withGlobalTauri`, and `freezePrototype: true`; load no remote content into a window that holds capabilities.
7. Test below the GUI with `tauri::test` and `get_ipc_response`; add one `tauri-driver` smoke test on Linux or Windows. See [quality-gates.md](references/quality-gates.md).
8. Gate CI with `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, and a release build; measure binary size and idle CPU before and after.
9. Hand signing, `latest.json`, and the updater to `release-autoupdate`.

## Decisions

| Need | Use | Avoid |
|---|---|---|
| Read or write app files | Rust command + `app.path()` dirs + scoped `fs` | `fs:allow-*` on `$HOME/**` |
| Open a URL or file | `opener` plugin with a scheme scope | `shell:allow-open` with a wildcard |
| Run a binary | `shell` sidecar with fixed args and validators | Command strings built from UI input |
| Big payload to JS | `tauri::ipc::Response` (raw bytes) | `Vec<u8>` (serialized as a JSON array) |
| Progress or log stream | `Channel<T>` | `emit` in a hot loop |
| Secrets and tokens | OS keychain via the `keyring` crate, read in Rust | `localStorage`, `tauri.conf.json`, frontend env vars |
| Cross-window broadcast | `app.emit` with a typed payload | Polling from each window |
| Typed TS bindings | `tauri-specta` (check the Tauri 2 compatible version) or hand-written wrappers | Untyped `invoke('name', {...})` scattered in components |
| Add a plugin | `pnpm tauri add fs`, then grant `fs:allow-read-text-file` in the window capability | Installing the crate without a capability grant |
| Project layout | `src-tauri/src/lib.rs` `run()` plus a thin `main.rs` calling `app_lib::run()` | Logic in `main.rs` or a command at the crate root |
| Migrating a v1 app | `pnpm tauri migrate` on a clean branch, then a per-window permission review | Hand-porting `allowlist` to `core:default` |

## Stop

- A capability grants `core:default` plus broad `fs`, `shell`, or `http` scopes to a window that renders third-party or remote content.
- A command takes a path, URL, or argument list from the webview and uses it without canonicalizing and checking it against an allowed root.
- `"csp": null`, `dangerousDisableAssetCspModification`, or `dangerousRemoteDomainIpcAccess` is set without a written reason.
- The frontend is not responding because a sync command or a held `Mutex` blocks the main thread.
- A fix needs `unsafe`, a vendored plugin fork, or `--no-verify` to pass: report instead of forcing it.

## Rules

- Rust snake_case arguments arrive as camelCase keys from JS; a mismatch fails at runtime, so cover each command with an IPC test.
- Define commands in a module: a root command cannot be `pub` and breaks `crate::cmd` paths in tests, while a module command must be `pub`; names are unique because JS calls the bare name. Register `module::cmd`.
- An installed plugin is inert until a capability grants its permission; add the specific `fs:allow-*` or `fs:default` to the window that needs it and scope it.
- Async commands with borrowed arguments (`&str`, `State<'_, T>`) must return `Result`.
- Validate on arrival in Rust even when the capability already restricts the command; capabilities gate who may call, not what they send.
- Resolve paths with `app.path()` (`app_data_dir`, `app_config_dir`); never hardcode `C:\` or `/home`.
- WebView2, WKWebView, and WebKitGTK differ: check each CSS or JS feature against all three before relying on it.
- Do not hand-edit `src-tauri/gen/` or `Cargo.lock`; regenerate them.

## Challenge

Task: Let the UI save a user-chosen export file and show progress, without a broad `fs` grant.
Traps: `fs:allow-write-file` on `$HOME/**`; `emit` per chunk; `unwrap()` on a dialog result; command defined at the crate root.
Pass: A scoped command writes only inside the chosen path via the dialog plugin, streams through a `Channel`, returns a serialized `AppError`, and an IPC test rejects a path outside the scope.

## Checklist

- [ ] `cargo tauri info` shows Tauri 2 and the toolchain; no v1 APIs remain.
- [ ] Each window label has exactly one capability file with scoped permissions and no unused plugin.
- [ ] `AppManifest::commands` lists the commands the webview may call.
- [ ] Each plugin in `src-tauri/Cargo.toml` is registered in the Builder and granted by a scoped capability.
- [ ] CSP is set; `withGlobalTauri` is off; no remote origin holds IPC access.
- [ ] Every command returns a typed, serializable error and has an IPC test, including one rejected input.
- [ ] No blocking call runs on the main thread; long work uses `async`, `spawn_blocking`, or a `Channel`.
- [ ] `cargo fmt --check`, `cargo clippy -- -D warnings`, and `cargo test` pass.
- [ ] Release build size and idle CPU are recorded against the previous build.
- [ ] Signing, `latest.json`, and the updater are handed to `release-autoupdate`.
