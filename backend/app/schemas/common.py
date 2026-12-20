"""Small reusable types for the JSON format of the API."""

from datetime import time
from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated, Literal

from pydantic import PlainSerializer


def _money_to_json(value: Decimal) -> float:
    """Decimal('120.5') -> 120.5 ; computations stay in Decimal, only the JSON output is a number."""
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


# Money: Decimal in Python, JSON number with 2 decimals in the response
Money = Annotated[Decimal, PlainSerializer(_money_to_json, return_type=float, when_used="json")]

# Time: accepts "HH:MM" or "HH:MM:SS" as input, always returns "HH:MM"
HourMinute = Annotated[time, PlainSerializer(lambda t: t.strftime("%H:%M"), return_type=str, when_used="json")]

SurfaceType = Literal["Indoor", "Outdoor", "Panoramic"]
ReservationStatus = Literal["Pending", "Confirmed", "Cancelled", "Completed"]
ProductCategory = Literal["Racket", "Balls", "Grip", "Bag", "Accessory"]
