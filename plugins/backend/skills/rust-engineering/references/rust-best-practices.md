# Rust Service Constraints & Traps

Pre-edit constraints for production Rust services (Tokio, Axum, Tonic).

## 1. Async & Tokio Traps

| Trap | Failure mode | Fix |
|---|---|---|
| Holding `std::sync::MutexGuard` across `.await` | Deadlocks or starves Tokio worker threads (and breaks `Send`) | Scope the lock block so the guard drops before `.await`, or use `tokio::sync::Mutex` only when locking across `.await` is unavoidable |
| Blocking I/O or CPU work inside `async fn` | Stalls all tasks scheduled on that worker thread | Offload with `tokio::task::spawn_blocking` or a dedicated thread pool |
| Unbounded `tokio::spawn` fan-out | Memory and downstream exhaustion under bursts | Bound concurrency with `tokio::sync::Semaphore` or `futures::stream::StreamExt::buffer_unordered(n)` |
| Fire-and-forget background tasks | Orphaned tasks leak resources and drop in-flight writes on exit | Track tasks in a `tokio::task::JoinSet` and signal shutdown with a `CancellationToken` |
| Missing downstream timeouts | One hung peer holds connections indefinitely | Wrap every external call in `tokio::time::timeout` and configure client connect/request timeouts |

## 2. Graceful Shutdown

Wire `tokio::signal::ctrl_c()` plus Unix `SIGTERM` to a shared cancellation token:
1. Stop accepting new connections (`with_graceful_shutdown`).
2. Cancel background workers and await `JoinSet` completion up to a hard drain deadline.
3. Flush telemetry and close DB/HTTP pools before process exit.

## 3. Error & Panic Boundaries

- Use `thiserror` for typed domain/library errors and `anyhow` only at binary entry points or top-level CLI/worker boundaries.
- Never `.unwrap()` or `.expect()` on network, user, env, or DB input; propagate with `?` and map to sanitized HTTP/gRPC status codes at the boundary.
- Treat `panic!` as a bug invariant, not control flow; ensure HTTP servers catch handler panics without poisoning shared locks.

## 4. Build, Lint & CPU Safety Gates

Run one Cargo invocation at a time and cap build parallelism to avoid `rustc` memory/CPU storms:

```bash
CARGO_BUILD_JOBS=2 cargo fmt --check
CARGO_BUILD_JOBS=2 cargo clippy --all-targets -- -D warnings
CARGO_BUILD_JOBS=2 cargo test
CARGO_BUILD_JOBS=2 cargo build --locked
```

- Never add `#[allow(clippy::...)]` without a narrow scope and written justification.
- Commit `Cargo.lock` for binaries/services and build with `--locked` in CI.

## References
- [The Rust Programming Language](https://doc.rust-lang.org/book/)
- [The Cargo Book](https://doc.rust-lang.org/cargo/)
