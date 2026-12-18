import logging
from dataclasses import asdict

from rest_framework.exceptions import ValidationError
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView, exception_handler

from trips.responses import trip_plan_json
from trips.serializers import PlaceSearchSerializer, TripRequestSerializer
from trips.services.errors import TripError
from trips.services.places import search_places
from trips.services.trip_planner import plan_trip

logger = logging.getLogger(__name__)


class TripPlanView(APIView):
    """GET /api/trip-plan: three routes with their weather, risk and recommendation."""

    def get(self, request: Request) -> Response:
        serializer = TripRequestSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        return Response(trip_plan_json(plan_trip(serializer.to_trip_request())))


class PlaceSearchView(APIView):
    """GET /api/places?q=: address suggestions."""

    def get(self, request: Request) -> Response:
        serializer = PlaceSearchSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        places = search_places(serializer.validated_data["q"])
        return Response({"places": [asdict(place) for place in places]})


def handle_error(error: Exception, context: dict) -> Response | None:
    """Give every error the same shape: a code, a message and, for bad input, the fields."""
    if isinstance(error, TripError):
        return _error(error.status, error.code, error.message)
    if isinstance(error, ValidationError):
        fields = {name: str(messages[0]) for name, messages in error.detail.items()}
        return _error(400, "invalid_input", "Check the trip details.", fields)
    if (response := exception_handler(error, context)) is not None:
        return response
    # Anything else is a bug. Log it, and still answer in the shape the web app reads.
    logger.exception("Unexpected error", exc_info=error)
    return _error(500, "server_error", "Something went wrong on our side. Try again.")


def _error(status: int, code: str, message: str, fields: dict | None = None) -> Response:
    body = {"code": code, "message": message, "fields": fields or {}}
    return Response({"error": body}, status=status)
