"""Turn query parameters into a checked TripRequest."""

from datetime import datetime, timedelta
from typing import Any, ClassVar

from django.utils import timezone
from rest_framework import serializers

from trips.domain.geometry import Point, miles_between
from trips.services.places import EAST, NORTH, SOUTH, WEST
from trips.services.timezones import timezone_at
from trips.services.trip_planner import INTERVALS_MILES, TripRequest

MAX_LOAD_LB = 48_000
MAX_DAYS_AHEAD = 11
"""Forecasts reach 16 days. This leaves room for a 5-day weather window after departure."""


class PointField(serializers.Field):
    """ "39.7392,-104.9903" as (latitude, longitude), inside the 48 connected states."""

    default_error_messages: ClassVar = {
        "invalid": "Use latitude,longitude, such as 39.7392,-104.9903.",
        "outside": "Choose a place in the 48 connected US states.",
    }

    def to_internal_value(self, data: Any) -> Point:
        try:
            lat, lon = (float(part) for part in str(data).split(","))
        except ValueError:
            self.fail("invalid")
        if not (SOUTH <= lat <= NORTH and WEST <= lon <= EAST):
            self.fail("outside")
        return lat, lon


class LocalDateTimeField(serializers.Field):
    """A clock time without a time zone. The origin decides the zone."""

    default_error_messages: ClassVar = {
        "invalid": "Use a local date and time, such as 2026-12-18T06:00.",
        "zone": "Leave out the time zone. Departure is in the origin's local time.",
    }

    def to_internal_value(self, data: Any) -> datetime:
        try:
            moment = datetime.fromisoformat(str(data))
        except ValueError:
            self.fail("invalid")
        if moment.tzinfo is not None:
            self.fail("zone")
        return moment


class TripRequestSerializer(serializers.Serializer):
    origin = PointField()
    destination = PointField()
    departure = LocalDateTimeField()
    load_lb = serializers.IntegerField(
        min_value=0,
        max_value=MAX_LOAD_LB,
        error_messages={
            "invalid": "Enter the load as a whole number of pounds.",
            "min_value": "Load can't be less than 0 lb.",
            "max_value": f"Load can't be more than {MAX_LOAD_LB:,} lb.",
        },
    )
    interval_miles = serializers.ChoiceField(
        choices=INTERVALS_MILES,
        default=25,
        error_messages={"invalid_choice": "Choose 10, 25 or 50 miles."},
    )

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if miles_between(attrs["origin"], attrs["destination"]) < 1:
            raise serializers.ValidationError(
                {"destination": "Choose a destination at least 1 mile from the origin."}
            )

        departure = attrs["departure"].replace(tzinfo=timezone_at(attrs["origin"]))
        now = timezone.now()
        if departure < now - timedelta(minutes=5):
            raise serializers.ValidationError({"departure": "Departure is in the past."})
        if departure > now + timedelta(days=MAX_DAYS_AHEAD):
            raise serializers.ValidationError(
                {"departure": f"Forecasts cover departures up to {MAX_DAYS_AHEAD} days ahead."}
            )
        # "Now" can be a few minutes old by the time it arrives. Routing needs a future time.
        return attrs | {"departure": max(departure, now + timedelta(minutes=1))}

    def to_trip_request(self) -> TripRequest:
        return TripRequest(**self.validated_data)


class PlaceSearchSerializer(serializers.Serializer):
    q = serializers.CharField(
        min_length=3,
        max_length=200,
        error_messages={
            "min_length": "Type at least 3 characters.",
            "blank": "Type at least 3 characters.",
        },
    )
