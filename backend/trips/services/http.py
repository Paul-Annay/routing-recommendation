"""One way to call every provider: a timeout, a name for the caller and typed errors."""

import logging
from typing import Any

import httpx

from trips.services.errors import ServiceBusy, ServiceUnavailable

logger = logging.getLogger(__name__)

TIMEOUT = httpx.Timeout(25, connect=5)
HEADERS = {"User-Agent": "weather-aware-truck-routing/0.1"}

transport: httpx.BaseTransport | None = None
"""Tests replace this so no real request is sent."""


def request(service: str, method: str, url: str, **kwargs: Any) -> httpx.Response:
    """Return any answer below 500. The caller decides what a 4xx means for that provider."""
    try:
        with httpx.Client(timeout=TIMEOUT, headers=HEADERS, transport=transport) as client:
            response = client.request(method, url, **kwargs)
    except httpx.HTTPError as error:
        # The full error can contain the URL, and the URL can contain a key.
        logger.warning("%s request failed: %s", service, type(error).__name__)
        raise ServiceUnavailable(f"The {service} service didn't respond. Try again.") from None

    if response.status_code == httpx.codes.TOO_MANY_REQUESTS:
        logger.warning("%s rate limit reached", service)
        raise ServiceBusy(f"The {service} service is busy. Try again in a minute.")
    if response.status_code >= 500:
        logger.warning("%s answered %s", service, response.status_code)
        raise ServiceUnavailable(f"The {service} service has a problem. Try again.")
    return response
