"""The whole trip plan through the API, with made-up routes and weather."""

from datetime import UTC, datetime, timedelta

import pytest
from rest_framework.test import APIClient

from trips import serializers
from trips.domain.forecast import HourlyForecast
from trips.domain.route import Route
from trips.services import trip_planner
from trips.services.errors import NoRouteFound, ServiceBusy

NOW = datetime(2026, 12, 18, 0, tzinfo=UTC)
TRIP = {
    "origin": "39.7392,-104.9903",
    "destination": "39.7392,-100.9903",
    "departure": "2026-12-18T06:00",
    "load_lb": "42000",
    "interval_miles": "50",
}


def straight_route(name, lat, hours):
    """100 miles due east along one line of latitude."""
    return Route(name, [(lat, -104.0), (lat, -102.0)], [(0, 0), (100, hours * 3600)])


NORTH = straight_route("North", 41.0, hours=2)
SOUTH = straight_route("South", 39.0, hours=3)
MIDDLE = straight_route("Middle", 40.0, hours=4)


@pytest.fixture(autouse=True)
def world(monkeypatch):
    """Calm weather and three routes. Tests change the winds: {latitude: {UTC hour: mph}}."""
    winds = {}

    def forecasts(cells, first_moment):
        start = datetime.combine(first_moment.astimezone(UTC).date(), datetime.min.time(), UTC)
        return {
            cell: HourlyForecast(
                start=start,
                wind_mph=[float(winds.get(cell[0], {}).get(hour, 5)) for hour in range(120)],
                gust_mph=[9.0] * 120,
                rain_in=[0.0] * 120,
                snow_in=[0.0] * 120,
            )
            for cell in cells
        }

    monkeypatch.setattr(serializers.timezone, "now", lambda: NOW)
    monkeypatch.setattr(trip_planner, "get_forecasts", forecasts)
    monkeypatch.setattr(trip_planner, "find_routes", lambda *args: [NORTH, SOUTH, MIDDLE])
    return winds


def get_plan(**changes):
    return APIClient().get("/api/trip-plan", TRIP | changes)


def test_calm_weather_recommends_the_fastest_route():
    plan = get_plan().json()

    assert plan["recommendation"] == {
        "route_id": "route-1",
        "ranking": ["route-1", "route-2", "route-3"],
        "lost_on": {"route-2": "drive_minutes", "route-3": "drive_minutes"},
    }
    assert [route["drive_minutes"] for route in plan["routes"]] == [120, 180, 240]
    assert plan["notices"] == []


def test_weather_is_read_when_the_truck_arrives_not_when_it_leaves(world):
    # 6:00 AM in Denver is 13:00 UTC. North reaches mile 50 at 14:00 and the end at 15:00.
    world[41.0] = {13: 5, 14: 50, 15: 5}

    north = get_plan().json()["routes"][0]

    assert [c["wind_mph"] for c in north["checkpoints"]] == [5, 50, 5]
    assert [c["arrival"] for c in north["checkpoints"]] == [
        "2026-12-18T06:00:00-07:00",
        "2026-12-18T07:00:00-07:00",
        "2026-12-18T08:00:00-07:00",
    ]


def test_a_storm_that_passes_before_the_truck_arrives_does_not_count(world):
    world[41.0] = dict.fromkeys(range(14), 70)  # gone by 14:00, when the truck is at mile 50

    north = get_plan(departure="2026-12-18T07:00").json()["routes"][0]

    assert north["miles_by_level"]["low"] == 100


def test_a_slower_route_wins_when_the_fast_one_is_windy(world):
    world[41.0] = {14: 40}  # 35-44 mph with over 40,000 lb is Severe
    plan = get_plan().json()

    assert plan["recommendation"]["route_id"] == "route-2"
    assert plan["recommendation"]["lost_on"]["route-1"] == "severe_miles"
    assert plan["routes"][0]["miles_by_level"]["severe"] == 50
    assert plan["routes"][0]["checkpoints"][1]["risk"] == {
        "level": "severe",
        "causes": ["wind"],
        "raised_by_load": True,
    }


def test_a_lighter_load_lowers_the_risk_in_the_same_wind(world):
    world[41.0] = {14: 40}
    miles = get_plan(load_lb="40000").json()["routes"][0]["miles_by_level"]
    assert (miles["high"], miles["severe"]) == (50, 0)


def test_nothing_is_recommended_when_every_route_is_closed(world):
    world |= {41.0: {14: 60}, 39.0: {14: 60, 15: 60}, 40.0: {15: 60}}
    plan = get_plan().json()

    assert plan["recommendation"]["route_id"] is None
    assert len(plan["recommendation"]["ranking"]) == 3


def test_slider_has_49_hourly_steps_from_departure(world):
    world[41.0] = {13: 30, 14: 60}
    place = get_plan().json()["forecast"][0]

    assert len(place["wind_mph"]) == len(place["risk"]) == 49
    assert place["wind_mph"][:3] == [30, 60, 5]
    assert place["risk"][:3] == [1, 4, 0]


def test_arrival_uses_the_destinations_time_zone(monkeypatch):
    to_kansas = Route("East", [(39.7, -104.9), (39.0, -95.7)], [(0, 0), (500, 8 * 3600)])
    monkeypatch.setattr(trip_planner, "find_routes", lambda *args: [to_kansas])

    plan = get_plan().json()

    assert plan["routes"][0]["arrival"] == "2026-12-18T15:00:00-06:00"
    assert plan["notices"] == ["Only 1 truck route was found for this trip."]


@pytest.mark.parametrize(
    ("changes", "field", "message"),
    [
        ({"origin": "Denver"}, "origin", "latitude,longitude"),
        ({"origin": "nan,nan"}, "origin", "48 connected"),
        ({"destination": "21.3,-157.8"}, "destination", "48 connected"),
        ({"destination": TRIP["origin"]}, "destination", "at least 1 mile"),
        ({"load_lb": "-1"}, "load_lb", "less than 0"),
        ({"load_lb": "48001"}, "load_lb", "48,000"),
        ({"load_lb": "heavy"}, "load_lb", "whole number"),
        ({"interval_miles": "15"}, "interval_miles", "10, 25 or 50"),
        ({"departure": "tomorrow"}, "departure", "local date and time"),
        ({"departure": "2026-12-18T06:00Z"}, "departure", "time zone"),
        ({"departure": "2026-12-17T16:00"}, "departure", "past"),
        ({"departure": "2026-12-29T06:00"}, "departure", "11 days"),
    ],
)
def test_bad_input_says_what_to_fix(changes, field, message):
    response = get_plan(**changes)

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_input"
    assert message in response.json()["error"]["fields"][field]


@pytest.mark.parametrize("load_lb", ["0", "48000"])
def test_load_limits_are_allowed(load_lb):
    assert get_plan(load_lb=load_lb).status_code == 200


def test_the_last_bookable_departure_still_has_weather():
    latest = NOW + timedelta(days=serializers.MAX_DAYS_AHEAD) - timedelta(hours=7)
    assert get_plan(departure=latest.strftime("%Y-%m-%dT%H:%M")).status_code == 200


def test_too_many_checkpoints_is_explained(monkeypatch):
    monkeypatch.setattr(trip_planner, "MAX_WEATHER_PLACES", 5)
    response = get_plan(interval_miles="10")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "too_many_checkpoints"


@pytest.mark.parametrize(
    ("error", "status"), [(NoRouteFound("No route."), 422), (ServiceBusy("Busy."), 503)]
)
def test_provider_problems_become_clear_errors(monkeypatch, error, status):
    def fail(*args):
        raise error

    monkeypatch.setattr(trip_planner, "find_routes", fail)
    response = get_plan()

    assert response.status_code == status
    assert response.json()["error"]["message"] == error.message


def test_place_search_needs_three_letters():
    response = APIClient().get("/api/places", {"q": "de"})
    assert response.status_code == 400
    assert response.json()["error"]["fields"]["q"] == "Type at least 3 characters."


def test_an_unexpected_failure_still_answers_in_json(monkeypatch):
    def broken(*args):
        raise RuntimeError("bug")

    monkeypatch.setattr(trip_planner, "find_routes", broken)
    response = get_plan()

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "server_error"
    assert "bug" not in response.json()["error"]["message"]
