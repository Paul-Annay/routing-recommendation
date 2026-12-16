"""One driving route, in the same form whichever provider it came from."""

from bisect import bisect_right
from collections.abc import Sequence
from dataclasses import dataclass
from functools import cached_property

from trips.domain.geometry import Point, cumulative_miles


@dataclass(frozen=True)
class Route:
    name: str
    points: Sequence[Point]
    progress: Sequence[tuple[float, float]]
    """(miles, seconds) from the start, in order. The first is (0, 0), the last is the end."""

    @property
    def miles(self) -> float:
        return self.progress[-1][0]

    @property
    def seconds(self) -> float:
        return self.progress[-1][1]

    def seconds_at(self, mile: float) -> float:
        """Driving time to a mile marker, following the provider's speeds along the way."""
        i, part = _locate(self._progress_miles, mile)
        before, after = self.progress[i][1], self.progress[i + 1][1]
        return before + (after - before) * part

    def point_at(self, mile: float) -> Point:
        i, part = _locate(self._point_miles, mile)
        (lat_0, lon_0), (lat_1, lon_1) = self.points[i], self.points[i + 1]
        return lat_0 + (lat_1 - lat_0) * part, lon_0 + (lon_1 - lon_0) * part

    @cached_property
    def _progress_miles(self) -> list[float]:
        return [miles for miles, _ in self.progress]

    @cached_property
    def _point_miles(self) -> list[float]:
        # Scaled so the drawn line and the provider's own distance end at the same mile.
        measured = cumulative_miles(self.points)
        scale = self.miles / measured[-1] if measured[-1] else 0.0
        return [miles * scale for miles in measured]


def route_name(roads: Sequence[tuple[str, float]], limit: int = 3) -> str:
    """Name a route after its longest roads, in driving order. Takes (road, miles) pairs."""
    miles_by_road: dict[str, float] = {}
    for road, miles in roads:
        miles_by_road[road] = miles_by_road.get(road, 0.0) + miles

    longest = sorted(miles_by_road, key=lambda road: miles_by_road[road], reverse=True)[:limit]
    return ", ".join(road for road in miles_by_road if road in longest) or "Local roads"


def main_road(road_numbers: Sequence[str]) -> str | None:
    """A road can have several numbers. Drivers know it by the Interstate one."""
    return min(road_numbers, key=lambda road: not road.startswith("I-"), default=None)


def _locate(values: Sequence[float], target: float) -> tuple[int, float]:
    """Find the pair of rising values around the target, and how far between them it sits."""
    i = min(max(bisect_right(values, target) - 1, 0), len(values) - 2)
    gap = values[i + 1] - values[i]
    part = (target - values[i]) / gap if gap else 0.0
    return i, min(max(part, 0.0), 1.0)
