"""Distances and shapes on the map. Points are (latitude, longitude) in degrees."""

from collections.abc import Sequence
from itertools import accumulate, pairwise
from math import asin, cos, hypot, radians, sin, sqrt

Point = tuple[float, float]

EARTH_RADIUS_MILES = 3958.8
MILES_PER_DEGREE_LATITUDE = 69.0


def miles_between(a: Point, b: Point) -> float:
    """Straight-line distance over the Earth's surface (the haversine formula)."""
    lat_a, lon_a, lat_b, lon_b = map(radians, (*a, *b))
    h = sin((lat_b - lat_a) / 2) ** 2 + cos(lat_a) * cos(lat_b) * sin((lon_b - lon_a) / 2) ** 2
    return 2 * EARTH_RADIUS_MILES * asin(sqrt(h))


def cumulative_miles(points: Sequence[Point]) -> list[float]:
    return list(accumulate((miles_between(a, b) for a, b in pairwise(points)), initial=0.0))


def simplify(points: Sequence[Point], tolerance_miles: float) -> list[Point]:
    """Drop points that sit within the tolerance of the line (the Douglas-Peucker algorithm)."""
    if len(points) < 3:
        return list(points)

    scale = cos(radians(points[0][0]))
    flat = [(lon * scale, lat) for lat, lon in points]
    tolerance = tolerance_miles / MILES_PER_DEGREE_LATITUDE

    keep = {0, len(points) - 1}
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        farthest, distance = _farthest_from_line(flat, first, last)
        if distance > tolerance:
            keep.add(farthest)
            stack += [(first, farthest), (farthest, last)]
    return [points[i] for i in sorted(keep)]


def _farthest_from_line(flat: Sequence[Point], first: int, last: int) -> tuple[int, float]:
    (x0, y0), (x1, y1) = flat[first], flat[last]
    dx, dy = x1 - x0, y1 - y0
    length_squared = dx * dx + dy * dy
    farthest, largest = first, 0.0
    for i in range(first + 1, last):
        x, y = flat[i]
        along = ((x - x0) * dx + (y - y0) * dy) / length_squared if length_squared else 0.0
        along = min(1.0, max(0.0, along))
        distance = hypot(x - x0 - along * dx, y - y0 - along * dy)
        if distance > largest:
            farthest, largest = i, distance
    return farthest, largest


def shared_fraction(a: Sequence[Point], b: Sequence[Point]) -> float:
    """Roughly how much of the shorter route both routes have in common, from 0 to 1."""
    cells_a, cells_b = _cells(a), _cells(b)
    return len(cells_a & cells_b) / min(len(cells_a), len(cells_b))


def _cells(points: Sequence[Point]) -> set[Point]:
    return {(round(lat, 2), round(lon, 2)) for lat, lon in points}
