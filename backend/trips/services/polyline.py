"""Decode the compact text format that routing providers use for long lines."""

from trips.domain.geometry import Point


def decode_polyline(encoded: str, precision: int) -> list[Point]:
    """Each number is the change from the one before, in 5-bit pieces with the lowest first."""
    scale = 10**precision
    values = [0, 0]
    points: list[Point] = []
    index = 0
    while index < len(encoded):
        for axis in (0, 1):
            result = shift = 0
            while True:
                piece = ord(encoded[index]) - 63
                index += 1
                result |= (piece & 0x1F) << shift
                shift += 5
                if piece < 0x20:
                    break
            values[axis] += ~(result >> 1) if result & 1 else result >> 1
        points.append((values[0] / scale, values[1] / scale))
    return points
