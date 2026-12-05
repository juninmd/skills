# Performance basics and native extensions

## Contents

- Measure first
- Algorithm before micro-optimization
- Vectorize with numpy and polars
- Threads, processes, and free-threading
- Import time and memory
- Profiling entry points
- PyO3 and maturin
- Shipping native wheels

## Measure first

A change without a before/after measurement is a guess. Run the same workload at least
three times, on the same machine, before and after; report the median and the spread.
Profiling methodology, flamegraph reading, benchmark statistics, and regression gates
belong to `performance-engineering`. This file covers the Python-specific entry points and
the decision of what to change.

Fix the algorithm and data structure first. Replacing a list membership check with a set,
or an O(n²) join with a single pass, beats every micro-optimization below. Only then
choose a concurrency model or a native extension.

## Algorithm before micro-optimization

| Symptom | First fix | Not this |
|---|---|---|
| Repeated `in list` in a loop | Build a `set` or `dict` once | Rewriting the loop in Rust |
| String concatenation in a loop | `"".join(parts)` | Bigger buffer |
| Attribute lookups in a hot loop | Local variable, then measure | `__slots__` everywhere |
| N+1 query or file open | Batch the call | A faster parser |
| Sorting inside a loop | Sort once outside | A native sort |

## Vectorize with numpy and polars

A Python-level loop over millions of rows is interpreted per element. numpy and polars
push the loop into compiled code and avoid per-item object overhead. Keep the array
homogeneous and the operations columnar.

```python
import numpy as np

def z_scores(values: np.ndarray) -> np.ndarray:
    mean = values.mean()
    std = values.std()
    return (values - mean) / std
```

```python
import polars as pl

def daily_totals(path: str) -> pl.DataFrame:
    return (
        pl.scan_parquet(path)
        .group_by("day")
        .agg(pl.col("amount").sum().alias("total"))
        .collect()
    )
```

Do not convert a pandas or polars frame to Python objects to iterate it; that discards the
benefit. Avoid `apply` and `map_elements` in a hot path unless no expression exists.

## Threads, processes, and free-threading

| Workload | Mechanism | Trap |
|---|---|---|
| I/O with an async stack | `asyncio` plus `to_thread` | Blocking calls on the loop |
| I/O with a synchronous stack | `ThreadPoolExecutor` | Threads for CPU-bound Python |
| CPU-bound pure Python | `ProcessPoolExecutor` | Sharing unpicklable state |
| CPU-bound, dependencies ready | Free-threaded build (`python3.14t`) | Assuming every wheel supports it |
| Numeric arrays | numpy/polars | A Python loop over the array |
| One proven scalar kernel | PyO3 after profiling | FFI per element |

Free-threaded Python is officially supported in 3.14 (PEP 779). uv installs it as the
`3.14t` variant. Before adopting it, confirm every dependency ships a free-threaded wheel;
a single C extension built for the GIL build forces a fallback. Threads still help I/O
under the GIL; they do not make pure-Python numeric code parallel without the
free-threaded build.

```python
from concurrent.futures import ProcessPoolExecutor

def total(payloads: list[bytes]) -> int:
    with ProcessPoolExecutor() as pool:
        return sum(pool.map(count_records, payloads))
```

Bound the pool to the available cores and keep the work coarse; per-item submission costs
more than the work for small items.

## Import time and memory

A CLI pays import cost on every invocation. Python 3.15 adds explicit lazy imports
(PEP 810): `lazy import json` and `lazy from pkg import thing` defer the import until first
use, and `__lazy_modules__` lets a module declare what may be lazy. Do not apply it to
modules needed on every path.

```bash
uv run python -X importtime -c "import example_lib"
```

Read the cumulative column and remove or defer the heaviest top-level imports. Do not move
an import inside a hot function to hide a design problem; that pays the import check on
every call.

For memory, `tracemalloc` shows the allocating line. For native allocations, use the
allocator tools in `performance-engineering`.

```python
import tracemalloc

def measure(build):
    tracemalloc.start()
    build()
    snapshot = tracemalloc.take_snapshot()
    tracemalloc.stop()
    for stat in snapshot.statistics("lineno")[:10]:
        print(stat)

measure(load_records)
```

## Profiling entry points

- `cProfile` for a deterministic call count and cumulative time:
  `uv run python -m cProfile -o profile.out -m example_cli`, then read it with
  `python -c "import pstats; pstats.Stats('profile.out').sort_stats('cumulative').print_stats(20)"`.
- `py-spy` for a running process or a native stack sample, when installed:
  `uvx py-spy record -o profile.svg -- python -m example_cli`.
- Python 3.15 ships the `profiling` package with a high-frequency statistical sampling
  profiler (PEP 799). Check the installed build's interface with
  `python -m profiling.sampling --help` before scripting flags; do not assume a flag set.
- asyncio debug mode for a blocked loop callback; see the concurrency reference.

Turn the profile into a decision: a hot Python frame that is self-contained and numeric is
a native candidate; a hot frame waiting on I/O is a concurrency problem; a hot allocation
is a data-model problem.

## PyO3 and maturin

Reach for Rust only after a profile shows a self-contained kernel that numpy and polars
cannot express. Keep the boundary coarse: pass arrays or bytes, not millions of small
calls, and return a buffer the Python side already understands.

```bash
uv run --with maturin maturin new example_native --bindings pyo3
cd example_native
uv venv
uv run --with maturin maturin develop --release
uv run --with maturin maturin build --release
```

`maturin develop` installs the extension into the active virtual environment for an
editable loop; `maturin build --release` writes a wheel into `target/wheels/`. Use the
`abi3-py38` (or newer) feature for a stable-ABI wheel that runs on several Python versions:

```toml
[dependencies]
pyo3 = { version = "0.27", features = ["abi3-py38"] }
```

PyO3 0.27 and newer no longer need the `extension-module` feature for a normal extension;
earlier 0.x releases do. Verify against the pinned version before copying a feature list.

```rust
use pyo3::prelude::*;

#[pyfunction]
fn rolling_sum(values: Vec<f64>, window: usize) -> Vec<f64> {
    values.windows(window).map(|chunk| chunk.iter().sum()).collect()
}
```

Validate `window` in Rust and return a `PyResult`; a panic across the FFI boundary aborts
the interpreter. Convert errors to a Python exception with context, and keep the Python
wrapper typed.

## Shipping native wheels

Build wheels in CI for every supported OS and Python version; do not require a Rust
toolchain on a user machine. `maturin-action` in GitHub Actions builds and uploads the
matrix. Test the built wheel in a clean environment:

```bash
uv run --isolated --with dist/example_native-0.1.0-cp312-cp312-manylinux_2_17_x86_64.whl python -c "import example_native"
```

Pin the wheel filename to the artifact CI actually produced; a stale name proves nothing.

## Sources

- Python 3.15 release notes - https://docs.python.org/3/whatsnew/3.15.html - PEP 810 lazy imports, PEP 799 sampling profiler, and frame-pointer defaults.
- uv Python versions - https://docs.astral.sh/uv/concepts/python-versions/ - managed interpreters and the free-threaded `3.14t` variant.
- PyO3 guide - https://pyo3.rs/ - abi3 features and the extension-module change.
- maturin tutorial - https://www.maturin.rs/tutorial.html - `maturin develop` and `maturin build` workflow.
