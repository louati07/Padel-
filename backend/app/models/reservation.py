from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.client import Client
from app.models.court import Court
from app.models.promo_code import PromoCode


class Reservation(Base):
    """Table reservations: one client books one court for one time slot."""

    __tablename__ = "reservations"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id", ondelete="CASCADE"))
    court_id: Mapped[int] = mapped_column(ForeignKey("courts.id", ondelete="RESTRICT"))
    promo_id: Mapped[int | None] = mapped_column(ForeignKey("promo_codes.id", ondelete="SET NULL"))
    booking_date: Mapped[date]
    start_time: Mapped[time]
    end_time: Mapped[time]
    total_price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    status: Mapped[str] = mapped_column(String(20), default="Pending")  # Pending | Confirmed | Cancelled | Completed
    created_at: Mapped[datetime] = mapped_column(server_default=func.current_timestamp())

    # Many-to-one links, used to build the response (client name, court name, promo code)
    client: Mapped[Client] = relationship()
    court: Mapped[Court] = relationship()
    promo: Mapped[PromoCode | None] = relationship()
