import pytest

from trips.domain.route import Route, main_road, route_name


@pytest.fixture
def route():
    """100 miles: the first 20 take an hour (a mountain pass), the last 80 take another hour."""
    return Route(
        name="test",
        points=[(40.0, -100.0), (41.0, -100.0)],
        progress=[(0, 0), (20, 3600), (100, 7200)],
    )


@pytest.mark.parametrize(
    ("mile", "seconds"),
    [(0, 0), (10, 1800), (20, 3600), (60, 5400), (100, 7200), (101, 7200)],
)
def test_time_follows_the_speed_of_each_stretch(route, mile, seconds):
    assert route.seconds_at(mile) == seconds


def test_position_is_found_by_mile_not_by_point_number(route):
    assert route.point_at(0) == (40.0, -100.0)
    assert route.point_at(50) == pytest.approx((40.5, -100.0))
    assert route.point_at(100) == (41.0, -100.0)


def test_totals_come_from_the_provider(route):
    assert (route.miles, route.seconds) == (100, 7200)


def test_name_uses_the_longest_roads_in_driving_order():
    roads = [("I-25", 90), ("I-80", 200), ("WY-789", 2), ("I-80", 230), ("US-89", 10)]
    assert route_name(roads, limit=2) == "I-25, I-80"
    assert route_name([]) == "Local roads"


def test_interstate_number_wins_when_a_road_has_several():
    assert main_road(["US-6", "I-70", "I-76"]) == "I-70"
    assert main_road(["US-40"]) == "US-40"
    assert main_road([]) is None
