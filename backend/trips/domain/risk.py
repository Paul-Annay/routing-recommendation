"""Classify the weather at one checkpoint, using the thresholds and load rules in the brief.

Assumptions where the brief is silent:
- The mph in the load rules is wind speed. Wind is outside the driver's control; speed is not.
- A value shared by two bands takes the higher level (0.25 in/hr of rain is High).
- A checkpoint's level is the worst of its wind, rain and snow levels.
"""

import math
from dataclasses import dataclass
from enum import IntEnum, StrEnum


class RiskLevel(IntEnum):
    """Ordered, so levels can be compared and averaged."""

    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4


class Hazard(StrEnum):
    WIND = "wind"
    RAIN = "rain"
    SNOW = "snow"


@dataclass(frozen=True, slots=True)
class Weather:
    wind_mph: float
    rain_in_per_hr: float
    snow_in_per_hr: float


@dataclass(frozen=True, slots=True)
class CheckpointRisk:
    level: RiskLevel
    wind: RiskLevel
    rain: RiskLevel
    snow: RiskLevel
    raised_by_load: bool

    @property
    def causes(self) -> tuple[Hazard, ...]:
        """The hazards that set the level. Empty when everything is Low."""
        if self.level is RiskLevel.LOW:
            return ()
        levels = {Hazard.WIND: self.wind, Hazard.RAIN: self.rain, Hazard.SNOW: self.snow}
        return tuple(hazard for hazard, level in levels.items() if level is self.level)


WIND_MODERATE_MPH = 25
WIND_HIGH_MPH = 35
WIND_SEVERE_MPH = 45
WIND_NO_TRAVEL_MPH = 55

LOAD_RAISES_HIGH_WIND_LB = 40_000
LOAD_RAISES_SEVERE_WIND_LB = 30_000


def classify_wind(wind_mph: float, load_lb: float) -> RiskLevel:
    """Wind level after the load rules. Load only matters from 35 mph up."""
    _require_reading("wind_mph", wind_mph)
    _require_reading("load_lb", load_lb)

    if wind_mph >= WIND_NO_TRAVEL_MPH:
        return RiskLevel.NO_TRAVEL
    if wind_mph >= WIND_SEVERE_MPH:
        too_heavy = load_lb > LOAD_RAISES_SEVERE_WIND_LB
        return RiskLevel.NO_TRAVEL if too_heavy else RiskLevel.SEVERE
    if wind_mph >= WIND_HIGH_MPH:
        too_heavy = load_lb > LOAD_RAISES_HIGH_WIND_LB
        return RiskLevel.SEVERE if too_heavy else RiskLevel.HIGH
    if wind_mph >= WIND_MODERATE_MPH:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def classify_rain(rain_in_per_hr: float) -> RiskLevel:
    _require_reading("rain_in_per_hr", rain_in_per_hr)
    return _classify_precipitation(
        rain_in_per_hr, moderate=0.10, high=0.25, severe=0.50, no_travel_above=1.00
    )


def classify_snow(snow_in_per_hr: float) -> RiskLevel:
    _require_reading("snow_in_per_hr", snow_in_per_hr)
    return _classify_precipitation(
        snow_in_per_hr, moderate=0.5, high=1.0, severe=2.0, no_travel_above=3.0
    )


def classify_checkpoint(weather: Weather, load_lb: float) -> CheckpointRisk:
    wind = classify_wind(weather.wind_mph, load_lb)
    rain = classify_rain(weather.rain_in_per_hr)
    snow = classify_snow(weather.snow_in_per_hr)
    return CheckpointRisk(
        level=max(wind, rain, snow),
        wind=wind,
        rain=rain,
        snow=snow,
        raised_by_load=wind > classify_wind(weather.wind_mph, load_lb=0),
    )


def _classify_precipitation(
    rate: float, *, moderate: float, high: float, severe: float, no_travel_above: float
) -> RiskLevel:
    # The brief writes No Travel as ">", so the limit itself is still Severe.
    if rate > no_travel_above:
        return RiskLevel.NO_TRAVEL
    if rate >= severe:
        return RiskLevel.SEVERE
    if rate >= high:
        return RiskLevel.HIGH
    if rate >= moderate:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


def _require_reading(name: str, value: float) -> None:
    # NaN fails every comparison, so without this check a missing reading would count as Low.
    if not math.isfinite(value) or value < 0:
        raise ValueError(f"{name} must be a finite number of 0 or more, got {value!r}")
