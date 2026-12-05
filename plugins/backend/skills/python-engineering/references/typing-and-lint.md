# Typing and lint gates

## Contents

- Choose one gate
- Pyright strict, ratcheted
- mypy strict and ty
- Ruff rule selection
- Typing idioms that survive review
- Parsing at the boundary
- Running the gates

## Choose one gate

CI gates on one type checker. A second checker is a second set of exceptions and a second
way to be wrong; it does not find twice the bugs. Pick from the table, then configure it
once in `pyproject.toml`.

| Checker | Configure | Use when |
|---|---|---|
| pyright | `[tool.pyright] typeCheckingMode = "strict"` | Default for libraries and new code; best editor feedback |
| mypy | `[tool.mypy] strict = true` | Existing project already on mypy, or plugins are required |
| ty | `uvx ty check`, `[tool.ty]` | New uv project that wants the fastest checker; keep an existing pyright or mypy instead of migrating |

`package-management` recommends ty for new uv projects and preserves an existing pyright
or mypy. Confirm the installed version with `uv pip index versions pyright` before pinning;
versions move.

## Pyright strict, ratcheted

Strict mode for the whole repo on an old codebase produces hundreds of errors and an
unreviewable pull request. Turn strict on for the modules being changed, leave the rest
alone, and shrink the allowlist over time.

```toml
[tool.pyright]
typeCheckingMode = "strict"
include = ["src", "tests"]
venvPath = "."
venv = ".venv"

# Ratchet: strict for the modules that are already clean. Remove entries as they pass.
strict = ["src/example_lib/core", "src/example_lib/config"]
```

Mark a single file with `# pyright: strict` at the top when a directory ratchet is too
coarse. Do not scatter `# pyright: basic` to silence a module; fix it or leave it out of
the strict list.

Run `uv run pyright` from the project root. For an editor-independent check in CI, the
same command works; `pyright --outputjson` is available when a machine needs the report.

## mypy strict and ty

```toml
[tool.mypy]
strict = true
files = ["src", "tests"]
warn_unreachable = true
```

Raise the strictness per package with `[[tool.mypy.overrides]]` and `disallow_untyped_defs`
instead of flipping the whole project. `uv run mypy --strict src/example_lib` proves one
package without touching global config.

ty is a separate checker, not a mode of mypy. It runs as `uvx ty check src` and has a
language server. Do not run ty and pyright as two required CI gates; choose one and make
the other optional.

## Ruff rule selection

Start with `E` and `F`, then add one group per pull request. `select` is the source of
truth; `extend-select` hides the inherited set and makes the config harder to read.

```toml
[tool.ruff]
line-length = 100
target-version = "py312"
src = ["src", "tests"]

[tool.ruff.lint]
select = ["E", "F", "I", "UP", "B", "SIM", "ASYNC", "S", "RUF", "PT", "C4", "PERF", "TC"]

[tool.ruff.lint.per-file-ignores]
"tests/**" = ["S101"]  # asserts are the point of tests, and S is otherwise enabled
```

`S` (bandit) is worth enabling when the package handles untrusted input; add it with
per-file ignores for tests rather than weakening the application code. Do not enable
`ALL` in one commit: the fix volume hides the decisions.

A suppression needs a rule code and a reason on the same line:

```python
value = legacy_parser(payload)  # noqa: S506  # parser is pinned and input is size-capped
```

`# noqa` with no code suppresses every rule on the line and is rejected in review.

Run:

```bash
uv run ruff format --check .
uv run ruff check .
uv run ruff check --fix .
```

## Typing idioms that survive review

| Wrong | Right | Why |
|---|---|---|
| `def load(raw):` | `def load(raw: bytes) -> Record:` | Every public function is typed |
| `Optional[str]` | `str \| None` | Modern syntax; same meaning |
| `from typing import List, Dict, Iterable` | `from collections.abc import Iterable, Sequence` | `collections.abc` is the runtime source of truth for parameters |
| `Any` returned from `json.loads` | `TypeAdapter(Record).validate_python(raw)` | An `Any` leak defeats the checker downstream |
| `isinstance(x, dict)` then indexing | `TypedDict` for a fixed JSON shape, dataclass for a record | Shape is checked once, not at each use |
| A base class used only for tests | `Protocol` | Structural interface without inheritance |
| `@override` omitted on a subclass | `@override` | Catches renamed methods |
| `Literal["a", "b"]` re-typed as `str` | `Literal` or `Enum` | Closed sets stay closed |
| `# type: ignore` | `# type: ignore[arg-type]  # vendor stub is wrong, issue 42` | Narrow and reviewable |

`Self` on fluent builders and class methods, `X | None` for optional values, and
`collections.abc` for parameter types. A library ships an empty `py.typed` file so
downstream checkers use its annotations.

Set `reportUnnecessaryTypeIgnoreComment = true` in pyright. An ignore that no longer
suppresses anything is stale and should fail the gate.

## Parsing at the boundary

`json.loads` returns `Any`; so does an untyped `dict`. Convert once, at the edge, and
never pass the raw value deeper.

```python
from typing import TypedDict
from pydantic import TypeAdapter

class Row(TypedDict):
    id: int
    name: str

def parse_rows(payload: bytes) -> list[Row]:
    adapter = TypeAdapter(list[Row])
    return adapter.validate_json(payload)
```

For a hot internal path, write a small manual narrowing function instead of Pydantic; the
point is a checked type at the boundary, not a specific library.

## Running the gates

```bash
uv run pyright
uv run ruff format --check .
uv run ruff check .
uv run python -W error -c "import example_lib"
```

The import smoke catches annotation evaluation, circular imports, and import-time side
effects that tests can miss. On 3.14+ annotations are evaluated lazily under PEP 649, so
inspect them with `annotationlib` rather than assuming `__annotations__` is a dict of
strings.

## Sources

- Pyright configuration - https://microsoft.github.io/pyright/#/configuration - strict mode, per-path `strict` list, and ignore-comment reporting.
- mypy command line - https://mypy.readthedocs.io/en/stable/command_line.html - `--strict` bundle and per-module overrides.
- ty documentation - https://docs.astral.sh/ty/ - `uvx ty check`, language server, and speed positioning.
- Ruff linter - https://docs.astral.sh/ruff/linter/ - explicit `select`, per-file ignores, and `noqa` codes.
- PEP 649 - https://peps.python.org/pep-0649/ - deferred evaluation of annotations, shipped by PEP 749.
- Python 3.14 release notes - https://docs.python.org/3/whatsnew/3.14.html - PEP 649/749 deferred annotations.
