"""Read the weather at one place and one moment out of an hourly forecast."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from trips.domain.risk import Weather

SECONDS_PER_HOUR = 3600


@dataclass(frozen=True, slots=True)
class Conditions:
    weather: Weather
    gust_mph: float


@dataclass(frozen=True, slots=True)
class HourlyForecast:
    """Readings on the hour, starting at `start`.

    Wind is the speed at that moment. Gust, rain and snow cover the hour that ended then.
    """

    start: datetime
    wind_mph: Sequence[float]
    gust_mph: Sequence[float]
    rain_in: Sequence[float]
    snow_in: Sequence[float]

    def at(self, moment: datetime) -> Conditions:
        hours = (moment - self.start).total_seconds() / SECONDS_PER_HOUR
        before = int(hours)
        after = before + 1
        if hours < 0 or after >= len(self.wind_mph):
            raise ValueError(f"{moment.isoformat()} is outside this forecast")

        part = hours - before
        wind = self.wind_mph[before] + (self.wind_mph[after] - self.wind_mph[before]) * part
        return Conditions(
            weather=Weather(
                # Rounded like the forecast itself, so the level always matches the number shown.
                wind_mph=round(wind, 1),
                # 6:20 falls in the hour that ends at 7:00.
                rain_in_per_hr=self.rain_in[after],
                snow_in_per_hr=self.snow_in[after],
            ),
            gust_mph=self.gust_mph[after],
        )
