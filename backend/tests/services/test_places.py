import httpx
import pytest
from django.core.cache import cache

from trips.services.places import Place, search_places


@pytest.fixture(autouse=True)
def empty_cache():
    cache.clear()


def feature(lon, lat, **details):
    return {
        "geometry": {"coordinates": [lon, lat]},
        "properties": {"countrycode": "US", **details},
    }


def test_results_are_labelled_deduplicated_and_us_only(provider):
    features = [
        feature(-104.98, 39.74, name="Denver", state="Colorado"),
        feature(-104.99, 39.75, name="Denver", state="Colorado"),
        feature(-79.38, 43.65, name="Toronto", state="Ontario", countrycode="CA"),
        feature(-101.7, 35.19, name="Truck Stop", housenumber="6930", street="East Drive",
                city="Amarillo", state="Texas"),
    ]  # fmt: skip
    provider(lambda request: httpx.Response(200, json={"features": features}))

    assert search_places("den") == [
        Place("Denver, Colorado", 39.74, -104.98),
        Place("Truck Stop, 6930 East Drive, Amarillo, Texas", 35.19, -101.7),
    ]


def test_the_same_search_is_only_sent_once(provider):
    sent = []

    def answer(request):
        sent.append(request.url.params["q"])
        return httpx.Response(200, json={"features": []})

    provider(answer)
    assert search_places("Denver") == search_places("denver") == []
    assert sent == ["Denver"]
