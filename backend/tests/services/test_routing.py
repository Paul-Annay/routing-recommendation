import json
import logging
from datetime import UTC, datetime

import httpx
import pytest

from trips.services import routing
from trips.services.errors import NoRouteFound, ServiceBusy, ServiceUnavailable
from trips.services.polyline import decode_polyline

DENVER = (39.7392, -104.9903)
SALT_LAKE_CITY = (40.7608, -111.8910)
DEPARTURE = datetime(2026, 12, 18, 13, tzinfo=UTC)

LINE_A = "_p~iF~ps|U_ulLnnqC_mqNvxq`@"  # Google's published example
LINE_B = "_c`|@_c`|@_ibE_ibE"
LINE_C = "~ps|U_p~iF_ibE_ibE"


def tomtom_route(line=LINE_A, road="I-80 W"):
    return {
        "legs": [{"encodedPolyline": line, "encodedPolylinePrecision": 5}],
        "progress": [
            {"pointIndex": 0, "distanceInMeters": 0, "travelTimeInSeconds": 0},
            {"pointIndex": 2, "distanceInMeters": 160_934.4, "travelTimeInSeconds": 5400},
        ],
        "guidance": {
            "instructions": [
                {"routeOffsetInMeters": 0, "roadNumbers": ["US-30 W", road]},
                {"routeOffsetInMeters": 160_934.4},
            ]
        },
    }


def valhalla_trip(line=LINE_A):
    step = {"length": 50.0, "time": 2700.0, "street_names": ["Lincoln Highway", "US 30", "I 80"]}
    return {"legs": [{"shape": line, "maneuvers": [step, step]}]}


def by_host(tomtom, valhalla=None):
    def handler(request: httpx.Request) -> httpx.Response:
        answer = tomtom if "tomtom" in request.url.host else valhalla
        assert answer is not None, f"unexpected request to {request.url.host}"
        return answer(request) if callable(answer) else answer

    return handler


def find():
    return routing.find_routes(DENVER, SALT_LAKE_CITY, DEPARTURE, load_lb=42_000)


def test_polyline_matches_the_published_example():
    expected = [(38.5, -120.2), (40.7, -120.95), (43.252, -126.453)]
    assert decode_polyline(LINE_A, precision=5) == expected


def test_three_tomtom_routes_are_used_as_they_are(provider):
    routes = [tomtom_route(LINE_A), tomtom_route(LINE_B), tomtom_route(LINE_C)]
    provider(by_host(httpx.Response(200, json={"routes": routes})))

    found = find()

    assert len(found) == 3
    assert found[0].name == "I-80"
    assert found[0].miles == pytest.approx(100)
    assert found[0].seconds_at(50) == pytest.approx(2700)


def test_tomtom_is_asked_for_a_loaded_truck(provider):
    asked = {}

    def tomtom(request):
        asked.update(request.url.params)
        return httpx.Response(200, json={"routes": [tomtom_route()] * 3})

    provider(by_host(tomtom))
    find()

    assert asked["travelMode"] == "truck"
    assert asked["vehicleWeight"] == "34927"  # 35,000 lb truck + 42,000 lb load, in kg
    assert asked["maxAlternatives"] == "2"
    assert asked["departAt"] == "2026-12-18T13:00:00+00:00"


def test_gaps_are_filled_from_valhalla_without_repeating_a_route(provider):
    tomtom = httpx.Response(200, json={"routes": [tomtom_route(LINE_A)]})
    # Valhalla writes lines with 6 decimals, so these are ten times smaller than LINE_A.
    alternates = [{"trip": valhalla_trip(LINE_B)}, {"trip": valhalla_trip(LINE_C)}]
    body = {"trip": valhalla_trip(LINE_B), "alternates": alternates}
    provider(by_host(tomtom, httpx.Response(200, json=body)))

    found = find()

    assert len(found) == 3
    assert found[1].points != found[2].points


def test_valhalla_takes_over_when_tomtom_is_down(provider):
    sent = {}

    def valhalla(request):
        sent.update(json.loads(request.content))
        return httpx.Response(200, json={"trip": valhalla_trip()})

    provider(by_host(httpx.Response(500), valhalla))
    (route,) = find()

    assert (route.name, route.miles, route.seconds) == ("I-80", 100, 5400)
    assert sent["costing"] == "truck"
    assert sent["costing_options"]["truck"]["weight"] == 34.9


def test_fewer_routes_are_fine_when_the_backup_fails(provider):
    provider(by_host(httpx.Response(200, json={"routes": [tomtom_route()]}), httpx.Response(500)))
    assert len(find()) == 1


def test_no_route_is_final_and_skips_the_backup(provider):
    body = {"detailedError": {"code": "NO_ROUTE_FOUND"}}
    provider(by_host(httpx.Response(400, json=body)))
    with pytest.raises(NoRouteFound, match="No truck route"):
        find()


@pytest.mark.parametrize(
    ("status", "body", "error", "message"),
    [
        (400, {"error_code": 154}, NoRouteFound, "930 miles"),
        (400, {"error_code": 442}, NoRouteFound, "No truck route"),
        (400, {"error_code": 100}, ServiceUnavailable, "rejected"),
        (429, {}, ServiceBusy, "busy"),
    ],
)
def test_backup_errors_are_explained(provider, status, body, error, message):
    provider(by_host(httpx.Response(503), httpx.Response(status, json=body)))
    with pytest.raises(error, match=message):
        find()


def test_the_key_never_reaches_logs_or_messages(provider, caplog):
    def offline(request):
        raise httpx.ConnectError(f"failed: {request.url}")

    provider(by_host(offline, offline))
    with caplog.at_level(logging.DEBUG), pytest.raises(ServiceUnavailable) as caught:
        find()

    assert "test-key" not in caplog.text
    assert "test-key" not in str(caught.value)
