# asyncio and error design outside a web endpoint

## Contents

- One entry point
- Structured concurrency with TaskGroup
- Timeouts and cancellation
- Blocking calls and threads
- Exception hierarchy
- Catching and logging at the edge
- Debugging the loop

## One entry point

Call `asyncio.run(main())` once, from the synchronous entry point. The function returns an
`int` exit code or raises; do not start a loop inside a library import, a test fixture, or
an already-running loop.

```python
import asyncio
import sys

async def main() -> int:
    await run_checks()
    return 0

def cli() -> int:
    return asyncio.run(main())

if __name__ == "__main__":
    sys.exit(cli())
```

One loop per process. A second `asyncio.run` after the first returns starts a new loop and
loses tasks tied to the old one.

## Structured concurrency with TaskGroup

`asyncio.gather` returns results, but when one child fails the others keep running and the
error surfaces only when awaited. `TaskGroup` is the default for fan-out: it owns the
tasks, cancels siblings on failure, and raises an `ExceptionGroup` when the block exits.

```python
import asyncio

async def probe(host: str) -> int:
    reader, writer = await asyncio.open_connection(host, 443)
    del reader
    writer.close()
    await writer.wait_closed()
    return 443

async def main() -> None:
    async with asyncio.TaskGroup() as group:
        first = group.create_task(probe("example.com"))
        second = group.create_task(probe("example.org"))
    print(first.result(), second.result())
```

Catch grouped failures with `except*`, not `except`. Each branch receives a subgroup and
the rest continue; this is the 3.11+ replacement for a hand-rolled error collector.

```python
import logging

logger = logging.getLogger(__name__)

async def run_all() -> None:
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(probe("example.com"))
            group.create_task(probe("example.org"))
    except* TimeoutError as errors:
        logger.error("timed out: %s", errors.exceptions)
    except* OSError as errors:
        logger.error("network failure: %s", errors.exceptions)
```

If a result must survive a sibling failure, `gather(..., return_exceptions=True)` is the
explicit choice, but then the caller owns every returned exception. Do not use `gather`
by habit.

## Timeouts and cancellation

Use `asyncio.timeout(seconds)` (3.11+) around the awaited block. It cancels the current
task and raises `TimeoutError`, unlike a bare `wait_for` that hides which layer timed out.

```python
async def load() -> bytes:
    async with asyncio.timeout(5):
        return await fetch_once()
```

Cancellation is control flow. Clean up, then re-raise; never convert it into a result or
log it as a crash.

```python
async def job() -> None:
    try:
        await work()
    except asyncio.CancelledError:
        raise
    finally:
        await release_resources()
```

A bare `except Exception` does not catch `CancelledError` on modern Python, but
`except BaseException` does, and a `finally` that awaits indefinitely can delay shutdown.
Bound cleanup with its own timeout when it talks to the network.

## Blocking calls and threads

A blocking call inside a coroutine stalls every task on the loop. Move file, database,
and subprocess work to `asyncio.to_thread`; move CPU-bound parsing to a process pool.

```python
from pathlib import Path

async def read_config(path: Path) -> bytes:
    return await asyncio.to_thread(path.read_bytes)
```

Never call `time.sleep`, `requests`, a synchronous database driver, or a CPU-heavy loop
inside `async def`. Use `asyncio.sleep`, an async client, or a thread/process boundary.
The web-specific variants, including fire-and-forget tasks and request cancellation, are
in `backend-systems`; apply the same rules there but do not duplicate its procedure.

Keep a strong reference to every task created outside a `TaskGroup`: the loop holds only a
weak reference, so an unreferenced task can be garbage-collected mid-flight. A module-level
set plus a done callback is the minimum; `TaskGroup` is better.

## Exception hierarchy

Define a small hierarchy per package. Callers catch the base; the message carries the
identifier a human needs; the cause stays attached.

```python
class AppError(Exception):
    """Base class for this package."""

class ConfigError(AppError):
    """Configuration is missing or invalid."""

class RecordNotFound(AppError):
    def __init__(self, record_id: str) -> None:
        super().__init__(f"record {record_id} not found")
        self.record_id = record_id
```

| Wrong | Right | Why |
|---|---|---|
| `raise ValueError("bad config")` | `raise ConfigError("missing API_URL") from err` | Callers can catch a type; the cause survives |
| `except:` | `except OSError:` | A bare except also catches `KeyboardInterrupt` and exit |
| `except Exception: pass` | `except FileNotFoundError: return None` | Swallowing hides the failure |
| `except Exception as err: raise err` | `raise` | Re-raising the object loses the original traceback |
| `contextlib.suppress(Exception)` | `contextlib.suppress(FileNotFoundError)` | Suppression must name the expected failure |
| Exceptions for a missing optional value in a hot loop | Return `None` or a sentinel | Exceptions are for exceptional paths |

Use `ExceptionGroup` for concurrent failures rather than a list of swallowed exceptions.
In Python 3.14+, `except A, B:` may omit parentheses when there is no `as` clause; keep the
parentheses if the module still supports 3.13.

## Catching and logging at the edge

Catch narrowly in domain code. Catch broadly only once, at the process boundary, where the
program can log the traceback and choose an exit code.

```python
def main() -> int:
    try:
        run()
    except AppError:
        logger.exception("startup failed")
        return 1
    return 0
```

`logger.exception` includes the traceback; use it only inside an `except` block. Add the
record id, path, or job name to the message, never a token, password, or full request body.
Use lazy formatting (`logger.error("failed %s", path)`) so the string is built only when
the record is emitted.

## Debugging the loop

```bash
PYTHONASYNCIODEBUG=1 uv run python -m example_lib
```

Debug mode reports a callback that blocks the loop for too long and a task destroyed
while pending. For a one-off run, `asyncio.run(main(), debug=True)` is equivalent. When a
coroutine never finishes, inspect `asyncio.all_tasks()` rather than adding sleeps.

## Sources

- asyncio tasks - https://docs.python.org/3/library/asyncio-task.html - TaskGroup, timeout, cancellation, task references, and debug mode semantics.
- Python 3.14 release notes - https://docs.python.org/3/whatsnew/3.14.html - PEP 758 parentheses-free `except` and PEP 765 control-flow warnings in `finally`.
