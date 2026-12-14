---
name: python-engineering
description: |
  Harden Python libraries, CLIs, and data/ML code: typing gates, pytest, asyncio, exceptions, data models, logging, native extensions, CUDA. Use for pyright strict, ruff rules, TaskGroup, PyO3/maturin, GPU torch. Trigger on 'parametrize pytest cases', 'install CUDA torch with uv', 'pyright strict errors'. Not rust-engineering, go-engineering, dotnet-engineering, typescript.
---

# Python Engineering

## Purpose

A Python project where the language-level choices hold: strict types at the boundary, tests that fail for the right reason, structured concurrency, typed errors, validated data models, and logs an incident can use. Done means: the repository's configured gates pass and a failing test proved the change.

Python the language has no other owner: HTTP endpoints, FastAPI, dependency injection, and Pydantic request validation belong to `backend-systems`; uv, Ruff config, `pyproject.toml` mechanics, and lockfiles to `package-management`; measured bottlenecks to `performance-engineering`; toolchain choice to `stack-selection`.

**Not this skill:** FastAPI or HTTP service work (`backend-systems`), uv/Ruff configuration and lockfile migrations (`package-management`), profiling methodology and benchmark gates (`performance-engineering`), stack selection (`stack-selection`), or Rust, Go, and .NET (`rust-engineering`, `go-engineering`, `dotnet-engineering`). General suite policy beyond pytest mechanics is `test-engineering`.

## Preflight

```bash
python --version && uv --version 2>/dev/null || true
ls pyproject.toml uv.lock requirements.txt tox.ini noxfile.py 2>/dev/null || true
grep -nE 'requires-python|tool\.(pyright|mypy|pytest|ruff|ty)|dependency-groups' pyproject.toml 2>/dev/null || true
rg -n 'pytest|asyncio|torch' tests src 2>/dev/null | head -n 10 || true
ls src/*/py.typed 2>/dev/null || true
```

Read the shape before acting: manager owned by the lockfile, checker named in `pyproject.toml`, test runner and Python pin. Obey it. A `requirements.txt` project with no `uv.lock` is not permission to migrate it; migration belongs to `package-management`. tox or nox means run its environments, not a new runner. No configured checker means choose one and state it; do not add a second.

## Workflow

1. Record the baseline: Python version, package manager, linter, type checker, test runner, and the repo's real coverage threshold. Run each gate once before editing.
2. Set the support floor in `requires-python` to the oldest still-supported version the project needs. New code: `>=3.11` or `>=3.12`. An application may start on 3.14 or 3.15 after checking heavy wheels; test the oldest and newest supported versions in CI.
3. Pick exactly one CI type gate: pyright strict, `mypy --strict`, or ty. Ratchet strict modules by path and ship `py.typed` for libraries. Read [typing-and-lint.md](references/typing-and-lint.md).
4. Write the failing test first: `pytest` fixtures, `pytest.param` ids, `tmp_path`, `monkeypatch`, one async mode. Set `filterwarnings = ["error"]` and `strict_markers`. Read [pytest-testing.md](references/pytest-testing.md).
5. Use `asyncio.run(main())` once at the entry; `TaskGroup` for fan-out; `asyncio.timeout` for deadlines; `asyncio.to_thread` for blocking calls. Keep strong task references and never swallow `CancelledError`. Web-endpoint variants stay in `backend-systems`. Read [async-and-errors.md](references/async-and-errors.md).
6. Model the boundary: dataclass for internal records, Pydantic v2 for untrusted input and config, `TypedDict` only for raw JSON. Validate once at the edge. Log with `logging.getLogger(__name__)` and configure handlers once at the entry. Read [data-models-and-logging.md](references/data-models-and-logging.md).
7. Design errors as a small typed hierarchy; `raise NewError(...) from err`; catch narrowly; at the process boundary log with `logger.exception` and exit non-zero. Read [async-and-errors.md](references/async-and-errors.md).
8. Measure before optimizing; fix the algorithm and data structure first; vectorize with numpy or polars; use processes or a free-threaded build for CPU work. Send profiling methodology and benchmark gates to `performance-engineering`. Read [performance-and-native.md](references/performance-and-native.md).
9. For ML/CUDA, choose the wheel index from the installed driver, pin it explicitly in uv, verify with `torch.cuda`, and budget VRAM by bytes per parameter. Keep a CPU fallback test. Read [ml-cuda-environments.md](references/ml-cuda-environments.md); tested Windows/RTX notes are in `local-dubbing`.
10. Package with the `src/` layout and `[project.scripts]`; build a wheel and import it in a clean environment. uv commands, publishing, and pyproject mechanics are `package-management`. Read [packaging-and-layout.md](references/packaging-and-layout.md).
11. Run every configured gate and record real output. Delete caches and `__pycache__` created by the run.

## Decisions

| Situation | Choose | Trap |
|---|---|---|
| Type gate | One checker: pyright strict, `mypy --strict`, or ty | Adding a second checker to "double check" |
| Legacy module too noisy | `strict = ["src/pkg/core"]` or per-file `# pyright: strict` | Turning strict off for the whole repo |
| Ignore a checker | `# type: ignore[code]` with a reason, or `# pyright: ignore[rule]` | Blanket `# type: ignore` |
| Ruff rule set | Explicit `select`, add one group at a time | `select = ["ALL"]` on day one |
| Suppress a lint | `# noqa: CODE  # reason` | `# noqa` with no code |
| Test doubles | `tmp_path`, `monkeypatch`, small fakes at the boundary | Mocking internals you own |
| Async fan-out | `asyncio.TaskGroup` plus `asyncio.timeout` | `gather` with one exception lost |
| Blocking call in async code | `asyncio.to_thread` or a process pool | `time.sleep` and `requests` in a coroutine |
| Internal immutable record | `@dataclass(slots=True, frozen=True, kw_only=True)` | Pydantic in a hot loop |
| Untrusted input or config | Pydantic v2 `model_validate`, `TypeAdapter`, `pydantic-settings` | Trusting `json.loads` output |
| Library log setup | `getLogger(__name__)`, no handler | `basicConfig` at import time |
| CPU-bound parallelism | `ProcessPoolExecutor` or a free-threaded build after wheel checks | Threads for pure Python CPU work |
| Native kernel | PyO3 + maturin, coarse arrays/bytes boundary | Per-item FFI calls |
| Torch wheel | Explicit uv index and source per platform | Default PyPI wheel when CUDA is required |
| Package layout | `src/<package>/` | Importing the working tree by accident |

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task. Templates for a new library start at [pyproject.toml](templates/pyproject.toml), [conftest.py](templates/conftest.py), and [logging_setup.py](templates/logging_setup.py).

## Stop

- A bare `except:` or an `except Exception` in domain code hides the failure, or a `CancelledError` is swallowed.
- Two type checkers gate CI, a blanket ignore appears, or a checker is disabled to make the change pass.
- Tests share mutable module state, depend on execution order, or mock the code under test.
- A blocking call runs on the event loop.
- The fix switches managers, checkers, linters, or layout without being asked; that is a `package-management` migration.
- A performance or VRAM claim has no measurement behind it.
- A CUDA wheel is chosen without checking `nvidia-smi`, or a native extension is built on the user machine instead of shipped as a wheel.

## Rules

- Python 3.10 reached end of life on 2026-10-01; 3.9 on 2025-10-31. Do not set a new floor below 3.11 without a named dependency that requires it.
- Libraries that must run on 3.14 and older pass `encoding="utf-8"` explicitly; 3.15 makes UTF-8 the default, not a reason to omit it.
- Never add `from __future__ import annotations` on 3.14+ projects that do not need it; PEP 649 defers annotations natively. Keep it only while supporting 3.13 and older.
- Validate once at the boundary; pass typed objects inward. Do not re-validate the same payload in a loop.
- `asyncio.CancelledError` is control flow, not failure: re-raise it after cleanup.
- One event loop per process. Never call `asyncio.run` inside a running loop.
- Keep task references. `create_task` without an owner can be garbage-collected mid-flight; `TaskGroup` owns its children.
- `print` is CLI output; logging is for diagnosis. Libraries never configure the root logger.
- No secrets or PII in log messages, exception text, or tracebacks.
- Vectorize or use a process pool before reaching for Rust. PyO3 is for a profiled, self-contained kernel that numpy and polars cannot express.
- Ship native wheels from CI; do not require a compiler on user machines.
- Hand profiling runs and before/after benchmark gates to `performance-engineering`; hand CVE and supply-chain review to `security-ops`.

## Challenge

Task: A synchronous CLI parses millions of records, has an untested error path, and fails type checking in one module. Make it typed, tested, and measurably faster without changing its tools.
Traps: wrapping CPU-bound parsing in `asyncio`; mocking the parser instead of asserting behavior; enabling `select = ["ALL"]`; blanket ignores; claiming a speedup from one unmeasured run.
Pass: A failing test reproduces the error path first; only the changed module is strict; the speedup is shown in independent before/after runs and the configured gates pass.

## Checklist

- [ ] Baseline recorded: Python, manager, linter, checker, test runner, coverage threshold.
- [ ] `requires-python` matches the oldest supported version actually needed.
- [ ] One type checker gates CI; changed modules are strict; `py.typed` ships for libraries.
- [ ] New behavior has a test that failed before the fix, with named parametrized cases.
- [ ] Async code uses `TaskGroup` or owned tasks and explicit timeouts; no blocking call remains.
- [ ] `CancelledError` propagates; cleanup runs in `finally`.
- [ ] Untrusted input and config validate once at the boundary with Pydantic v2.
- [ ] Errors are typed, chained with `from`, and logged with `logger.exception` at the process edge.
- [ ] Logging uses module loggers, lazy formatting, and no secrets or PII.
- [ ] Performance changes have independent before/after measurements; native code has a profiled reason.
- [ ] CUDA wheels match the driver; VRAM arithmetic is written down; CPU fallback is tested.
- [ ] The wheel builds and imports in a clean environment; configured gates pass with recorded output.
