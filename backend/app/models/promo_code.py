from decimal import Decimal

from sqlalchemy import Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class PromoCode(Base):
    """Table promo_codes: a one-time discount reserved to the winner's e-mail."""

    __tablename__ = "promo_codes"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(50), unique=True)
    discount_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    winner_email: Mapped[str] = mapped_column(String(150))
    is_used: Mapped[bool] = mapped_column(default=False)
