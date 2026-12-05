# Idiomatic Rust

Checklist for writing and reviewing Rust in libraries, binaries, and game/engine crates. Apply it before reaching for clones or `unsafe`, and again on the diff.

## Contents

- API and ownership
- Errors and panics
- Unsafe policy
- Tests, docs, and lints
- Performance hygiene
- Concurrency pointers
- Before finishing

## API and ownership

| Smell | Fix |
|---|---|
| `.clone()` added to quiet the borrow checker | Borrow, restructure, or split the struct; clone only when a copy is semantically required and cheap, `Arc` for shared ownership across tasks |
| Hand-rolled index loop over a collection | Iterator and adapter chain when it stays readable; collect keys first only when mutation forces it |
| Owned `String`/`Vec<T>` parameter that is only read | Take `&str`/`&[T]`; take `&mut T` for in-place writes; own only when storing or consuming |
| Bare `u64`/`usize` IDs and units passed together | Newtype (`struct UserId(u64)`) so they cannot be swapped |
| Unnameable return type (closure, iterator chain) | `impl Trait` in return position |
| Trait bound is the contract | `impl Trait` in argument position, e.g. `impl IntoIterator<Item = T>` |

Argument-position `impl Trait` blocks turbofish but stays usable. Return-position `impl Trait` is opaque: naming the concrete type later is a breaking change, so do not hide a type callers already name.

## Errors and panics

- Error types, `?`, and context follow [borrow-and-error-fixes.md](borrow-and-error-fixes.md).
- Never `unwrap()` or `expect()` on external, user, network, env, or DB input. `unwrap()` is fine in tests.
- `expect()` is acceptable for broken startup invariants, with a message that names the invariant.
- `panic!` is a bug marker, not control flow; a library should not panic on recoverable input.

## Unsafe policy

- Minimize `unsafe`. Prefer a safe crate or a safe API when one exists.
- Every `unsafe` block carries a `// SAFETY:` comment stating the invariants the caller and the code uphold, and why they hold here.
- Every `unsafe fn` documents its contract under rustdoc `# Safety`; the caller must be able to prove it.
- Run Miri on code that touches raw pointers, `transmute`, or hand-managed lifetimes: `cargo +nightly miri test`. If Miri cannot run (FFI, hardware, unsupported platform), say so in the report and list what was reviewed instead.
- Keep the unsafe surface small: a safe wrapper with one audited block beats `unsafe` leaking into callers.

## Tests, docs, and lints

- Unit tests live next to the code; integration tests in `tests/`.
- Property tests with `proptest` (or the crate's existing harness) for parsers, codecs, and state machines: round-trip, no panic, and invariant preservation.
- Public examples are doc tests: `cargo test --doc` must pass.
- `cargo doc --no-deps` must build. Public items need rustdoc; document panics and safety invariants too.
- Additional clippy lints (`clippy::pedantic`) are opt-in per crate when the team already uses them. Fix the finding or narrowly allow it with a reason; never add a crate-wide `#![allow]`.
- Dependency audit stays the existing gate (`cargo audit` / `cargo deny`); a full audit goes to `security-ops`.

## Performance hygiene

Measure-first work belongs to `performance-engineering`: samply, `cargo flamegraph`, Tracy for frame and game loops, Criterion/Divan, heaptrack, PGO with `cargo-pgo`, swapping mimalloc, rayon for data parallelism, and cache-line or data-layout changes. Open that skill; do not guess from this section.

Default hygiene when writing Rust without a profile:

- Avoid `.clone()` and per-iteration `Vec`/`String` allocation in tight or per-frame loops.
- Use `Vec::with_capacity` when the size is known; reuse buffers across frames or requests.
- Reach for stack or `SmallVec` storage only when a bound is obvious, not as a default.
- `[profile.release]` with `lto = "fat"` and `codegen-units = 1` is a reasonable binary or service default.
- Do not set `panic = "abort"` in a library: it surprises dependents and breaks some tests. Accept it in a binary or service only when the project already chose it or the owner asked.
- Never treat these knobs as a substitute for measuring a named bottleneck.

## Concurrency pointers

For async, Tokio, timeouts, and shutdown, open [rust-best-practices.md](rust-best-practices.md) and [shutdown-and-limits.md](shutdown-and-limits.md). CPU-bound parallelism over data is a measured rayon change under `performance-engineering`. `Send`/`Sync` failures are covered in [borrow-and-error-fixes.md](borrow-and-error-fixes.md).

## Before finishing

- [ ] Public parameters borrow (`&str`, `&[T]`, `&mut T`) unless ownership is required; distinct IDs and units are newtypes.
- [ ] No clone was added only to satisfy the borrow checker; iteration reads as adapters where that is clearer.
- [ ] No `unwrap()` or `expect()` on external input; any `expect()` names its invariant.
- [ ] Every new `unsafe` block has a `// SAFETY:` comment and a Miri run or a documented exception.
- [ ] Existing unit, integration, and doc tests pass; add property tests for parsers, codecs, or state machines; `cargo doc --no-deps` builds.
- [ ] If the task was speed, it was handed to `performance-engineering` with a profile, not guessed release knobs.
