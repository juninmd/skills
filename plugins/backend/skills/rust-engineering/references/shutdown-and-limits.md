# Bounded fan-out, deadlines, and drain (compiled and run)

## Contents

- The pattern
- Why each line is there
- Failure test

## The pattern

Bounded concurrency with `Semaphore`, a deadline per call, a shared `CancellationToken`, tasks owned by a `JoinSet`, and a drain deadline. Needs `tokio` (`rt-multi-thread`, `macros`, `time`, `sync`), `tokio-util`, `thiserror`.

```rust
use std::{sync::Arc, time::Duration};
use tokio::{sync::Semaphore, task::JoinSet, time::timeout};
use tokio_util::sync::CancellationToken;

#[derive(Debug, thiserror::Error)]
enum JobError {
    #[error("timed out after {0:?}")]
    Timeout(Duration),
    #[error("cancelled")]
    Cancelled,
}

async fn run_job(id: u32, cancel: CancellationToken, limit: Arc<Semaphore>) -> Result<u32, JobError> {
    let _permit = limit.acquire_owned().await.expect("semaphore closed");
    tokio::select! {
        _ = cancel.cancelled() => Err(JobError::Cancelled),
        r = timeout(Duration::from_millis(200), call_peer(id)) =>
            r.map_err(|_| JobError::Timeout(Duration::from_millis(200))),
    }
}

#[tokio::main]
async fn main() {
    let cancel = CancellationToken::new();
    let limit = Arc::new(Semaphore::new(4));
    let mut tasks = JoinSet::new();
    for id in 0..16 { tasks.spawn(run_job(id, cancel.clone(), limit.clone())); }

    let drain = async {
        let mut ok = 0;
        while let Some(res) = tasks.join_next().await {
            if matches!(res, Ok(Ok(_))) { ok += 1; }
        }
        ok
    };
    let ok = timeout(Duration::from_secs(2), drain).await.expect("drain deadline");
    println!("completed={ok}");
    cancel.cancel();
}
```

## Why each line is there

- `Semaphore` caps concurrent work; `tokio::spawn` in a loop does not.
- `timeout` on every external call; without it one hung peer pins a permit forever.
- `select!` on `cancelled()` makes shutdown prompt instead of waiting for the call.
- `JoinSet` owns the tasks: dropping it aborts them, and `join_next` surfaces panics as `Err(JoinError)`.
- The drain deadline turns "wait forever for a stuck task" into a loud failure.
- In a real service, trigger `cancel.cancel()` from `tokio::signal::ctrl_c()` and a Unix `SIGTERM` stream, then stop the listener first (`with_graceful_shutdown`).

## Failure test

Make `call_peer` sleep 5 seconds and assert the drain finishes within the deadline with `JobError::Timeout` for each job. A version that passes without the `timeout` wrapper is not testing the path.
