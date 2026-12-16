from datetime import UTC, datetime, timedelta

import pytest

from trips.domain.forecast import HourlyForecast

SIX = datetime(2026, 12, 18, 6, tzinfo=UTC)


@pytest.fixture
def forecast():
    return HourlyForecast(
        start=SIX,
        wind_mph=[20, 40, 30],
        gust_mph=[25, 50, 45],
        rain_in=[0.9, 0.1, 0.2],
        snow_in=[0.0, 1.0, 2.0],
    )


def test_wind_changes_smoothly_between_hours(forecast):
    winds = [forecast.at(SIX + timedelta(minutes=m)).weather.wind_mph for m in (0, 15, 30, 60, 90)]
    assert winds == [20, 25, 30, 40, 35]


@pytest.mark.parametrize(("minutes", "rain", "snow"), [(0, 0.1, 1), (59, 0.1, 1), (60, 0.2, 2)])
def test_rain_and_snow_come_from_the_hour_being_driven(forecast, minutes, rain, snow):
    weather = forecast.at(SIX + timedelta(minutes=minutes)).weather
    assert (weather.rain_in_per_hr, weather.snow_in_per_hr) == (rain, snow)


def test_gusts_come_from_the_hour_being_driven(forecast):
    assert forecast.at(SIX + timedelta(minutes=20)).gust_mph == 50


@pytest.mark.parametrize("minutes", [-1, 120, 500])
def test_times_outside_the_forecast_are_an_error(forecast, minutes):
    with pytest.raises(ValueError, match="outside"):
        forecast.at(SIX + timedelta(minutes=minutes))


def test_local_times_are_matched_to_the_right_hour(forecast):
    denver = datetime.fromisoformat("2026-12-17T23:30:00-07:00")
    assert forecast.at(denver) == forecast.at(SIX + timedelta(minutes=30))
