from django.urls import path

from trips.views import PlaceSearchView, TripPlanView

urlpatterns = [
    path("api/places", PlaceSearchView.as_view(), name="places"),
    path("api/trip-plan", TripPlanView.as_view(), name="trip-plan"),
]
