from datetime import datetime
from zoneinfo import ZoneInfo

from tzfpy import get_tz

from trips.domain.geometry import Point


def timezone_at(point: Point) -> ZoneInfo:
    lat, lon = point
    return ZoneInfo(get_tz(lon, lat) or "UTC")


def to_local(moment: datetime, point: Point) -> datetime:
    return moment.astimezone(timezone_at(point))
