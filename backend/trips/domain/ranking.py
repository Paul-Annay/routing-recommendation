"""Rank routes in the brief's order: each rule only breaks a tie in the rule before it.

Assumption: the brief's order never mentions No Travel, so fewest No Travel miles comes first.
A route with any No Travel miles is never recommended. If every route has some, nothing is
recommended and the top-ranked route is only the least bad.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from enum import StrEnum

from trips.domain.risk import RiskLevel


class Criterion(StrEnum):
    NO_TRAVEL_MILES = "no_travel_miles"
    SEVERE_MILES = "severe_miles"
    HIGH_MILES = "high_miles"
    AVERAGE_RISK = "average_risk"
    DRIVE_TIME = "drive_minutes"


@dataclass(frozen=True, slots=True)
class RouteSummary:
    """Values are rounded to what the driver sees, so a tie on screen is a tie here."""

    route_id: str
    total_miles: float
    drive_minutes: int
    miles_by_level: dict[RiskLevel, float]
    average_risk: float

    @property
    def is_blocked(self) -> bool:
        return self.miles_by_level[RiskLevel.NO_TRAVEL] > 0

    def value(self, criterion: Criterion) -> float:
        match criterion:
            case Criterion.NO_TRAVEL_MILES:
                return self.miles_by_level[RiskLevel.NO_TRAVEL]
            case Criterion.SEVERE_MILES:
                return self.miles_by_level[RiskLevel.SEVERE]
            case Criterion.HIGH_MILES:
                return self.miles_by_level[RiskLevel.HIGH]
            case Criterion.AVERAGE_RISK:
                return self.average_risk
            case Criterion.DRIVE_TIME:
                return self.drive_minutes


@dataclass(frozen=True, slots=True)
class Ranking:
    routes: tuple[RouteSummary, ...]
    """Best first."""

    recommended: RouteSummary | None
    """None when every route has No Travel miles."""

    lost_on: dict[str, Criterion | None]
    """For each other route, the first rule where the top one beats it. None is an exact tie."""


def summarize_route(
    route_id: str,
    checkpoints: Iterable[tuple[RiskLevel, float]],
    drive_seconds: float,
) -> RouteSummary:
    """Add up one route from (level, miles covered) for each checkpoint."""
    miles_by_level = dict.fromkeys(RiskLevel, 0.0)
    for level, miles in checkpoints:
        miles_by_level[level] += miles

    total_miles = sum(miles_by_level.values())
    if total_miles <= 0:
        raise ValueError("a route needs checkpoints that cover more than 0 miles")

    weighted = sum(level * miles for level, miles in miles_by_level.items())
    return RouteSummary(
        route_id=route_id,
        total_miles=round(total_miles, 1),
        drive_minutes=round(drive_seconds / 60),
        miles_by_level={level: _display_miles(miles) for level, miles in miles_by_level.items()},
        average_risk=round(weighted / total_miles, 2),
    )


def rank_routes(routes: Sequence[RouteSummary]) -> Ranking:
    if not routes:
        raise ValueError("there are no routes to rank")

    ordered = tuple(sorted(routes, key=lambda route: [route.value(c) for c in Criterion]))
    best = ordered[0]
    return Ranking(
        routes=ordered,
        recommended=None if best.is_blocked else best,
        lost_on={route.route_id: _first_difference(best, route) for route in ordered[1:]},
    )


def _first_difference(a: RouteSummary, b: RouteSummary) -> Criterion | None:
    return next((c for c in Criterion if a.value(c) != b.value(c)), None)


def _display_miles(miles: float) -> float:
    # A short dangerous stretch must never round down to "0 miles".
    return max(round(miles, 1), 0.1) if miles > 0 else 0.0
