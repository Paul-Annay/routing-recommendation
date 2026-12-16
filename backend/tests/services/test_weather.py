from datetime import UTC, datetime
from urllib.parse import parse_qs

import httpx
import pytest
from django.core.cache import cache

from trips.services.errors import ServiceUnavailable
from trips.services.weather import cell_for, get_forecasts

DEPARTURE = datetime(2026, 12, 18, 13, tzinfo=UTC)
DENVER, CHEYENNE = (39.75, -105.0), (41.15, -104.8)


@pytest.fixture(autouse=True)
def empty_cache():
    cache.clear()


def hourly(**changes):
    readings = {
        "wind_speed_10m": [10.0] * 120,
        "wind_gusts_10m": [15.0] * 120,
        "rain": [0.1] * 120,
        "showers": [0.2] * 120,
        "snowfall": [0.0] * 120,
    }
    return {"hourly": readings | changes}


@pytest.fixture
def requests(provider):
    """Answer with one forecast per location, and record what was asked."""
    sent = []

    def answer(request):
        form = {key: value[0] for key, value in parse_qs(request.content.decode()).items()}
        sent.append(form)
        places = [hourly() for _ in form["latitude"].split(",")]
        return httpx.Response(200, json=places if len(places) > 1 else places[0])

    provider(answer)
    return sent


def test_all_places_are_fetched_in_one_request(requests):
    forecasts = get_forecasts([DENVER, CHEYENNE, DENVER], DEPARTURE)

    assert set(forecasts) == {DENVER, CHEYENNE}
    assert len(requests) == 1
    assert requests[0]["latitude"] == "39.75,41.15"
    assert requests[0]["wind_speed_unit"] == "mph"
    assert requests[0]["precipitation_unit"] == "inch"
    assert (requests[0]["start_date"], requests[0]["end_date"]) == ("2026-12-18", "2026-12-22")


def test_only_new_places_are_fetched_again(requests):
    get_forecasts([DENVER], DEPARTURE)
    get_forecasts([DENVER, CHEYENNE], DEPARTURE)
    assert [sent["latitude"] for sent in requests] == ["39.75", "41.15"]


def test_steady_rain_and_showers_are_added(requests):
    conditions = get_forecasts([DENVER], DEPARTURE)[DENVER].at(DEPARTURE)
    assert conditions.weather.rain_in_per_hr == 0.3


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, json=hourly(wind_speed_10m=[None] * 120)),
        httpx.Response(200, json=[hourly(), hourly()]),
        httpx.Response(400, json={"reason": "bad"}),
    ],
    ids=["missing readings", "wrong number of places", "rejected"],
)
def test_a_bad_forecast_is_an_error_not_calm_weather(provider, response):
    provider(lambda request: response)
    with pytest.raises(ServiceUnavailable):
        get_forecasts([DENVER], DEPARTURE)


def test_nearby_points_share_a_cell():
    assert cell_for((39.7392, -104.9903)) == cell_for((39.7401, -105.0011)) == DENVER
    assert cell_for((40.7608, -111.8910)) == (40.75, -111.9)
