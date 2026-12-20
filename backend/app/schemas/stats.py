from datetime import date

from pydantic import BaseModel

from app.schemas.common import Money


class DayCount(BaseModel):
    date: date
    count: int


class DashboardStats(BaseModel):
    total_today: int
    confirmed_today: int
    pending_today: int
    revenue_today: Money
    revenue_month: Money
    total_clients: int
    active_courts: int
    last_7_days: list[DayCount]
    # Reservations of the current month per status, e.g. {"Pending": 3, "Confirmed": 5, ...}
    month_by_status: dict[str, int]
