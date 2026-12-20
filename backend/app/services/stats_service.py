from datetime import date, timedelta

from app.repositories.client_repository import ClientRepository
from app.repositories.court_repository import CourtRepository
from app.repositories.reservation_repository import ReservationRepository
from app.schemas.stats import DashboardStats, DayCount

# Same rule as the legacy dashboard: only confirmed or completed bookings bring money
REVENUE_STATUSES = ("Confirmed", "Completed")
ALL_STATUSES = ("Pending", "Confirmed", "Cancelled", "Completed")


class StatsService:
    def __init__(
        self, reservations: ReservationRepository, clients: ClientRepository, courts: CourtRepository
    ) -> None:
        self.reservations = reservations
        self.clients = clients
        self.courts = courts

    def dashboard(self, today: date | None = None) -> DashboardStats:
        today = today or date.today()
        first_of_month = today.replace(day=1)
        next_month = (first_of_month + timedelta(days=32)).replace(day=1)
        last_of_month = next_month - timedelta(days=1)
        week_start = today - timedelta(days=6)
        per_day = self.reservations.count_by_day(week_start, today)
        per_status = self.reservations.count_by_status(first_of_month, last_of_month)

        return DashboardStats(
            total_today=self.reservations.count_on_date(today),
            confirmed_today=self.reservations.count_on_date(today, "Confirmed"),
            pending_today=self.reservations.count_on_date(today, "Pending"),
            revenue_today=self.reservations.revenue_between(today, today, REVENUE_STATUSES),
            revenue_month=self.reservations.revenue_between(first_of_month, today, REVENUE_STATUSES),
            total_clients=self.clients.count(),
            active_courts=self.courts.count_active(),
            # 7 entries, oldest first; a day without reservations counts 0
            last_7_days=[
                DayCount(date=week_start + timedelta(days=i), count=per_day.get(week_start + timedelta(days=i), 0))
                for i in range(7)
            ],
            # The 4 statuses are always present (0 if none this month)
            month_by_status={status: per_status.get(status, 0) for status in ALL_STATUSES},
        )
