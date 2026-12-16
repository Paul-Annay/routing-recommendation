from collections.abc import Callable

import httpx
import pytest

from trips.services import http


@pytest.fixture(autouse=True)
def provider(monkeypatch):
    """Answer provider requests from the test. Any request a test doesn't expect fails it."""

    def unexpected(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"unexpected request to {request.url.host}")

    def respond_with(handler: Callable[[httpx.Request], httpx.Response]) -> None:
        monkeypatch.setattr(http, "transport", httpx.MockTransport(handler))

    respond_with(unexpected)
    return respond_with
