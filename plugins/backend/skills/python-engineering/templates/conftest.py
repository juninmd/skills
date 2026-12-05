"""Shared pytest fixtures for the example library.

Keep this file free of project imports so fixtures stay reusable and collection
cannot fail because of an application import cycle.
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING

import pytest

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def data_dir(tmp_path: Path) -> Path:
    """Return an isolated directory for a test that writes files."""
    target = tmp_path / "data"
    target.mkdir()
    return target


@pytest.fixture
def library_logs(caplog: pytest.LogCaptureFixture) -> pytest.LogCaptureFixture:
    """Capture DEBUG records from the package logger for the test."""
    caplog.set_level(logging.DEBUG, logger="example_lib")
    return caplog
