---
name: rust-engineering
description: |
  Build, review, fix Rust services and libraries: ownership and borrow errors, idiomatic APIs, unsafe blocks, Result and thiserror, Tokio fan-out, timeouts, shutdown, clippy, Axum or Tonic. Trigger on 'fix this Rust borrow error', 'tokio task leak', 'clippy fails', 'idiomatic Rust', 'unsafe block'. Not go-engineering, dotnet-engineering, tauri-desktop, or performance-engineering.
---

# Rust Engineering

## Purpose

A Rust service that shuts down cleanly. Done means: fmt, clippy with `-D warnings`, tests, and a locked build pass, and the failure path ran.

**Not this skill:** Go (`go-engineering`), .NET (`dotnet-engineering`), Tauri apps (`tauri-desktop`), Bun, Node, or Python services (`backend-systems`), Python libraries and language work (`python-engineering`), measured bottlenecks (`performance-engineering`), or choosing the language (`stack-selection`).

## Preflight

```bash
rg --files -g Cargo.toml -g rust-toolchain.toml -g '.cargo/config.toml' -g '!target' | head -n 20
cargo --version && rustc --version
rg -n 'edition|rust-version|\[workspace\]|tokio|axum|tonic' Cargo.toml | head -n 15
```

Keep the repo's edition, runtime, and web framework. Cap build parallelism with `CARGO_BUILD_JOBS=2` on small machines; unbounded `rustc` fan-out exhausts memory.

## Workflow

1. Run `cargo check` and read the first error fully; fix ownership design before adding clones ([borrow-and-error-fixes.md](references/borrow-and-error-fixes.md)).
2. Model failures: a `thiserror` enum per module boundary, `anyhow` only at the binary edge, `?` everywhere else.
3. For each async task decide owner, deadline, and cancel path: `JoinSet` for ownership, `timeout` per external call, `Semaphore` for fan-out, a `CancellationToken` for shutdown ([shutdown-and-limits.md](references/shutdown-and-limits.md)).
4. Keep locks short: a `std::sync::Mutex` guard must drop before any `.await`; use `spawn_blocking` for blocking or CPU work.
5. Write the failing test first (a timeout, a cancelled job, a rejected input), then the fix.
6. Run the gates below and exercise the failure path with real output.
7. Report anything not run; hand delivery to `finishing-dev`.

## Decisions

| Situation | Choose | Avoid |
|---|---|---|
| Shared mutable state, short sections | `std::sync::Mutex` | `tokio::sync::Mutex` by default |
| Lock held across `.await` | `tokio::sync::Mutex`, or restructure | `std` guard across `.await` |
| Many concurrent calls | `Semaphore` or `buffer_unordered(n)` | Unbounded `tokio::spawn` loop |
| Background work | `JoinSet` plus token | Fire-and-forget `spawn` |
| Library error | `thiserror` enum | `Box<dyn Error>` in public API |
| Binary entry error | `anyhow` with `.context` | `unwrap()` |
| Parameter only read or mutated in place | `&str`, `&[T]`, `&mut T` | Owned `String`/`Vec<T>` to dodge a borrow |
| Distinct IDs or units | Newtype `struct UserId(u64)` | Bare `u64`/`usize` passed together |
| `unsafe` needed | Safe wrapper, `// SAFETY:`, Miri | Uncommented `unsafe` or a blanket ban |
| Lint you disagree with | Fix, or narrow `#[allow]` with a reason | Crate-wide `#![allow(clippy::all)]` |

## Gates

```bash
CARGO_BUILD_JOBS=2 cargo fmt --check
CARGO_BUILD_JOBS=2 cargo clippy --all-targets -- -D warnings
CARGO_BUILD_JOBS=2 cargo test
CARGO_BUILD_JOBS=2 cargo build --locked
cargo audit 2>/dev/null || cargo deny check advisories   # when installed
```

Commit `Cargo.lock` for binaries and services; CI builds with `--locked`.

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task. Pre-edit traps for Tokio, Axum, and Tonic: [rust-best-practices.md](references/rust-best-practices.md). When writing or reviewing idiomatic APIs, clones, newtypes, iterators, unsafe/Miri, or clippy/proptest/docs hygiene: [idiomatic-rust.md](references/idiomatic-rust.md).

## Stop

- A gate fails or the toolchain is missing: report it before claiming done.
- A task, handle, or channel has no cancel or drain path.
- New `unsafe` arrives without a `// SAFETY:` comment and a Miri (or documented-exception) plan, a `Mutex` is held across `.await`, or a blanket `#[allow]` is added.
- The change would migrate the framework or runtime.

## Rules

- Never `unwrap()` or `expect()` on external input; propagate with `?` and map at the boundary.
- Never block inside `async fn`; offload with `spawn_blocking`.
- Wrap every external call in a deadline.
- Treat `panic!` as a bug, not control flow, and make sure a handler panic cannot poison shared locks.
- Every new `unsafe` block has a `// SAFETY:` comment and a Miri run or documented exception.
- Hand profiling to `performance-engineering` and dependency audits to `security-ops`.

## Challenge

Task: Make a worker pool stop within two seconds of SIGTERM when one peer hangs.
Traps: `tokio::spawn` without ownership; a `std` mutex guard across `.await`; no deadline on the peer call; `sleep` to hide the race.
Pass: A test with a 5-second peer finishes the drain inside the deadline and reports the timeout; clippy is clean under `-D warnings`.

## Checklist

- [ ] Edition, runtime, and framework unchanged unless asked.
- [ ] Errors are typed at boundaries; no `unwrap()` on external input.
- [ ] Every spawned task has an owner, a deadline, and a cancel path.
- [ ] No std guard across `.await`; blocking work is offloaded.
- [ ] fmt, clippy `-D warnings`, test, and `--locked` build pass.
- [ ] The failure path was exercised.
- [ ] Its real output is recorded in the report.
