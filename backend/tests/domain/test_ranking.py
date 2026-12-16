"""One case per tie-break, the No Travel rules, then a comparison with a slow, obvious solution."""

from itertools import permutations

import pytest
from hypothesis import given
from hypothesis import strategies as st

from trips.domain.ranking import Criterion, RouteSummary, rank_routes, summarize_route
from trips.domain.risk import RiskLevel

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = RiskLevel


def route(route_id, *, no_travel=0, severe=0, high=0, average=0.0, minutes=600):
    miles = {LOW: 100, MODERATE: 0, HIGH: high, SEVERE: severe, NO_TRAVEL: no_travel}
    return RouteSummary(route_id, sum(miles.values()), minutes, miles, average)


@pytest.mark.parametrize(
    ("better", "worse", "criterion"),
    [
        (
            route("a", severe=0, high=500, average=2.0, minutes=1200),
            route("b", severe=0.1, high=0, average=0.1, minutes=300),
            Criterion.SEVERE_MILES,
        ),
        (
            route("a", severe=5, high=10, average=2.0, minutes=1200),
            route("b", severe=5, high=11, average=0.1, minutes=300),
            Criterion.HIGH_MILES,
        ),
        (
            route("a", average=0.40, minutes=1200),
            route("b", average=0.41, minutes=300),
            Criterion.AVERAGE_RISK,
        ),
        (
            route("a", average=0.4, minutes=599),
            route("b", average=0.4, minutes=600),
            Criterion.DRIVE_TIME,
        ),
        (
            route("a", severe=300, high=300, average=2.9, minutes=1200),
            route("b", no_travel=0.1, average=0.1, minutes=300),
            Criterion.NO_TRAVEL_MILES,
        ),
    ],
)
def test_each_rule_outranks_everything_below_it(better, worse, criterion):
    for order in ([better, worse], [worse, better]):
        ranking = rank_routes(order)
        assert ranking.recommended is better
        assert ranking.routes == (better, worse)
        assert ranking.lost_on == {"b": criterion}


def test_each_route_is_explained_against_the_winner():
    winner = route("winner", minutes=500)
    windy_but_fastest = route("windy", severe=50, minutes=300)
    calm_but_slower = route("slow", minutes=600)

    assert rank_routes([windy_but_fastest, calm_but_slower, winner]).lost_on == {
        "windy": Criterion.SEVERE_MILES,
        "slow": Criterion.DRIVE_TIME,
    }


def test_a_safe_route_wins_even_at_twice_the_time():
    short_and_severe = route("short", severe=20, minutes=300)
    long_and_calm = route("long", average=0.2, minutes=600)
    assert rank_routes([short_and_severe, long_and_calm]).recommended is long_and_calm


def test_nothing_is_recommended_when_every_route_has_no_travel_miles():
    ranking = rank_routes([route("a", no_travel=30), route("b", no_travel=10)])

    assert ranking.recommended is None
    assert ranking.routes[0].route_id == "b"


def test_one_open_route_is_recommended_over_two_blocked_ones():
    blocked = [route("a", no_travel=5), route("b", no_travel=1)]
    open_route = route("c", severe=200, high=200, average=2.5, minutes=2000)
    assert rank_routes([*blocked, open_route]).recommended is open_route


def test_an_exact_tie_keeps_the_routing_providers_order():
    first, second = route("first"), route("second")
    ranking = rank_routes([first, second])
    assert ranking.recommended is first
    assert ranking.lost_on == {"second": None}


def test_a_single_route_is_recommended_without_a_comparison():
    only = route("only")
    ranking = rank_routes([only])
    assert ranking.recommended is only
    assert ranking.lost_on == {}


def test_no_routes_is_an_error():
    with pytest.raises(ValueError):
        rank_routes([])


def test_summary_adds_up_miles_and_weights_the_average_by_distance():
    summary = summarize_route("a", [(LOW, 50), (HIGH, 25), (SEVERE, 25), (LOW, 100)], 7_230)

    assert summary.miles_by_level == {LOW: 150, MODERATE: 0, HIGH: 25, SEVERE: 25, NO_TRAVEL: 0}
    assert summary.total_miles == 200
    assert summary.average_risk == 0.62  # (25 * 2 + 25 * 3) / 200 = 0.625
    assert summary.drive_minutes == 120


def test_no_travel_counts_as_4_in_the_average():
    assert summarize_route("a", [(LOW, 50), (NO_TRAVEL, 50)], 3_600).average_risk == 2.0


def test_miles_are_rounded_to_what_the_driver_sees():
    summary = summarize_route("a", [(LOW, 100.04), (HIGH, 25.04), (SEVERE, 0.04)], 3_600)

    assert summary.total_miles == 125.1
    assert summary.miles_by_level[HIGH] == 25.0
    assert summary.miles_by_level[SEVERE] == 0.1  # never shown as 0


def test_a_trip_under_a_mile_still_counts():
    assert summarize_route("a", [(LOW, 0.5)], 60).total_miles == 0.5


def test_a_tiny_no_travel_stretch_still_blocks_the_route():
    summary = summarize_route("a", [(LOW, 100), (NO_TRAVEL, 0.01)], 3_600)
    assert summary.is_blocked
    assert rank_routes([summary]).recommended is None


def test_a_route_without_miles_is_an_error():
    with pytest.raises(ValueError):
        summarize_route("a", [], 3_600)


def beats(a: RouteSummary, b: RouteSummary) -> bool:
    """The brief's rules written out longhand, to check the sort against."""
    if a.miles_by_level[NO_TRAVEL] != b.miles_by_level[NO_TRAVEL]:
        return a.miles_by_level[NO_TRAVEL] < b.miles_by_level[NO_TRAVEL]
    if a.miles_by_level[SEVERE] != b.miles_by_level[SEVERE]:
        return a.miles_by_level[SEVERE] < b.miles_by_level[SEVERE]
    if a.miles_by_level[HIGH] != b.miles_by_level[HIGH]:
        return a.miles_by_level[HIGH] < b.miles_by_level[HIGH]
    if a.average_risk != b.average_risk:
        return a.average_risk < b.average_risk
    return a.drive_minutes < b.drive_minutes


# Few distinct values, so ties at every rule come up often.
few = st.integers(min_value=0, max_value=2)
random_routes = st.lists(
    st.builds(
        lambda n, s, h, a, m: route("r", no_travel=n, severe=s, high=h, average=a, minutes=m),
        few, few, few, few, few,
    ),
    min_size=1,
    max_size=3,
)  # fmt: skip


@given(random_routes)
def test_no_route_beats_the_top_one_in_any_input_order(routes):
    for order in permutations(routes):
        ranking = rank_routes(order)
        top = ranking.routes[0]
        assert not any(beats(other, top) for other in routes)
        assert (ranking.recommended is None) == all(r.is_blocked for r in routes)
