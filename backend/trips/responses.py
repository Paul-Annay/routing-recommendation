"""Turn a TripPlan into the JSON the web app reads. Distances are miles, times are local."""

from typing import Any

from trips.domain.geometry import Point, simplify
from trips.domain.ranking import RouteSummary
from trips.domain.risk import CheckpointRisk, RiskLevel
from trips.services.timezones import to_local
from trips.services.trip_planner import Checkpoint, PlaceForecast, PlannedRoute, TripPlan

LINE_TOLERANCE_MILES = 0.05


def trip_plan_json(plan: TripPlan) -> dict[str, Any]:
    trip = plan.request
    return {
        "departure": trip.departure.isoformat(timespec="seconds"),
        "load_lb": trip.load_lb,
        "interval_miles": trip.interval_miles,
        "recommendation": {
            "route_id": plan.ranking.recommended.route_id if plan.ranking.recommended else None,
            "ranking": [summary.route_id for summary in plan.ranking.routes],
            "lost_on": plan.ranking.lost_on,
        },
        "routes": [_route(route) for route in plan.routes],
        "forecast": [_place_forecast(place) for place in plan.forecast],
        "notices": plan.notices,
    }


def _route(planned: PlannedRoute) -> dict[str, Any]:
    last = planned.checkpoints[-1]
    return {
        "id": planned.summary.route_id,
        "name": planned.route.name,
        "arrival": _local_time(last),
        **_summary(planned.summary),
        "path": [_lon_lat(p) for p in simplify(planned.route.points, LINE_TOLERANCE_MILES)],
        "checkpoints": [_checkpoint(checkpoint) for checkpoint in planned.checkpoints],
    }


def _summary(summary: RouteSummary) -> dict[str, Any]:
    return {
        "distance_miles": summary.total_miles,
        "drive_minutes": summary.drive_minutes,
        "average_risk": summary.average_risk,
        "miles_by_level": {_level(lv): miles for lv, miles in summary.miles_by_level.items()},
    }


def _checkpoint(checkpoint: Checkpoint) -> dict[str, Any]:
    weather = checkpoint.conditions.weather
    return {
        "mile": round(checkpoint.stop.mile, 1),
        "position": _lon_lat(checkpoint.stop.point),
        "arrival": _local_time(checkpoint),
        "wind_mph": weather.wind_mph,
        "gust_mph": checkpoint.conditions.gust_mph,
        "rain_in_per_hr": weather.rain_in_per_hr,
        "snow_in_per_hr": weather.snow_in_per_hr,
        "risk": _risk(checkpoint.risk),
    }


def _risk(risk: CheckpointRisk) -> dict[str, Any]:
    return {
        "level": _level(risk.level),
        "causes": risk.causes,
        "raised_by_load": risk.raised_by_load,
    }


def _place_forecast(place: PlaceForecast) -> dict[str, Any]:
    return {
        "position": _lon_lat(place.cell),
        "wind_mph": [c.weather.wind_mph for c in place.conditions],
        "rain_in_per_hr": [c.weather.rain_in_per_hr for c in place.conditions],
        "snow_in_per_hr": [c.weather.snow_in_per_hr for c in place.conditions],
        "risk": [int(risk.level) for risk in place.risks],
    }


def _level(level: RiskLevel) -> str:
    return level.name.lower()


def _lon_lat(point: Point) -> list[float]:
    """GeoJSON and MapLibre put longitude first."""
    return [round(point[1], 5), round(point[0], 5)]


def _local_time(checkpoint: Checkpoint) -> str:
    return to_local(checkpoint.stop.arrival, checkpoint.stop.point).isoformat(timespec="seconds")
