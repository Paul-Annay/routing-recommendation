"""Settings for tests: no environment setup needed."""

import os

os.environ["DJANGO_DEBUG"] = "true"

from config.settings import *  # noqa: F403
