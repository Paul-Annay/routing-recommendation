"""Hourly forecasts from Open-Meteo, in mph and inches.

Open-Meteo counts every location as one call (600 a minute for each IP address), so nearby points
share a reading and readings are cached.
"""

from collections.abc import Iterable
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

from django.core.cache import cache

from trips.domain.forecast import HourlyForecast
from trips.domain.geometry import Point
from trips.services.errors import ServiceUnavailable
from trips.services.http import request

URL = "https://api.open-meteo.com/v1/forecast"
CELL_DEGREES = 0.05  # about 3 miles, close to the detail of the US weather model
CACHE_SECONDS = 30 * 60
DAYS = 5  # any start time that day, plus the longest US trip
READINGS = ("wind_speed_10m", "wind_gusts_10m", "rain", "showers", "snowfall")

Cell = tuple[float, float]


def cell_for(point: Point) -> Cell:
    lat, lon = (round(round(value / CELL_DEGREES) * CELL_DEGREES, 2) for value in point)
    return lat, lon


def get_forecasts(cells: Iterable[Cell], first_moment: datetime) -> dict[Cell, HourlyForecast]:
    first_day = first_moment.astimezone(UTC).date()
    keys = {cell: f"weather:{first_day}:{cell[0]}:{cell[1]}" for cell in dict.fromkeys(cells)}

    cached = cache.get_many(keys.values())
    forecasts = {cell: cached[key] for cell, key in keys.items() if key in cached}
    missing = [cell for cell in keys if cell not in forecasts]
    if missing:
        fetched = _fetch(missing, first_day)
        cache.set_many({keys[cell]: value for cell, value in fetched.items()}, CACHE_SECONDS)
        forecasts |= fetched
    return forecasts


def _fetch(cells: list[Cell], first_day: date) -> dict[Cell, HourlyForecast]:
    response = request(
        "weather",
        "POST",
        URL,
        data={
            "latitude": ",".join(str(lat) for lat, _ in cells),
            "longitude": ",".join(str(lon) for _, lon in cells),
            "hourly": ",".join(READINGS),
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timezone": "GMT",
            "start_date": first_day.isoformat(),
            "end_date": (first_day + timedelta(days=DAYS - 1)).isoformat(),
        },
    )
    if response.status_code >= 400:
        raise ServiceUnavailable("The weather service rejected the request.")

    body = response.json()
    places = body if isinstance(body, list) else [body]
    if len(places) != len(cells):
        raise ServiceUnavailable("The weather service sent an incomplete forecast.")

    start = datetime.combine(first_day, time(), tzinfo=UTC)
    return {cell: _parse(place["hourly"], start) for cell, place in zip(cells, places, strict=True)}


def _parse(hourly: dict[str, list[Any]], start: datetime) -> HourlyForecast:
    # A gap must never be read as calm weather.
    if any(value is None for reading in READINGS for value in hourly[reading]):
        raise ServiceUnavailable("The weather service sent an incomplete forecast.")

    return HourlyForecast(
        start=start,
        wind_mph=hourly["wind_speed_10m"],
        gust_mph=hourly["wind_gusts_10m"],
        # Open-Meteo splits rain into steady rain and showers. The truck meets both.
        rain_in=[
            round(rain + showers, 3)
            for rain, showers in zip(hourly["rain"], hourly["showers"], strict=True)
        ],
        snow_in=hourly["snowfall"],
    )
