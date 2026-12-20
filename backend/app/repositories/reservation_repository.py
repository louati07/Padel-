from collections.abc import Sequence
from datetime import date
from decimal import Decimal

from sqlalchemy import extract, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models import Client, Reservation


class ReservationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _with_relations(self):
        """SELECT reservation + client + court + promo in ONE query (JOIN), to avoid N+1 queries."""
        return select(Reservation).options(
            joinedload(Reservation.client),
            joinedload(Reservation.court),
            joinedload(Reservation.promo),
        )

    def find_all(
        self,
        status: str | None = None,
        court_id: int | None = None,
        booking_date: date | None = None,
        search: str | None = None,
    ) -> list[Reservation]:
        query = self._with_relations().order_by(Reservation.booking_date.desc(), Reservation.start_time)
        if status:
            query = query.where(Reservation.status == status)
        if court_id:
            query = query.where(Reservation.court_id == court_id)
        if booking_date:
            query = query.where(Reservation.booking_date == booking_date)
        if search:
            pattern = f"%{search.strip()}%"
            query = query.join(Reservation.client).where(
                or_(
                    Client.first_name.ilike(pattern),
                    Client.last_name.ilike(pattern),
                    (Client.first_name + " " + Client.last_name).ilike(pattern),
                    Client.email.ilike(pattern),
                )
            )
        return list(self.db.scalars(query).unique())

    def get(self, reservation_id: int) -> Reservation | None:
        query = self._with_relations().where(Reservation.id == reservation_id)
        return self.db.scalars(query).unique().first()

    def list_for_court_on_date(
        self, court_id: int, booking_date: date, exclude_id: int | None = None
    ) -> list[Reservation]:
        """Reservations of one court on one day (uses the index idx_reservations_court_date).
        The overlap itself is decided by services.pricing.find_conflict()."""
        query = select(Reservation).where(
            Reservation.court_id == court_id,
            Reservation.booking_date == booking_date,
        )
        if exclude_id is not None:
            query = query.where(Reservation.id != exclude_id)  # on update, ignore the reservation itself
        return list(self.db.scalars(query))

    def count_for_client(self, client_id: int, status: str) -> int:
        query = select(func.count()).select_from(Reservation).where(
            Reservation.client_id == client_id, Reservation.status == status
        )
        return self.db.scalar(query) or 0

    # ---- Dashboard queries ----------------------------------------------------
    def count_on_date(self, day: date, status: str | None = None) -> int:
        query = select(func.count()).select_from(Reservation).where(Reservation.booking_date == day)
        if status:
            query = query.where(Reservation.status == status)
        return self.db.scalar(query) or 0

    def revenue_between(self, start: date, end: date, statuses: Sequence[str]) -> Decimal:
        """SUM(total_price) for the given statuses, booking_date between start and end (inclusive)."""
        query = select(func.coalesce(func.sum(Reservation.total_price), 0)).where(
            Reservation.booking_date.between(start, end),
            Reservation.status.in_(statuses),
        )
        return Decimal(self.db.scalar(query) or 0)

    def count_by_day(self, start: date, end: date) -> dict[date, int]:
        """{day: number of reservations} with GROUP BY booking_date."""
        query = (
            select(Reservation.booking_date, func.count())
            .where(Reservation.booking_date.between(start, end))
            .group_by(Reservation.booking_date)
        )
        return {day: count for day, count in self.db.execute(query)}

    def count_by_status(self, start: date, end: date) -> dict[str, int]:
        """{status: number of reservations} with GROUP BY status, booking_date between start and end."""
        query = (
            select(Reservation.status, func.count())
            .where(Reservation.booking_date.between(start, end))
            .group_by(Reservation.status)
        )
        return {status: count for status, count in self.db.execute(query)}

    def top_clients(self, limit: int, statuses: Sequence[str]) -> list[tuple[Client, int, Decimal, Decimal, date]]:
        """Clients with the most reservations in the given statuses (GROUP BY client).
        One row per client: (client, visits, seconds played, money spent, last booking date).
        Ties: the client who spent the most comes first."""
        visits = func.count(Reservation.id)
        spent = func.sum(Reservation.total_price)
        query = (
            select(
                Client,
                visits,
                # end_time - start_time is an INTERVAL; EXTRACT(EPOCH ...) gives its length in seconds
                func.sum(extract("epoch", Reservation.end_time - Reservation.start_time)),
                spent,
                func.max(Reservation.booking_date),
            )
            .join(Reservation, Reservation.client_id == Client.id)
            .where(Reservation.status.in_(statuses))
            .group_by(Client.id)
            .order_by(visits.desc(), spent.desc(), Client.last_name)
            .limit(limit)
        )
        return [tuple(row) for row in self.db.execute(query)]

    # ---- Writes ---------------------------------------------------------------
    def save(self, reservation: Reservation) -> Reservation:
        """INSERT/UPDATE then COMMIT. Changes made to the linked promo or client objects
        (e.g. promo.is_used = True) are saved in the SAME transaction."""
        self.db.add(reservation)
        self.db.commit()
        self.db.refresh(reservation)
        return reservation

    def delete(self, reservation: Reservation) -> None:
        self.db.delete(reservation)
        self.db.commit()
