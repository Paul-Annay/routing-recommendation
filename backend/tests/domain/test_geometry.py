import pytest

from trips.domain.geometry import cumulative_miles, miles_between, shared_fraction, simplify

DENVER = (39.7392, -104.9903)
SALT_LAKE_CITY = (40.7608, -111.8910)


def test_distance_matches_a_known_pair_of_cities():
    assert miles_between(DENVER, SALT_LAKE_CITY) == pytest.approx(371, abs=2)


def test_cumulative_miles_starts_at_zero_and_adds_up():
    miles = cumulative_miles([DENVER, SALT_LAKE_CITY, DENVER])
    assert miles[0] == 0
    assert miles[2] == pytest.approx(2 * miles[1])


def test_simplify_drops_points_on_the_line_and_keeps_corners():
    corner = (41.0, -100.0)
    line = [(40.0, -100.0), (40.5, -100.00001), corner, (41.0, -99.5), (41.0, -99.0)]
    assert simplify(line, tolerance_miles=0.1) == [line[0], corner, line[-1]]


def test_simplify_keeps_the_turning_point_of_an_out_and_back_road():
    start, far = (40.0, -100.0), (41.0, -100.0)
    assert simplify([start, far, start], tolerance_miles=0.1) == [start, far, start]


def test_shared_fraction():
    a = [(40.0, -100.0), (40.1, -100.0)]
    b = [(40.1, -100.0), (40.2, -100.0)]
    assert shared_fraction(a, a) == 1
    assert shared_fraction(a, b) == 0.5
    assert shared_fraction(a, [(30.0, -90.0)]) == 0
