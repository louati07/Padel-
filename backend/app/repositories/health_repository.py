from sqlalchemy import text
from sqlalchemy.orm import Session


class HealthRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def ping(self) -> None:
        """Raises an exception if PostgreSQL does not answer."""
        self.db.execute(text("SELECT 1"))
