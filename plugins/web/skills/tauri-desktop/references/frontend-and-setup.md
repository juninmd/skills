# Project setup: layout, frontend, plugins, migration

## Contents

- Project layout
- Vite integration
- Plugin installation
- Capability loading and matching
- Version notes
- v1 to v2 migration
- Wrong -> right

## Project layout

`src-tauri/src/lib.rs` holds `#[cfg_attr(mobile, tauri::mobile_entry_point)] pub fn run()` and the Builder; `src-tauri/src/main.rs` is a thin shim. The full `run()` example is in [commands-and-state.md](commands-and-state.md).

```rust
// src-tauri/src/main.rs
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    app_lib::run();
}
```

`src-tauri/Cargo.toml` must set `[lib] name = "app_lib"` and `crate-type = ["staticlib", "cdylib", "rlib"]`.

Command visibility depends on placement, and the rule is easy to invert:

- In `lib.rs`, a `#[tauri::command]` must not be `pub`.
- In any other module, it must be `pub`.
- Names must be unique across modules: registering `commands::export::save_report` means JS calls `invoke("save_report")`; the `module::` prefix is ignored, so two modules with `save_report` collide.
- Keep command bodies in modules and test them directly.

## Vite integration

`tauri.conf.json` owns the dev/build contract:

```json
{
  "build": {
    "devUrl": "http://localhost:1420",
    "frontendDist": "../dist",
    "beforeDevCommand": "pnpm dev",
    "beforeBuildCommand": "pnpm build"
  },
  "app": { "withGlobalTauri": false }
}
```

`build.devUrl` must match the Vite port; `build.frontendDist` is relative to `src-tauri` (`../dist`) or an absolute URL. `app.withGlobalTauri` defaults to `false`: import the npm packages instead of reading `window.__TAURI__`.

```ts
// vite.config.ts
import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: process.env.TAURI_ENV_PLATFORM == "windows" ? "chrome105" : "safari13",
    minify: !process.env.TAURI_ENV_DEBUG ? "esbuild" : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
});
```

- `strictPort: true` fails loudly instead of moving the server away from `devUrl`.
- `clearScreen: false` keeps Rust compiler errors visible.
- `server.host` plus the `1421` HMR block is what makes iOS device development work; do not hardcode a LAN IP.
- `server.watch.ignored` stops a Rust rebuild from retriggering the frontend watcher.
- `TAURI_ENV_PLATFORM` and `TAURI_ENV_DEBUG` are injected by the CLI; the target and minify branches keep old WebKit working and debug builds readable.
- An asset path assembled at runtime (`new URL("./" + name, import.meta.url)`) is not emitted by the bundler. Import the asset statically so it exists in the packaged app.

Imports in v2: `invoke`, `Channel`, `convertFileSrc` from `@tauri-apps/api/core`; `getCurrentWebviewWindow` and `WebviewWindow` from `@tauri-apps/api/webviewWindow`; `listen` from `@tauri-apps/api/event`. Each plugin is its own package, such as `@tauri-apps/plugin-fs` and `@tauri-apps/plugin-dialog`.

## Plugin installation

```bash
pnpm tauri add fs
```

The CLI adds `tauri-plugin-fs` to `Cargo.toml`, registers `.plugin(tauri_plugin_fs::init())` in the Builder, and installs `@tauri-apps/plugin-fs`. Manual path: `cargo add tauri-plugin-fs`, register in the Builder, `pnpm add @tauri-apps/plugin-fs`. Registration alone exposes nothing to the frontend. A capability must grant the permission:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "main-capability",
  "windows": ["main"],
  "permissions": [
    { "identifier": "fs:allow-read-text-file", "allow": [{ "path": "$APPDATA/*" }] }
  ]
}
```

- A permission is a bare string (`fs:default`) or an object with `allow` and `deny`; `deny` always wins.
- `fs:scope` is a separate global scope that applies to every fs command, not just one.
- Globs do not match dotfiles or dot-directories unless the pattern spells the dot out: `requireLiteralLeadingDot` defaults to `true` on Unix. Turning it off is a security trade-off, not a convenience flag.
- The fs plugin documentation requires Rust 1.94 or newer. Check `rustc --version` and the crate's `rust-version` before adding it.

## Capability loading and matching

- Every file in `src-tauri/capabilities/` is enabled by default. If `app.security.capabilities` in `tauri.conf.json` lists identifiers or inline objects, only those apply.
- A webview that matches no capability gets no IPC access at all; several capabilities targeting one window are combined and permissions are additive. Split files for clarity, not for containment.
- Match windows by label globs in `windows` or `webviews`. Labels, not titles, are the boundary.
- `platforms` narrows a capability, for example `["linux", "macOS", "windows"]` or `["iOS", "android"]`.
- `remote.urls` grants IPC to remote origins. Treat it as high risk and keep the narrowest URL and permission set; see [security-hardening.md](security-hardening.md).
- Capabilities do not protect against insecure Rust code in commands, overly broad scopes, or a webview zero-day. `AppManifest::commands` restricts which app commands exist for the ACL.

## Version notes

- Tauri core is `2.13.0` (Dec 2026); the current docs describe Vite 8. Re-check `cargo tauri --version` before copying config.
- `tauri-specta` has no stable v2 release; the latest is `2.0.0-rc.29`. Check crates.io before pinning. If used, pin the exact RC (`=2.0.0-rc.29`) and commit the generated bindings so IPC changes appear in the diff. Without specta, put hand-written wrappers in one `src/lib/ipc.ts` so a rename touches one file.

## v1 to v2 migration

Run `pnpm tauri migrate` (or `cargo tauri migrate`) on a clean git branch, then review every move. The command ports config and code; it cannot judge permission intent.

| v1 | v2 |
|---|---|
| `tauri` config key | `app` |
| `build.devPath` | `build.devUrl` |
| `build.distDir` | `build.frontendDist` |
| `allowlist` entries | capabilities plus per-plugin permissions |
| `tauri::api::*` | the matching plugin crate |
| `@tauri-apps/api/tauri` | `@tauri-apps/api/core` |
| `@tauri-apps/api/window` for `WebviewWindow` | `@tauri-apps/api/webviewWindow` |

Do not hand-port `allowlist` to `core:default` in one sweep. Grant only what each window needs, then exercise each feature to find a missing permission; a denied call at test time is cheaper than a window holding filesystem and shell access it never uses.

## Wrong -> right

| Wrong | Right |
|---|---|
| Fixed Vite port without `strictPort` | `strictPort: true` matching `build.devUrl` |
| `import { invoke } from "@tauri-apps/api/tauri"` | `import { invoke } from "@tauri-apps/api/core"` |
| `withGlobalTauri: true` plus the npm API | `withGlobalTauri: false` and package imports |
| `core:default` and `fs:default` on every window | One capability per window with specific `fs:allow-*` |
| `pub fn` command in `lib.rs` | No `pub` in `lib.rs`; `pub` in modules |
| `tauri migrate` on a dirty tree | Run it on a clean branch and review the diff |
| `fs:scope` of `$HOME/**` for convenience | `$APPDATA/*` or the narrowest real path |
| `devUrl` bound to a LAN host without intent | Keep localhost unless device testing needs the LAN |
| `remote.urls` with a wildcard host | Exact origin plus the smallest permission set |

## Sources

- Tauri v2 Vite integration - https://v2.tauri.app/start/frontend/vite/ - port, HMR, environment, and build-target settings adapted for the Vite block.
- Tauri v2 capabilities - https://v2.tauri.app/security/capabilities/ - matching, union, platform, remote, and non-protection rules.
- Tauri v2 capability reference - https://v2.tauri.app/reference/acl/capability/ - default enablement and explicit capability selection.
- Tauri v2 file system plugin - https://v2.tauri.app/plugin/file-system/ - install flow, scopes, dotfile behavior, and Rust version.
- Tauri v2 migration guide - https://v2.tauri.app/start/migrate/from-tauri-1/ - config and API key mapping.
- Tauri v2 calling Rust - https://v2.tauri.app/develop/calling-rust/ - lib.rs layout, crate types, and command visibility.
- Tauri v2 release versions - https://v2.tauri.app/release/tauri/all-versions/ - 2.13.0 version note.
- tauri-specta - https://github.com/specta-rs/tauri-specta - RC pinning and committed bindings guidance.
- pedronauck skills - https://github.com/pedronauck/skills - v2 setup and migration checklist structure, rewritten for this skill.
