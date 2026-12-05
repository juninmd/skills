# pytest design and configuration

## Contents

- One config file
- Fixture rules
- Parametrize cases with names
- tmp_path and monkeypatch
- Async tests
- Markers and warnings
- Coverage as a ratchet
- What to test

## One config file

pytest 9 reads native TOML from `[tool.pytest]` in `pyproject.toml`. `[tool.pytest.ini_options]`
still works for projects that also run pytest 8; `pytest.toml` or `.pytest.toml` outranks
both and should not exist by accident. Keep one file.

```toml
[tool.pytest]
minversion = "9.0"
addopts = ["-ra", "--strict-config"]
testpaths = ["tests"]
filterwarnings = ["error"]
strict_markers = true
asyncio_mode = "auto"
asyncio_default_fixture_loop_scope = "function"
markers = ["slow: long-running test"]

[tool.coverage.run]
branch = true
source = ["example_lib"]

[tool.coverage.report]
show_missing = true
fail_under = 85
```

`filterwarnings = ["error"]` turns a deprecation into a failure at the version where it
appears, not after the removal. Use a narrow `filterwarnings` override for a dependency
warning you cannot fix yet; do not drop the global setting.

## Fixture rules

| Rule | Do | Do not |
|---|---|---|
| Scope | Function scope by default | Session scope for mutable state |
| Teardown | `yield` fixture with cleanup after the yield | Cleanup in a finalizer the test forgets |
| Temp files | `tmp_path` | `tempfile.mkdtemp()` with manual cleanup |
| Environment | `monkeypatch.setenv`, `monkeypatch.setattr` | Editing `os.environ` or module globals directly |
| Ownership | Build a fake for the external boundary | Mock the function under test |
| Sharing | Put shared fixtures in `conftest.py` | Import helpers across test modules |

```python
from collections.abc import Iterator
from pathlib import Path

import pytest

from example_lib.store import Store

@pytest.fixture
def store(tmp_path: Path) -> Iterator[Store]:
    database = tmp_path / "store.sqlite3"
    instance = Store(database)
    instance.migrate()
    yield instance
    instance.close()
```

Widen scope only for an expensive read-only resource such as a container or a parsed
corpus. If a fixture mutates, it is function-scoped.

## Parametrize cases with names

Duplicate test bodies hide which case failed. Parametrize the difference and name each
case; `pytest.param(..., id="empty-input")` makes the failure line readable and keeps the
case stable when the value changes.

```python
import pytest

from example_lib.parse import ParseError, parse_count

@pytest.mark.parametrize(
    ("payload", "expected"),
    [
        pytest.param(b"3", 3, id="single-digit"),
        pytest.param(b" 42 ", 42, id="surrounding-space"),
        pytest.param(b"", None, id="empty"),
    ],
)
def test_parse_count(payload: bytes, expected: int | None) -> None:
    assert parse_count(payload) == expected

@pytest.mark.parametrize("payload", [b"-1", b"3.5", b"many"])
def test_parse_count_rejects(payload: bytes) -> None:
    with pytest.raises(ParseError, match="expected a non-negative integer"):
        parse_count(payload)
```

A parametrized case must assert behavior, not just that no exception was raised. For an
exception, assert the type and a stable message fragment; do not assert the full traceback.

## tmp_path and monkeypatch

`tmp_path` is a per-test `pathlib.Path`; it is removed by pytest and safe for parallel
runs. Use it for files, SQLite databases, and generated inputs. Never write into the
repository or the user's home directory from a test.

`monkeypatch` restores what it changed even when the test fails: `setenv`, `delenv`,
`setattr`, `delattr`, `chdir`, and `syspath_prepend`. Prefer it to a hand-written
`try/finally`. For a clock, inject a callable or freeze time in the fixture; do not sleep.

## Async tests

pytest-asyncio 1.x supports two modes. Choose one per repository and keep it in one place:

- `asyncio_mode = "auto"` makes every `async def` test run without a marker.
- The default strict mode requires `@pytest.mark.asyncio` on each async test.

Do not mix modes across packages. An async fixture must be declared with
`@pytest_asyncio.fixture` in strict mode; in auto mode a plain `@pytest.fixture` is enough.
Set `asyncio_default_fixture_loop_scope = "function"` explicitly: the plugin emits a
deprecation warning when it is unset, and `filterwarnings = ["error"]` turns that warning
into a collection failure. Test the cancellation path explicitly: cancel the task, await
it, and assert the cleanup ran.

## Markers and warnings

`strict_markers = true` turns an unregistered marker into an error, so a misspelled marker
name cannot silently skip a test. Register every marker in `[tool.pytest]`.

```bash
uv run pytest -q
uv run pytest -q -m "not slow"
uv run pytest -q -k "parse and not integration"
uv run pytest -q --lf
```

Use `--lf` locally to rerun failures. Do not add `pytest-xdist` merely to hide a slow
suite; first remove sleeps, network calls, and duplicated setup.

## Coverage as a ratchet

```bash
uv run pytest -q --cov=example_lib --cov-report=term-missing --cov-fail-under=85
```

Coverage is a floor that may rise, not a target to game. Branch coverage
(`branch = true`) catches untaken `if` paths that line coverage misses. Never lower
`fail_under` to land a change; add the missing case or exclude a genuinely unreachable
line with `# pragma: no cover` and a reason.

## What to test

Test the public API and the failure modes a user can hit: empty input, invalid input,
boundary values, unicode, large input, timeout, cancellation, and partial failure. Assert
the observable contract, not private call order. If a test needs the whole application
booted to exercise one function, the function has the wrong boundary; fix the seam rather
than growing the fixture.

## Sources

- pytest fixtures - https://docs.pytest.org/en/stable/how-to/fixtures.html - scope, yield teardown, and `tmp_path` usage.
- pytest configuration - https://docs.pytest.org/en/stable/reference/customize.html - native `[tool.pytest]` TOML, `pytest.toml` precedence, and config keys.
