"""Application logging configuration.

Libraries only create module loggers; this module is imported by an application
entry point and configures the root logger exactly once.
"""

from __future__ import annotations

import logging
import logging.config
import os
from typing import Any

LOG_FORMAT = "%(asctime)s %(levelname)s %(name)s %(message)s"


def configure_logging(level: str | None = None) -> None:
    """Configure the root logger from LOG_LEVEL, defaulting to INFO."""
    resolved = (level or os.environ.get("LOG_LEVEL", "INFO")).upper()
    config: dict[str, Any] = {
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {"default": {"format": LOG_FORMAT}},
        "handlers": {
            "console": {
                "class": "logging.StreamHandler",
                "formatter": "default",
                "stream": "ext://sys.stderr",
            }
        },
        "root": {"level": resolved, "handlers": ["console"]},
    }
    logging.config.dictConfig(config)
