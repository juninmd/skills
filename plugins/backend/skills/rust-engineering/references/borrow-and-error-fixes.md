# Borrow errors and error types

## Contents

- Read the error first
- Common borrow-checker shapes
- Error types at boundaries

## Read the error first

`cargo check` shows the exact lifetimes and the line where the borrow starts, not just where it conflicts. Fix the ownership design, not the symptom: add `.clone()` only when a copy is semantically right and cheap.

## Common borrow-checker shapes

| Error shape | Cause | Fix |
|---|---|---|
| E0382 use of moved value | Value moved into a function or closure | Pass `&T`, restructure so one owner remains, or `Arc<T>` for shared ownership across tasks |
| E0502 mutable and immutable borrow | Reading from a collection while pushing to it | Collect indices or keys first, then mutate; or split the struct into disjoint fields |
| E0499 two mutable borrows | Two `&mut self` calls overlapping | Narrow the first borrow's scope; return owned data instead of a reference |
| E0597 does not live long enough | Reference outlives its owner, often in a spawned task | `tokio::spawn` needs `'static`: move owned data in, or use `Arc` |
| `future cannot be sent between threads` | A `!Send` value (guard, `Rc`) lives across `.await` | Drop it before the await, or use a `Send` equivalent |
| Lifetime annotations spreading | A struct stores borrowed data | Store owned `String` or `Arc<str>` unless profiling proves the copy matters |

## Error types at boundaries

- Library and domain code: `thiserror` enum, one variant per failure the caller can act on.
- Binary entry points and top-level tasks: `anyhow::Result` with `.context("what was being done")`.
- Never `unwrap()` or `expect()` on network, user, env, or DB input; `expect` is acceptable for startup invariants with a message that names the invariant.
- Map errors to a status code at the edge only (HTTP or gRPC layer), and log the source chain once there.
