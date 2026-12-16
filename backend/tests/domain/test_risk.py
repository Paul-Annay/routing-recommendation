"""Both sides of every threshold in the brief, then rules that must hold for any input."""

import math

import pytest
from hypothesis import given
from hypothesis import strategies as st

from trips.domain.risk import (
    Hazard,
    RiskLevel,
    Weather,
    classify_checkpoint,
    classify_rain,
    classify_snow,
    classify_wind,
)

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = RiskLevel

winds = st.floats(min_value=0, max_value=200)
loads = st.integers(min_value=0, max_value=80_000)
rates = st.floats(min_value=0, max_value=10)


@pytest.mark.parametrize(
    ("wind_mph", "expected"),
    [
        (0, LOW),
        (24.9, LOW),
        (25, MODERATE),
        (34, MODERATE),
        (34.9, MODERATE),  # the brief's table skips from 34 to 35
        (35, HIGH),
        (44.9, HIGH),
        (45, SEVERE),
        (54.9, SEVERE),
        (55, NO_TRAVEL),
        (120, NO_TRAVEL),
    ],
)
def test_wind_with_an_empty_truck(wind_mph, expected):
    assert classify_wind(wind_mph, load_lb=0) is expected


@pytest.mark.parametrize(
    ("wind_mph", "load_lb", "expected"),
    [
        # 35-44 mph: over 40,000 lb becomes Severe
        (34.9, 48_000, MODERATE),
        (35, 40_000, HIGH),
        (35, 40_001, SEVERE),
        (44.9, 40_000, HIGH),
        (44.9, 40_001, SEVERE),
        # 45-54 mph: over 30,000 lb becomes No Travel
        (45, 30_000, SEVERE),
        (45, 30_001, NO_TRAVEL),
        (54.9, 30_000, SEVERE),
        (54.9, 30_001, NO_TRAVEL),
        # 35-44 mph isn't affected by the 30,000 lb rule
        (44.9, 30_001, HIGH),
        # 55 mph and over: any load
        (55, 0, NO_TRAVEL),
        (55, 48_000, NO_TRAVEL),
    ],
)
def test_load_rules(wind_mph, load_lb, expected):
    assert classify_wind(wind_mph, load_lb) is expected


@pytest.mark.parametrize(
    ("rain", "expected"),
    [
        (0, LOW),
        (0.099, LOW),
        (0.10, MODERATE),
        (0.249, MODERATE),
        (0.25, HIGH),
        (0.499, HIGH),
        (0.50, SEVERE),
        (1.00, SEVERE),
        (1.001, NO_TRAVEL),
    ],
)
def test_rain(rain, expected):
    assert classify_rain(rain) is expected


@pytest.mark.parametrize(
    ("snow", "expected"),
    [
        (0, LOW),
        (0.49, LOW),
        (0.5, MODERATE),
        (0.99, MODERATE),
        (1.0, HIGH),
        (1.99, HIGH),
        (2.0, SEVERE),
        (3.0, SEVERE),
        (3.01, NO_TRAVEL),
    ],
)
def test_snow(snow, expected):
    assert classify_snow(snow) is expected


@pytest.mark.parametrize(
    ("wind", "rain", "snow", "load", "level", "causes", "raised_by_load"),
    [
        (10, 0, 0, 0, LOW, (), False),
        (30, 0.3, 0, 0, HIGH, (Hazard.RAIN,), False),
        (46, 0, 0.7, 0, SEVERE, (Hazard.WIND,), False),
        (10, 0, 3.5, 0, NO_TRAVEL, (Hazard.SNOW,), False),
        (30, 0.2, 0.7, 0, MODERATE, (Hazard.WIND, Hazard.RAIN, Hazard.SNOW), False),
        (47, 0, 0, 42_000, NO_TRAVEL, (Hazard.WIND,), True),
        (60, 0, 0, 42_000, NO_TRAVEL, (Hazard.WIND,), False),
        # The load raised the wind to Severe, but the snow is worse still.
        (36, 0, 3.5, 42_000, NO_TRAVEL, (Hazard.SNOW,), True),
    ],
)
def test_checkpoint_takes_the_worst_hazard(wind, rain, snow, load, level, causes, raised_by_load):
    risk = classify_checkpoint(Weather(wind, rain, snow), load)

    assert risk.level is level
    assert risk.causes == causes
    assert risk.raised_by_load is raised_by_load


@pytest.mark.parametrize("bad", [math.nan, math.inf, -0.1])
def test_bad_readings_are_rejected_instead_of_counting_as_low(bad):
    with pytest.raises(ValueError, match="wind_mph"):
        classify_wind(bad, 0)
    with pytest.raises(ValueError, match="load_lb"):
        classify_wind(0, bad)
    with pytest.raises(ValueError, match="rain_in_per_hr"):
        classify_rain(bad)
    with pytest.raises(ValueError, match="snow_in_per_hr"):
        classify_snow(bad)


@given(winds, winds, loads, loads)
def test_more_wind_or_more_load_never_lowers_the_risk(wind_a, wind_b, load_a, load_b):
    calmer, stronger = sorted((wind_a, wind_b))
    lighter, heavier = sorted((load_a, load_b))
    assert classify_wind(calmer, lighter) <= classify_wind(stronger, heavier)


@given(rates, rates)
def test_more_rain_or_snow_never_lowers_the_risk(rate_a, rate_b):
    less, more = sorted((rate_a, rate_b))
    assert classify_rain(less) <= classify_rain(more)
    assert classify_snow(less) <= classify_snow(more)


@given(winds, loads)
def test_load_raises_wind_by_at_most_one_level(wind, load):
    empty = classify_wind(wind, 0)
    assert empty <= classify_wind(wind, load) <= empty + 1


@given(winds, rates, rates, loads)
def test_no_single_hazard_is_worse_than_the_checkpoint(wind, rain, snow, load):
    risk = classify_checkpoint(Weather(wind, rain, snow), load)
    assert risk.level in (risk.wind, risk.rain, risk.snow)
    assert risk.level >= max(risk.wind, risk.rain, risk.snow)
