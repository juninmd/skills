# Python Quality Gates and Testing

Standardized commands and patterns for maintaining Python code quality.

## 1. Quality Gates (uv + ruff + repo type checker)
- **Linting:** `uv run ruff check .`
- **Formatting:** `uv run ruff format .`
- **Type Checking:** run the checker already configured in the repo (`ty`, Pyright, or mypy). For new projects, choose one deliberately and document it.
- **Test with Coverage:** `uv run pytest --cov=src`; inspect changed and critical paths rather than chasing a universal percentage.

## 2. Testing with pytest-asyncio
Use `httpx.AsyncClient` for API integration tests:
```python
@pytest.mark.asyncio
async def test_api(client):
    response = await client.get("/")
    assert response.status_code == 200
```

## References
- [uv Documentation](https://docs.astral.sh/uv/)
- [Ruff Documentation](https://docs.astral.sh/ruff/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
