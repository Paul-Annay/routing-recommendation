"""The truck we assume, shared by both routing providers."""

EMPTY_TRUCK_LB = 35_000
MAX_GROSS_LB = 80_000
MAX_SPEED_KMH = 105  # 65 mph


def gross_weight_lb(load_lb: int) -> int:
    """Truck plus load, held to the US legal limit. The heaviest loads need a lighter truck."""
    return min(EMPTY_TRUCK_LB + load_lb, MAX_GROSS_LB)
