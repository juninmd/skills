# Packaging and project layout

## Contents

- Use the src layout
- One pyproject, one version
- Entry points
- Build, test, publish
- Libraries versus applications

## Use the src layout

Put the import package under `src/`. A flat package at the repository root is importable
from the working directory even when it is not installed, so tests can pass against source
files that never reach the wheel.

```text
example-lib/
  pyproject.toml
  src/
    example_lib/
      __init__.py
      py.typed
  tests/
    test_example.py
```

`tests/` mirrors the public modules and imports the installed package, not `src/...` by
path. An empty `src/example_lib/py.typed` marks the package as typed for downstream
checkers. The layout itself is worth a test: `uv run python -c "import example_lib"` must
work before the package is installed anywhere else.

## One pyproject, one version

`pyproject.toml` carries build metadata, runtime dependencies, tool configuration, and the
build backend. Do not keep a duplicate `setup.py`, `setup.cfg`, or `requirements.txt` once
the project has moved; `package-management` owns that migration.

```toml
[build-system]
requires = ["hatchling>=1.27"]
build-backend = "hatchling.build"

[project]
name = "example-lib"
version = "0.1.0"
description = "Example library"
requires-python = ">=3.12"
dependencies = ["pydantic>=2.14,<3"]

[project.scripts]
example-lib = "example_lib.cli:main"

[tool.hatch.build.targets.wheel]
packages = ["src/example_lib"]
```

The template [pyproject.toml](../templates/pyproject.toml) is a complete starting point.
`hatchling` and `uv_build` are both fine backends for a new library; pick one and keep it.
Keep a single version source: either `version` in `[project]` or `dynamic = ["version"]`
resolved by the backend, never both.

## Entry points

A CLI is a function returning an `int` exit code, registered under `[project.scripts]`.
The console script calls it; the code stays importable and testable without a subprocess.

```python
# src/example_lib/cli.py
import sys

def main(argv: list[str] | None = None) -> int:
    del argv
    return 0

if __name__ == "__main__":
    sys.exit(main())
```

Keep argument parsing in the library, not in `if __name__ == "__main__"`. Tests call
`main(["parse", "input.csv"])` and assert the return code and output; a subprocess test is
for the installed entry point only.

## Build, test, publish

```bash
uv init --package example-lib
cd example-lib
uv lock
uv sync --locked
uv build
uv run --isolated --with dist/example_lib-0.1.0-py3-none-any.whl python -c "import example_lib"
```

`uv build` writes a wheel and an sdist to `dist/`. Test the wheel in an isolated
environment before publishing; importing from the source tree proves nothing about the
artifact. Pin the filename to what the build just produced.

Publish from CI with PyPI trusted publishing rather than a long-lived token, then run
`uv publish` from the release job. `package-management` owns version pinning, indexes,
workspaces, prek, and Dependabot; this file stops at the artifact boundary.

## Libraries versus applications

| Artifact | Commit `uv.lock` | Dependency spec |
|---|---|---|
| Application or service | Yes | Exact via the lockfile; ranges in the manifest |
| Library | Yes; it pins development and CI, not consumers | Ranges with a lower and upper bound |

For a library, also test the lowest supported direct versions. The usual check is
`uv sync --resolution lowest-direct`; confirm the flag exists on the installed uv with
`uv sync --help` before adding it to CI. Declare the Python floor once in
`requires-python`; do not enumerate every interpreter in the README.

## Sources

- src layout discussion - https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/ - why an installed package is tested instead of the working tree.
- Writing pyproject.toml - https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ - `[project]`, `[project.scripts]`, `[build-system]`, and version metadata.
- Python versions - https://devguide.python.org/versions/ - supported releases and end-of-life dates behind `requires-python`.
- uv project guide - https://docs.astral.sh/uv/guides/projects/ - `uv init`, `uv sync`, `uv build`, and `uv publish` workflow.
