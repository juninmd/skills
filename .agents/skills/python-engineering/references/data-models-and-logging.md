# Data models and logging

## Contents

- Pick the model
- Dataclasses for internal records
- Pydantic at the boundary
- Settings from the environment
- TypedDict and raw JSON
- Logging setup
- Log content

## Pick the model

| Need | Use | Trap |
|---|---|---|
| Internal immutable record | `@dataclass(slots=True, frozen=True, kw_only=True)` | Pydantic for a hot inner loop |
| Untrusted JSON, API payload, CLI input | Pydantic v2 `BaseModel` or `TypeAdapter` | Indexing `dict[str, Any]` |
| Environment or file configuration | `pydantic-settings` `BaseSettings` | Reading `os.environ` throughout the code |
| Fixed JSON shape that cannot be converted | `TypedDict` | Pretending a `TypedDict` validates at runtime |
| Dynamic keys with known value type | `dict[str, T]` at the edge, model inside | Passing an unbounded dict inward |

Validation belongs at the boundary, once. Convert to a typed object and pass that object
through the domain; re-validating the same payload in a loop is measurable waste.

## Dataclasses for internal records

Dataclasses are cheap, explicit, and standard-library. `slots=True` blocks accidental new
attributes and reduces memory; `frozen=True` makes the record safe to share; `kw_only=True`
keeps call sites readable when fields are added.

```python
from dataclasses import dataclass, field

@dataclass(slots=True, frozen=True, kw_only=True)
class Chunk:
    text: str
    source: str
    tags: tuple[str, ...] = ()

@dataclass(slots=True)
class Batch:
    rows: list[str] = field(default_factory=list)
```

A mutable default (`rows: list[str] = []`) is shared by every instance and is a bug. Use
`field(default_factory=list)`. A default of `()` or `None` is safe because it is immutable.

Use `__post_init__` for cheap invariants (non-empty text, positive count) and raise the
package's typed error. Do not put I/O, network calls, or validation of untrusted input in
`__post_init__`; that belongs at the boundary.

## Pydantic at the boundary

Pydantic v2 validates and coerces external data. `model_validate` handles mappings and
objects; `model_validate_json` parses bytes or text without a separate `json.loads` step.
`TypeAdapter` validates a type that is not a `BaseModel`, including `list[Row]`.

```python
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, field_validator

class JobRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    name: str = Field(min_length=1, max_length=64)
    retries: int = Field(default=3, ge=0, le=10)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        return value.strip()

def parse_jobs(payload: bytes) -> list[JobRequest]:
    return TypeAdapter(list[JobRequest]).validate_json(payload)
```

`extra="forbid"` rejects unknown keys instead of silently dropping them; `frozen=True`
keeps the validated object from being mutated after the check. `Field` carries the
constraints that would otherwise become handwritten `if` statements.

Catch `pydantic.ValidationError` at the boundary and translate it to the package's typed
error. Its string form includes the rejected input; redact secrets before logging it.

## Settings from the environment

`pydantic-settings` reads environment variables and `.env` files into a model, validates
them at startup, and fails loudly before the program does work.

```python
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="EXAMPLE_", extra="forbid")

    database_url: str
    request_timeout: float = 5.0
```

Construct `Settings()` once at the entry point and inject it. Do not read `os.environ`
deep in the call stack: the failure moves away from startup and becomes a runtime `KeyError`.

## TypedDict and raw JSON

`TypedDict` describes a dictionary shape to the type checker; it performs no runtime
validation. Use it for a JSON view that is consumed immediately or returned to a caller,
and validate the values with Pydantic or manual narrowing first.

Python 3.15 adds typed extra items to `TypedDict` (PEP 728), which is useful for a
known-shape payload with a typed extension map. On older versions, model the extra keys
as a separate `dict[str, T]` field.

## Logging setup

A library never configures handlers. Each module gets a logger named after itself; the
package root attaches `NullHandler` so importing the library does not emit a warning.

```python
# example_lib/__init__.py
import logging

logging.getLogger(__name__).addHandler(logging.NullHandler())
```

```python
# example_lib/store.py
import logging

logger = logging.getLogger(__name__)

def load(path: str) -> bytes:
    logger.info("loading %s", path)
    with open(path, "rb") as handle:
        return handle.read()
```

The application configures logging once, at its entry point, with `logging.config.dictConfig`
or `basicConfig(level=..., format=...)`. A reusable starting point is the template
[logging_setup.py](../templates/logging_setup.py). Never call `basicConfig` at import time:
it configures the root logger for every consumer of the library.

Use lazy `%s` formatting, not f-strings: the message is formatted only if the record is
emitted, and the arguments stay available to structured handlers. Inside an `except`
block, `logger.exception("...")` logs the traceback; `logger.error` does not.

Structured JSON logs are a deployment requirement, not a default. Adopt `structlog` only
when an aggregator needs fields; otherwise the standard library is enough. `print` is for
CLI output a user asked for; diagnosis goes through logging.

## Log content

| Wrong | Right | Why |
|---|---|---|
| `logger.info(f"loaded {n} rows")` | `logger.info("loaded %s rows", n)` | Lazy formatting and machine-readable args |
| `logger.error("failed", exc_info=True)` outside `except` | `logger.exception("failed")` inside `except` | The traceback exists only there |
| `logger.info("token=%s", token)` | `logger.info("authenticated user=%s", user_id)` | No secrets or PII in logs |
| `basicConfig()` in `__init__.py` | Configure once in `main()` | A library must not touch the root logger |
| `except Exception: logger.error(...)` | Catch narrow, or log and exit at the edge | Swallowing hides the failure |
| Logging every row in a loop | Log counts, ids, and the first failure | Log volume is a cost and a risk |

## Sources

- Pydantic models - https://docs.pydantic.dev/latest/concepts/models/ - `BaseModel`, `model_validate`, `ConfigDict`, and field constraints.
- Python logging how-to - https://docs.python.org/3/howto/logging.html - module loggers, `NullHandler`, and configuration at the application entry.
- Python 3.15 release notes - https://docs.python.org/3/whatsnew/3.15.html - PEP 728 typed extra items in `TypedDict`.
