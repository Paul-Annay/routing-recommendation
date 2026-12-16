"""Settings for tests: no environment setup needed."""

import os

os.environ["DJANGO_DEBUG"] = "true"
os.environ["TOMTOM_API_KEY"] = "test-key"

from config.settings import *  # noqa: F403
