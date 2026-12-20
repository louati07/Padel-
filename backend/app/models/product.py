from decimal import Decimal

from sqlalchemy import Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Product(Base):
    """Table products: an item of the club shop (racket, balls, grip, bag, accessory)."""

    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    category: Mapped[str] = mapped_column(String(20))  # Racket | Balls | Grip | Bag | Accessory
    description: Mapped[str] = mapped_column(String(500), default="")
    price: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    stock: Mapped[int] = mapped_column(default=0)  # CHECK (stock >= 0) in init.sql
    is_active: Mapped[bool] = mapped_column(default=True)  # False = hidden from the public shop
    image_url: Mapped[str | None] = mapped_column(String(255))
