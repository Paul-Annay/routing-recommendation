from itertools import pairwise

import pytest
from hypothesis import given
from hypothesis import strategies as st

from trips.domain.checkpoints import checkpoint_miles, miles_covered


@pytest.mark.parametrize(
    ("route_miles", "interval", "expected"),
    [
        (100, 25, [0, 25, 50, 75, 100]),
        (110, 25, [0, 25, 50, 75, 100, 110]),
        (30, 50, [0, 30]),
        (50, 50, [0, 50]),
        (0.4, 10, [0, 0.4]),
        (1, 0.5, [0, 0.5, 1]),
    ],
)
def test_checkpoints_always_include_both_ends(route_miles, interval, expected):
    assert checkpoint_miles(route_miles, interval) == expected


def test_each_checkpoint_covers_halfway_to_its_neighbours():
    assert miles_covered([0, 25, 50, 60]) == [12.5, 25, 17.5, 5]


@pytest.mark.parametrize(("route_miles", "interval"), [(0, 25), (-1, 25), (100, 0)])
def test_impossible_distances_are_rejected(route_miles, interval):
    with pytest.raises(ValueError):
        checkpoint_miles(route_miles, interval)


def test_one_marker_is_not_a_route():
    with pytest.raises(ValueError):
        miles_covered([0])


@given(st.floats(min_value=0.1, max_value=4000), st.sampled_from([10, 25, 50]))
def test_no_gap_is_wider_than_the_interval_and_no_mile_is_lost(route_miles, interval):
    markers = checkpoint_miles(route_miles, interval)
    gaps = [b - a for a, b in pairwise(markers)]

    assert markers[0] == 0
    assert markers[-1] == route_miles
    assert all(0 < gap <= interval for gap in gaps)
    assert sum(miles_covered(markers)) == pytest.approx(route_miles)
