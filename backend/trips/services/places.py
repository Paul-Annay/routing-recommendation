"""Search US addresses, cities and truck stops with Photon (OpenStreetMap data)."""

from dataclasses import dataclass
from typing import Any

from django.core.cache import cache

from trips.services.errors import ServiceUnavailable
from trips.services.http import request

URL = "https://photon.komoot.io/api/"
WEST, SOUTH, EAST, NORTH = -125.0, 24.0, -66.0, 50.0  # the 48 connected states
MAX_RESULTS = 6
CACHE_SECONDS = 24 * 60 * 60


@dataclass(frozen=True, slots=True)
class Place:
    label: str
    lat: float
    lon: float


def search_places(query: str) -> list[Place]:
    key = f"places:{query.casefold().encode().hex()}"
    if (found := cache.get(key)) is not None:
        return found

    response = request(
        "address search",
        "GET",
        URL,
        params={
            "q": query,
            "lang": "en",
            "limit": MAX_RESULTS * 2,  # some are dropped below
            "bbox": f"{WEST},{SOUTH},{EAST},{NORTH}",
        },
    )
    if response.status_code >= 400:
        raise ServiceUnavailable("The address search service rejected the request.")

    by_label: dict[str, Place] = {}
    for feature in response.json()["features"]:
        details = feature["properties"]
        if details.get("countrycode") == "US" and (label := _label(details)):
            lon, lat = feature["geometry"]["coordinates"]
            by_label.setdefault(label, Place(label, lat, lon))

    places = list(by_label.values())[:MAX_RESULTS]
    cache.set(key, places, CACHE_SECONDS)
    return places


def _label(details: dict[str, Any]) -> str:
    street = " ".join(filter(None, (details.get("housenumber"), details.get("street"))))
    parts = (details.get("name"), street, details.get("city"), details.get("state"))
    return ", ".join(dict.fromkeys(filter(None, parts)))
