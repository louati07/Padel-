from typing import Literal

from app.exceptions import ConflictError, NotFoundError
from app.models import PromoCode
from app.repositories.promo_repository import PromoRepository
from app.schemas.promo_code import PromoCodeCreate, PromoCodeRead, PromoCodeUpdate


class PromoService:
    def __init__(self, promos: PromoRepository) -> None:
        self.promos = promos

    def list_all(self, status: Literal["available", "used"] | None = None, search: str | None = None) -> list[PromoCodeRead]:
        is_used = None if status is None else status == "used"
        return [PromoCodeRead.model_validate(promo) for promo in self.promos.find_all(is_used, search)]

    def create(self, data: PromoCodeCreate) -> PromoCodeRead:
        code = data.code.strip().upper()
        if self.promos.get_by_code(code):
            raise ConflictError(f"Le code promo {code} existe déjà.")
        promo = PromoCode(
            code=code,
            discount_percent=data.discount_percent,
            winner_email=data.winner_email.lower(),
            is_used=False,
        )
        return PromoCodeRead.model_validate(self.promos.save(promo))

    def set_used(self, promo_id: int, data: PromoCodeUpdate) -> PromoCodeRead:
        promo = self._get_or_404(promo_id)
        promo.is_used = data.is_used
        return PromoCodeRead.model_validate(self.promos.save(promo))

    def delete(self, promo_id: int) -> None:
        """R13: reservations that used this code keep their price; promo_id becomes NULL."""
        self.promos.delete(self._get_or_404(promo_id))

    def _get_or_404(self, promo_id: int) -> PromoCode:
        promo = self.promos.get(promo_id)
        if promo is None:
            raise NotFoundError(f"Code promo #{promo_id} introuvable.")
        return promo
