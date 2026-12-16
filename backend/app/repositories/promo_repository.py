from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import PromoCode


class PromoRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self, is_used: bool | None = None, search: str | None = None) -> list[PromoCode]:
        query = select(PromoCode).order_by(PromoCode.id.desc())
        if is_used is not None:
            query = query.where(PromoCode.is_used == is_used)
        if search:
            pattern = f"%{search.strip()}%"
            query = query.where(or_(PromoCode.code.ilike(pattern), PromoCode.winner_email.ilike(pattern)))
        return list(self.db.scalars(query))

    def get(self, promo_id: int) -> PromoCode | None:
        return self.db.get(PromoCode, promo_id)

    def get_by_code(self, code: str) -> PromoCode | None:
        return self.db.scalars(select(PromoCode).where(PromoCode.code == code)).first()

    def save(self, promo: PromoCode) -> PromoCode:
        self.db.add(promo)
        self.db.commit()
        self.db.refresh(promo)
        return promo

    def delete(self, promo: PromoCode) -> None:
        """PostgreSQL sets promo_id to NULL in the reservations (ON DELETE SET NULL)."""
        self.db.delete(promo)
        self.db.commit()
