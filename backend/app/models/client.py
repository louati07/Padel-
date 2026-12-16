from datetime import datetime

from sqlalchemy import String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Client(Base):
    """Table clients: a player. The e-mail (lower-case) identifies the client."""

    __tablename__ = "clients"

    id: Mapped[int] = mapped_column(primary_key=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(150), unique=True)
    phone: Mapped[str] = mapped_column(String(30), default="")
    # Filled by PostgreSQL (DEFAULT CURRENT_TIMESTAMP)
    created_at: Mapped[datetime] = mapped_column(server_default=func.current_timestamp())
