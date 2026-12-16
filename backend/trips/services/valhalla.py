"""Valhalla truck routing on OpenStreetMap data: the backup provider. It needs no key."""

import re
from typing import Any

from trips.domain.geometry import Point
from trips.domain.route import Route, main_road, route_name
from trips.services.errors import NoRouteFound, ServiceUnavailable
from trips.services.http import request
from trips.services.polyline import decode_polyline
from trips.services.truck import MAX_SPEED_KMH, gross_weight_lb

URL = "https://valhalla1.openstreetmap.de/route"
POLYLINE_PRECISION = 6
METRIC_TONS_PER_LB = 0.00045359237
TOO_FAR = 154
NO_ROUTE_CODES = {170, 171, 442}
ROAD_NUMBER = re.compile(r"^(I|US|[A-Z]{2}) (\d+\w?)$")


def find_routes(origin: Point, destination: Point, load_lb: int, count: int) -> list[Route]:
    response = request(
        "routing",
        "POST",
        URL,
        json={
            "locations": [{"lat": lat, "lon": lon} for lat, lon in (origin, destination)],
            "costing": "truck",
            "costing_options": {
                "truck": {
                    "weight": round(gross_weight_lb(load_lb) * METRIC_TONS_PER_LB, 1),
                    "top_speed": MAX_SPEED_KMH,
                }
            },
            "alternates": count - 1,
            "units": "miles",
        },
    )
    data = response.json()
    if response.status_code >= 400:
        code = data.get("error_code")
        if code == TOO_FAR:
            raise NoRouteFound(
                "The backup routing service only covers trips up to about 930 miles."
            )
        if code in NO_ROUTE_CODES:
            raise NoRouteFound("No truck route connects these two places.")
        raise ServiceUnavailable("The routing service rejected the request.")

    trips = [data["trip"], *(alternate["trip"] for alternate in data.get("alternates", []))]
    return [_parse_trip(trip) for trip in trips]


def _parse_trip(trip: dict[str, Any]) -> Route:
    points: list[Point] = []
    progress = [(0.0, 0.0)]
    roads: list[tuple[str, float]] = []
    for leg in trip["legs"]:
        points += decode_polyline(leg["shape"], POLYLINE_PRECISION)
        for step in leg["maneuvers"]:
            miles, seconds = progress[-1]
            progress.append((miles + step["length"], seconds + step["time"]))
            if road := _road_number(step.get("street_names", [])):
                roads.append((road, step["length"]))
    return Route(name=route_name(roads), points=points, progress=progress)


def _road_number(names: list[str]) -> str | None:
    """Pick "I 80" out of ["I 80", "US 30", "Lincoln Highway"] and write it as "I-80"."""
    return main_road([f"{m[1]}-{m[2]}" for name in names if (m := ROAD_NUMBER.match(name))])
