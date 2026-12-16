"""Problems the driver can be told about. Each becomes one clear message and an HTTP status."""


class TripError(Exception):
    status = 500
    code = "error"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class NoRouteFound(TripError):
    status = 422
    code = "no_route"


class TooManyCheckpoints(TripError):
    status = 422
    code = "too_many_checkpoints"


class ServiceUnavailable(TripError):
    """A provider failed, timed out or sent something we can't use."""

    status = 502
    code = "service_unavailable"


class ServiceBusy(ServiceUnavailable):
    status = 503
    code = "service_busy"
