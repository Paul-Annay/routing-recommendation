"""Plan a trip: routes, then checkpoints and arrival times, then weather, risk and ranking."""

from dataclasses import dataclass
from datetime import datetime, timedelta

from trips.domain.checkpoints import checkpoint_miles, miles_covered
from trips.domain.forecast import Conditions, HourlyForecast
from trips.domain.geometry import Point
from trips.domain.ranking import Ranking, RouteSummary, rank_routes, summarize_route
from trips.domain.risk import CheckpointRisk, classify_checkpoint
from trips.domain.route import Route
from trips.services.errors import TooManyCheckpoints
from trips.services.routing import ROUTE_COUNT, find_routes
from trips.services.weather import Cell, cell_for, get_forecasts

INTERVALS_MILES = (10, 25, 50)
SLIDER_HOURS = 48
MAX_WEATHER_PLACES = 500
"""Open-Meteo allows 600 places a minute, so one trip must leave a little room."""


@dataclass(frozen=True, slots=True)
class TripRequest:
    origin: Point
    destination: Point
    departure: datetime
    load_lb: int
    interval_miles: int


@dataclass(frozen=True, slots=True)
class Stop:
    """Where a checkpoint is and when the truck gets there, before its weather is known."""

    mile: float
    covers_miles: float
    point: Point
    cell: Cell
    arrival: datetime


@dataclass(frozen=True, slots=True)
class Checkpoint:
    stop: Stop
    conditions: Conditions
    risk: CheckpointRisk


@dataclass(frozen=True, slots=True)
class PlannedRoute:
    route: Route
    checkpoints: list[Checkpoint]
    summary: RouteSummary


@dataclass(frozen=True, slots=True)
class PlaceForecast:
    """What the slider shows at one place: one entry for each hour after departure."""

    cell: Cell
    conditions: list[Conditions]
    risks: list[CheckpointRisk]


@dataclass(frozen=True, slots=True)
class TripPlan:
    request: TripRequest
    routes: list[PlannedRoute]
    ranking: Ranking
    forecast: list[PlaceForecast]
    notices: list[str]


def plan_trip(trip: TripRequest) -> TripPlan:
    routes = find_routes(trip.origin, trip.destination, trip.departure, trip.load_lb)
    stops = [_place_stops(route, trip) for route in routes]

    cells = list(dict.fromkeys(stop.cell for route_stops in stops for stop in route_stops))
    _check_weather_budget(len(cells), trip.interval_miles)
    forecasts = get_forecasts(cells, trip.departure)

    planned = [
        _plan_route(f"route-{number}", route, route_stops, forecasts, trip.load_lb)
        for number, (route, route_stops) in enumerate(zip(routes, stops, strict=True), start=1)
    ]
    return TripPlan(
        request=trip,
        routes=planned,
        ranking=rank_routes([route.summary for route in planned]),
        forecast=[_forecast_for_slider(cell, forecasts[cell], trip) for cell in cells],
        notices=_notices(len(planned)),
    )


def _place_stops(route: Route, trip: TripRequest) -> list[Stop]:
    miles = checkpoint_miles(route.miles, trip.interval_miles)
    stops = []
    for mile, covers in zip(miles, miles_covered(miles), strict=True):
        point = route.point_at(mile)
        arrival = trip.departure + timedelta(seconds=route.seconds_at(mile))
        stops.append(Stop(mile, covers, point, cell_for(point), arrival))
    return stops


def _plan_route(
    route_id: str,
    route: Route,
    stops: list[Stop],
    forecasts: dict[Cell, HourlyForecast],
    load_lb: int,
) -> PlannedRoute:
    checkpoints = []
    for stop in stops:
        conditions = forecasts[stop.cell].at(stop.arrival)
        risk = classify_checkpoint(conditions.weather, load_lb)
        checkpoints.append(Checkpoint(stop, conditions, risk))

    summary = summarize_route(
        route_id, [(c.risk.level, c.stop.covers_miles) for c in checkpoints], route.seconds
    )
    return PlannedRoute(route, checkpoints, summary)


def _forecast_for_slider(cell: Cell, forecast: HourlyForecast, trip: TripRequest) -> PlaceForecast:
    conditions = [
        forecast.at(trip.departure + timedelta(hours=hour)) for hour in range(SLIDER_HOURS + 1)
    ]
    risks = [classify_checkpoint(c.weather, trip.load_lb) for c in conditions]
    return PlaceForecast(cell, conditions, risks)


def _check_weather_budget(places: int, interval_miles: int) -> None:
    if places <= MAX_WEATHER_PLACES:
        return
    raise TooManyCheckpoints(
        f"Checking every {interval_miles} miles needs {places} forecasts for this trip, and the "
        f"free weather service allows about {MAX_WEATHER_PLACES} at once. Choose a longer interval."
    )


def _notices(route_count: int) -> list[str]:
    if route_count == ROUTE_COUNT:
        return []
    found = "1 truck route was" if route_count == 1 else f"{route_count} truck routes were"
    return [f"Only {found} found for this trip."]
