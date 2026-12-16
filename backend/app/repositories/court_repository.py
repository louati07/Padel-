from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Court, Reservation


class CourtRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self, active: bool | None = None) -> list[Court]:
        query = select(Court).order_by(Court.id)
        if active is not None:
            query = query.where(Court.is_active == active)
        return list(self.db.scalars(query))

    def get(self, court_id: int) -> Court | None:
        return self.db.get(Court, court_id)

    def get_by_name(self, name: str) -> Court | None:
        return self.db.scalars(select(Court).where(Court.name == name)).first()

    def has_reservations(self, court_id: int) -> bool:
        count = self.db.scalar(select(func.count()).select_from(Reservation).where(Reservation.court_id == court_id))
        return bool(count)

    def count_active(self) -> int:
        return self.db.scalar(select(func.count()).select_from(Court).where(Court.is_active.is_(True))) or 0

    def save(self, court: Court) -> Court:
        """INSERT or UPDATE, then COMMIT."""
        self.db.add(court)
        self.db.commit()
        self.db.refresh(court)
        return court

    def delete(self, court: Court) -> None:
        self.db.delete(court)
        self.db.commit()
