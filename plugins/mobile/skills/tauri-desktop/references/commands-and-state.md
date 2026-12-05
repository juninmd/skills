# Commands, state, and streaming

## Contents

- Command with a typed error
- Managed state
- Streaming with a Channel
- Large payloads
- Blocking work
- Calling from the frontend

## Command with a typed error

Return one serializable enum so the frontend can branch on `kind` instead of parsing strings.

```rust
use serde::Serialize;

#[derive(Debug, thiserror::Error, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum AppError {
    #[error("path is outside the allowed folder")]
    PathNotAllowed(String),
    #[error("io failure: {0}")]
    Io(String),
}

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self { Self::Io(e.to_string()) }
}

// src-tauri/src/commands/export.rs
#[tauri::command]
pub async fn save_report<R: tauri::Runtime>(app: tauri::AppHandle<R>, name: String, body: String) -> Result<(), AppError> {
    use tauri::Manager;
    let dir = app.path().app_data_dir().map_err(|e| AppError::Io(e.to_string()))?;
    let target = dir.join(&name);
    // reject "../" and absolute names before touching the disk
    if target.parent() != Some(dir.as_path()) { return Err(AppError::PathNotAllowed(name)); }
    tokio::fs::create_dir_all(&dir).await?;
    tokio::fs::write(target, body).await?;
    Ok(())
}
```

Register once, with the module path:

```rust
// src-tauri/src/lib.rs
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![commands::export::save_report])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

`thiserror::Error` plus `Serialize` on the same enum is fine when each variant carries a `String`; with `#[from]` fields, serialize through a separate `ErrorKind` as in the Tauri docs.

## Managed state

```rust
use std::sync::Mutex;
use tauri::{Manager, State};

#[derive(Default)]
pub struct Settings { pub theme: String }

#[tauri::command]
fn set_theme(state: State<'_, Mutex<Settings>>, theme: String) {
    state.lock().unwrap().theme = theme; // guard dropped before any await
}

// in run():
// .setup(|app| { app.manage(Mutex::new(Settings::default())); Ok(()) })
```

- `manage` wraps the value in an `Arc`: do not add your own.
- The type in `State<'_, T>` must match the managed type exactly (`Mutex<Settings>`, not `Settings`), or the command panics at call time.
- Use `tokio::sync::Mutex` only when the guard is held across an `.await`; otherwise a `std` mutex is cheaper.
- A poisoned `std` mutex after a panic: prefer `lock().map_err(...)` over `unwrap()` in commands that must not crash the app.

## Streaming with a Channel

```rust
use tauri::ipc::Channel;

#[derive(Clone, Serialize)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
pub enum Progress { Started { total: u64 }, Chunk { done: u64 }, Finished }

#[tauri::command]
pub async fn import_file(path: String, on_event: Channel<Progress>) -> Result<(), AppError> {
    on_event.send(Progress::Started { total: 100 }).ok();
    for done in (10..=100).step_by(10) {
        on_event.send(Progress::Chunk { done }).ok();
    }
    on_event.send(Progress::Finished).ok();
    Ok(())
}
```

```ts
import { invoke, Channel } from '@tauri-apps/api/core';
const onEvent = new Channel<Progress>();
onEvent.onmessage = (m) => { /* switch on m.event */ };
await invoke('import_file', { path, onEvent });
```

`send(...).ok()` ignores a closed channel (window closed); stop the loop when `send` fails instead of working for nobody. Events (`app.emit`) are for low-frequency broadcasts; they serialize to JSON and reach every listener.

## Large payloads

A `Vec<u8>` return becomes a JSON number array. Return raw bytes instead:

```rust
#[tauri::command]
fn read_blob() -> tauri::ipc::Response { tauri::ipc::Response::new(vec![0u8; 1024]) }
```

On the JS side the result is an `ArrayBuffer`.

## Blocking work

A command without `async` runs on the main thread and freezes the window. CPU or sync-I/O work goes to a blocking pool:

```rust
#[tauri::command]
async fn hash_file(path: String) -> Result<String, AppError> {
    tauri::async_runtime::spawn_blocking(move || -> Result<String, AppError> {
        let bytes = std::fs::read(&path)?;
        Ok(format!("{}", bytes.len())) // replace with the real digest
    })
    .await
    .map_err(|e| AppError::Io(e.to_string()))?
}
```

## Calling from the frontend

```ts
import { invoke } from '@tauri-apps/api/core';
type AppError = { kind: 'pathNotAllowed' | 'io'; message: string };

export async function saveReport(name: string, body: string): Promise<void> {
  try { await invoke('save_report', { name, body }); }
  catch (e) { throw e as AppError; }
}
```

Keep every `invoke` in one module so a rename touches one file and the IPC tests map to one wrapper per command.
