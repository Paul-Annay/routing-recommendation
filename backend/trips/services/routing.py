"""Get three route options: TomTom first, then Valhalla to fill gaps or take over."""

import logging
from datetime import datetime

from trips.domain.geometry import Point, shared_fraction
from trips.domain.route import Route
from trips.services import tomtom, valhalla
from trips.services.errors import ServiceUnavailable, TripError

logger = logging.getLogger(__name__)

ROUTE_COUNT = 3
SAME_ROUTE = 0.9


def find_routes(
    origin: Point, destination: Point, departure: datetime, load_lb: int
) -> list[Route]:
    try:
        routes = tomtom.find_routes(origin, destination, departure, load_lb, ROUTE_COUNT)
    except ServiceUnavailable:
        logger.warning("TomTom is unavailable, using Valhalla")
        return valhalla.find_routes(origin, destination, load_lb, ROUTE_COUNT)

    if len(routes) < ROUTE_COUNT:
        routes = _fill_from_valhalla(routes, origin, destination, load_lb)
    return routes[:ROUTE_COUNT]


def _fill_from_valhalla(
    routes: list[Route], origin: Point, destination: Point, load_lb: int
) -> list[Route]:
    try:
        extras = valhalla.find_routes(origin, destination, load_lb, ROUTE_COUNT)
    except TripError:
        return routes

    filled = list(routes)
    for extra in extras:
        if all(shared_fraction(extra.points, route.points) < SAME_ROUTE for route in filled):
            filled.append(extra)
    return filled
