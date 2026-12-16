"""
SQLAlchemy setup: engine, session factory and the get_db() FastAPI dependency.

The schema itself lives in database/init.sql: we never call Base.metadata.create_all().
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

# pool_pre_ping checks that a pooled connection is still alive before using it
engine = create_engine(settings.database_url, pool_pre_ping=True)

# expire_on_commit=False: objects keep their values after commit (handy to build responses)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    """Parent class of every ORM model."""


def get_db() -> Iterator[Session]:
    """One database session per HTTP request, always closed at the end."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
