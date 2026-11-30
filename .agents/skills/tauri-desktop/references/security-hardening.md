# Security hardening

## Contents

- Capability per window
- Scoped file access
- Command allow-list
- CSP and webview flags
- Shell, URLs, and sidecars
- Review commands

## Capability per window

Permissions live in `src-tauri/capabilities/*.json` and bind to window labels. One file per role keeps a settings window from inheriting the main window's power.

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "main-capability",
  "description": "Main window: dialogs and the export folder only",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "dialog:allow-save",
    {
      "identifier": "fs:allow-write-text-file",
      "allow": [{ "path": "$APPDATA/exports/**" }]
    },
    {
      "identifier": "fs:allow-write-text-file",
      "deny": [{ "path": "$APPDATA/exports/.keys/**" }]
    }
  ]
}
```

Rules: list only plugins the window uses; `deny` wins over `allow`; a window with no capability cannot call plugins at all. Capabilities for remote origins need `"remote": { "urls": [...] }`; avoid them, and never combine one with filesystem or shell permissions.

## Scoped file access

Prefer a Rust command that resolves the base directory itself (see `commands-and-state.md`) over a plugin grant. If a plugin grant is needed, scope with variables (`$APPDATA`, `$DOCUMENT`, `$RESOURCE`) and never `$HOME/**`. Permissions are per command: `fs:allow-read-text-file` does not imply write or delete.

## Command allow-list

Every command passed to `generate_handler!` is callable by all windows unless the build restricts it:

```rust
// src-tauri/build.rs
fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["save_report", "import_file"])),
    )
    .unwrap();
}
```

Adding a command now needs three edits (function, handler, manifest). That friction is the control: a CI check can diff the list against `generate_handler!`.

## CSP and webview flags

```json
{
  "app": {
    "security": {
      "csp": {
        "default-src": "'self'",
        "connect-src": "ipc: http://ipc.localhost",
        "img-src": "'self' asset: http://asset.localhost data:",
        "style-src": "'self' 'unsafe-inline'"
      },
      "freezePrototype": true
    }
  }
}
```

- `connect-src` needs `ipc:` and `http://ipc.localhost`, or every `invoke` fails. Tauri appends nonces and hashes for bundled assets at compile time.
- Add an origin only for a named need, and list the exact host.
- `withGlobalTauri: true` exposes the API on `window`; leave it off so XSS in a dependency cannot call it without importing.
- The isolation pattern (`app.security.pattern.use = "isolation"`) adds a sandboxed iframe that vets every IPC message; enable it when the frontend pulls many third-party packages.
- Sanitize any HTML the UI renders from files or the network (DOMPurify or a text-only render); CSP is the second line, not the first.

## Shell, URLs, and sidecars

- Open links with the `opener` plugin and allow only `https:` (and `mailto:` if needed) in its scope.
- Sidecars: declare the binary in `bundle.externalBin`, grant `shell:allow-execute` with a fixed `cmd`, fixed `args`, and a `validator` regex for any dynamic argument. Never pass UI text as the program name.
- In Rust, `std::process::Command::new(bin).args([...])` with an array; never `sh -c` with a joined string.
- Secrets (API tokens, refresh tokens) are read in Rust from the OS keychain (`keyring` crate) and used there; the frontend receives results, not keys.

## Review commands

```bash
rg -n 'allow-|"path"|"url"|"cmd"' src-tauri/capabilities
rg -n 'unwrap\(\)|expect\(|Command::new|std::fs::|tokio::fs::' src-tauri/src | head -n 60
cargo audit 2>/dev/null | tail -n 15   # or: cargo deny check advisories
```

Every hit in the second command needs an answer to: can a webview-supplied value reach this call, and where is it validated.
