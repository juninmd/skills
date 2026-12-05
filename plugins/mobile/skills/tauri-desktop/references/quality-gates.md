# Quality gates: tests, CI, webviews, size

## Contents

- Unit and IPC tests without a GUI
- End-to-end smoke
- CI job
- Webview differences
- Size and idle cost

## Unit and IPC tests without a GUI

`tauri::test` runs the app on a mock runtime, so command logic, argument names, and error shapes are tested without a window. Enable the feature in `[dev-dependencies]`: `tauri = { version = "2", features = ["test"] }`. A command that takes `AppHandle` should be generic (`AppHandle<R: tauri::Runtime>`) so the mock runtime can call it.

```rust
#[cfg(test)]
mod tests {
    use tauri::test::{mock_builder, mock_context, noop_assets, get_ipc_response, INVOKE_KEY};
    use tauri::webview::InvokeRequest;
    use tauri::WebviewWindowBuilder;

    fn app() -> tauri::App<tauri::test::MockRuntime> {
        mock_builder()
            .invoke_handler(tauri::generate_handler![crate::commands::export::save_report])
            .build(mock_context(noop_assets()))
            .unwrap()
    }

    #[test]
    fn rejects_name_outside_app_dir() {
        let app = app();
        let w = WebviewWindowBuilder::new(&app, "main", Default::default()).build().unwrap();
        let req = InvokeRequest {
            cmd: "save_report".into(),
            callback: tauri::ipc::CallbackFn(0),
            error: tauri::ipc::CallbackFn(1),
            url: "tauri://localhost".parse().unwrap(), // a local origin, or the call is rejected as "not allowed"
            body: tauri::ipc::InvokeBody::Json(serde_json::json!({ "name": "../evil", "body": "x" })),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.into(),
        };
        let err = get_ipc_response(&w, req).unwrap_err();
        // assert the kind: a bare is_err() also passes on an ACL or argument-name failure
        assert_eq!(err["kind"], "pathNotAllowed");
    }
}
```

Verified against tauri 2.13 with `default-features = false, features = ["test"]` (no GTK needed for the mock runtime itself); `InvokeRequest` fields can change between minors, so re-check after an upgrade. Keep this one test as the template. Put business logic in plain functions and test them directly; keep commands thin.

## End-to-end smoke

`tauri-driver` speaks WebDriver to the real app. It supports Linux and Windows only; macOS has no WKWebView driver, so cover macOS with the mock-runtime tests and a manual release check.

```bash
cargo install tauri-driver --locked
pnpm tauri build --debug --no-bundle
# Linux needs a display: xvfb-run -a <your wdio/selenium command>
```

Keep one smoke flow: app starts, main window shows the title, one command round-trips. More than that gets flaky and slow.

## CI job

```yaml
- run: sudo apt-get update && sudo apt-get install -y libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf
- uses: dtolnay/rust-toolchain@stable
  with: { components: "clippy, rustfmt" }
- uses: Swatinem/rust-cache@v2
  with: { workspaces: src-tauri }
- run: cargo fmt --manifest-path src-tauri/Cargo.toml --check
- run: cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
- run: cargo test --manifest-path src-tauri/Cargo.toml
```

Pin actions by SHA per repository policy. Linux needs `libwebkit2gtk-4.1`, not 4.0 (that was Tauri 1). Run Windows and macOS legs for builds when the app ships there.

## Webview differences

| Engine | Platform | Check before using |
|---|---|---|
| WebView2 (Chromium) | Windows | Runtime version on user machines; installer bootstrapper mode |
| WKWebView | macOS, iOS | Newer CSS and JS land with the OS; old macOS lags |
| WebKitGTK | Linux | Oldest engine of the three; GPU and Wayland quirks |

Rule: a web feature is allowed only if it works in the oldest engine you support. Test the Linux build for layout and scroll behavior, and do not assume `window.open`, drag and drop, or file dialogs behave the same.

## Size and idle cost

```toml
# src-tauri/Cargo.toml
[profile.release]
codegen-units = 1
lto = true
opt-level = "s"
panic = "abort"
strip = true
```

```bash
pnpm tauri build && ls -l src-tauri/target/release/<app-binary>
cargo tree -d | head -n 30        # duplicated crates
cargo tree -e features -i tauri | head -n 20
```

Drop unused Tauri and plugin features, remove unused plugins and their permissions together, and record binary size in the PR. For a tray app, idle CPU is the metric: no timers or polling in the webview while hidden; see `performance-engineering` desktop idle guidance.
