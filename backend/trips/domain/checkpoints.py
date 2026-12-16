"""Place checkpoints along a route and decide how many miles each one stands for."""

from collections.abc import Sequence
from itertools import pairwise


def checkpoint_miles(route_miles: float, interval_miles: float) -> list[float]:
    """Mile markers at every interval, always including the start and the destination."""
    if route_miles <= 0 or interval_miles <= 0:
        raise ValueError("route_miles and interval_miles must be more than 0")

    markers = []
    index = 0
    while index * interval_miles < route_miles:
        markers.append(float(index * interval_miles))
        index += 1
    return [*markers, float(route_miles)]


def miles_covered(markers: Sequence[float]) -> list[float]:
    """Miles each checkpoint stands for: halfway back to the last one and on to the next.

    The result always adds up to the full route length.
    """
    if len(markers) < 2:
        raise ValueError("a route needs at least a start and a destination")

    midpoints = [(a + b) / 2 for a, b in pairwise(markers)]
    edges = [markers[0], *midpoints, markers[-1]]
    return [end - start for start, end in pairwise(edges)]
