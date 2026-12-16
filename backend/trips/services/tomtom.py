"""TomTom truck routing: the main provider. It handles any distance and the truck's weight."""

import logging
import re
from datetime import datetime
from itertools import pairwise
from typing import Any

from django.conf import settings

from trips.domain.geometry import Point
from trips.domain.route import Route, main_road, route_name
from trips.services.errors import NoRouteFound, ServiceUnavailable
from trips.services.http import request
from trips.services.polyline import decode_polyline
from trips.services.truck import MAX_SPEED_KMH, gross_weight_lb

logger = logging.getLogger(__name__)

URL = "https://api.tomtom.com/routing/1/calculateRoute/{start}:{end}/json"
KG_PER_LB = 0.45359237
METERS_PER_MILE = 1609.344
NO_ROUTE_CODES = {"NO_ROUTE_FOUND", "MAP_MATCHING_FAILURE", "CANNOT_RESTORE_BASEROUTE"}


def find_routes(
    origin: Point, destination: Point, departure: datetime, load_lb: int, count: int
) -> list[Route]:
    if not settings.TOMTOM_API_KEY:
        raise ServiceUnavailable("TomTom isn't set up.")

    response = request(
        "routing",
        "GET",
        URL.format(start=_coordinates(origin), end=_coordinates(destination)),
        params={
            "key": settings.TOMTOM_API_KEY,
            "travelMode": "truck",
            "vehicleWeight": round(gross_weight_lb(load_lb) * KG_PER_LB),
            "vehicleMaxSpeed": MAX_SPEED_KMH,
            "departAt": departure.isoformat(timespec="seconds"),
            "traffic": "false",
            "maxAlternatives": count - 1,
            "routeRepresentation": "encodedPolyline",
            "extendedRouteRepresentation": ["distance", "travelTime"],
            "instructionsType": "coded",
        },
    )
    if response.status_code >= 400:
        code = _error_code(response)
        if code in NO_ROUTE_CODES:
            raise NoRouteFound("No truck route connects these two places.")
        logger.warning("TomTom answered %s %s", response.status_code, code)
        raise ServiceUnavailable("The routing service rejected the request.")

    return [_parse_route(route) for route in response.json()["routes"]]


def _parse_route(data: dict[str, Any]) -> Route:
    points = [
        point
        for leg in data["legs"]
        for point in decode_polyline(leg["encodedPolyline"], leg["encodedPolylinePrecision"])
    ]
    progress = [
        (step["distanceInMeters"] / METERS_PER_MILE, float(step["travelTimeInSeconds"]))
        for step in data["progress"]
    ]
    roads = [
        (road, _miles_until(now, following))
        for now, following in pairwise(data["guidance"]["instructions"])
        if (road := main_road([_without_direction(r) for r in now.get("roadNumbers", [])]))
    ]
    return Route(name=route_name(roads), points=points, progress=progress)


def _miles_until(now: dict[str, Any], following: dict[str, Any]) -> float:
    return (following["routeOffsetInMeters"] - now["routeOffsetInMeters"]) / METERS_PER_MILE


def _without_direction(road: str) -> str:
    return re.sub(r" [NSEW]$", "", road)


def _coordinates(point: Point) -> str:
    return f"{point[0]:.5f},{point[1]:.5f}"


def _error_code(response: Any) -> str:
    try:
        return response.json()["detailedError"]["code"]
    except (ValueError, KeyError, TypeError):
        return "unknown"
