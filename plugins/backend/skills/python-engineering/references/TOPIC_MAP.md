# python-engineering Reference Map

Read only the file needed for the current task. Siblings win their own domains:
HTTP/FastAPI/Pydantic request validation goes to `backend-systems`, uv/Ruff/pyproject and
lockfile mechanics to `package-management`, measured bottlenecks to
`performance-engineering`, general suite policy to `test-engineering`.

| File | Open when |
|---|---|
| [typing-and-lint.md](typing-and-lint.md) | Choosing or ratcheting pyright, mypy, or ty; selecting Ruff rules; typing a new module |
| [pytest-testing.md](pytest-testing.md) | Writing or changing pytest tests, fixtures, parametrized cases, async tests, or coverage config |
| [async-and-errors.md](async-and-errors.md) | Designing async fan-out, timeouts, cancellation, an exception hierarchy, or edge error logging |
| [data-models-and-logging.md](data-models-and-logging.md) | Choosing dataclass versus Pydantic versus TypedDict, validating config, or setting up logging |
| [performance-and-native.md](performance-and-native.md) | Profiling entry points, vectorizing with numpy/polars, choosing threads/processes, lazy imports, or PyO3/maturin |
| [ml-cuda-environments.md](ml-cuda-environments.md) | Installing a CUDA build of torch, verifying the GPU, or budgeting a 16 GB card |
| [packaging-and-layout.md](packaging-and-layout.md) | Setting the src layout, registering an entry point, or building and publishing a wheel |
| [pyproject.toml](../templates/pyproject.toml) | Starting a library from the house config |
| [conftest.py](../templates/conftest.py) | Adding shared fixtures without project imports |
| [logging_setup.py](../templates/logging_setup.py) | Configuring application logging once at the entry point |
