"""
Pure booking rules (no database): duration, price and overlap.
Pure functions are easy to unit-test (tests/test_pricing.py).

Money is ALWAYS computed with Decimal, never float: 0.1 + 0.2 != 0.3 with floats.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import time
from decimal import ROUND_HALF_UP, Decimal
from typing import Protocol

from app.exceptions import BusinessRuleError

CENTS = Decimal("0.01")


@dataclass
class PriceBreakdown:
    duration_hours: Decimal
    base_price: Decimal
    discount_percent: Decimal
    discount_amount: Decimal
    total_price: Decimal


class TimeSlot(Protocol):
    """Anything with start_time, end_time and status (e.g. a Reservation)."""

    start_time: time
    end_time: time
    status: str


def validate_time_range(start: time, end: time) -> None:
    """R1: the end must be strictly after the start."""
    if end <= start:
        raise BusinessRuleError("L'heure de fin doit être après l'heure de début.")


def duration_hours(start: time, end: time) -> Decimal:
    """R3: duration in hours = (end minutes - start minutes) / 60, as a Decimal."""
    start_minutes = start.hour * 60 + start.minute
    end_minutes = end.hour * 60 + end.minute
    return Decimal(end_minutes - start_minutes) / Decimal(60)


def to_cents(amount: Decimal) -> Decimal:
    """Round to 2 decimals, 0.005 -> 0.01 (ROUND_HALF_UP, the rounding taught at school)."""
    return amount.quantize(CENTS, rounding=ROUND_HALF_UP)


def compute_price(
    start: time, end: time, hourly_rate: Decimal, discount_percent: Decimal = Decimal("0")
) -> PriceBreakdown:
    """R1 + R3 + R4 + R6: duration x hourly rate, minus the promo discount, rounded to cents."""
    validate_time_range(start, end)
    duration = duration_hours(start, end)
    base = duration * hourly_rate                      # R4
    discount = base * discount_percent / Decimal(100)  # R5
    total = to_cents(base - discount)                  # R6
    return PriceBreakdown(
        duration_hours=duration,
        base_price=to_cents(base),
        discount_percent=discount_percent,
        discount_amount=to_cents(discount),
        total_price=total,
    )


def slots_overlap(start_a: time, end_a: time, start_b: time, end_b: time) -> bool:
    """R2: two slots overlap if A starts before B ends AND A ends after B starts.
    Touching slots (10-12 then 12-14) do NOT overlap."""
    return start_a < end_b and end_a > start_b


def find_conflict(existing: Iterable[TimeSlot], start: time, end: time) -> TimeSlot | None:
    """R2: first non-cancelled reservation that overlaps [start, end), or None."""
    for other in existing:
        if other.status != "Cancelled" and slots_overlap(other.start_time, other.end_time, start, end):
            return other
    return None
