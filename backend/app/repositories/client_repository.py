from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Client


class ClientRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self, search: str | None = None) -> list[Client]:
        """Newest first; optional search on name, e-mail or phone (ILIKE = case-insensitive LIKE)."""
        query = select(Client).order_by(Client.created_at.desc(), Client.id.desc())
        if search:
            pattern = f"%{search.strip()}%"  # bound parameter: no SQL injection possible
            query = query.where(
                or_(
                    Client.first_name.ilike(pattern),
                    Client.last_name.ilike(pattern),
                    Client.email.ilike(pattern),
                    Client.phone.ilike(pattern),
                )
            )
        return list(self.db.scalars(query))

    def get(self, client_id: int) -> Client | None:
        return self.db.get(Client, client_id)

    def get_by_email(self, email: str) -> Client | None:
        return self.db.scalars(select(Client).where(Client.email == email.lower())).first()

    def count(self) -> int:
        return self.db.scalar(select(func.count()).select_from(Client)) or 0

    def save(self, client: Client) -> Client:
        self.db.add(client)
        self.db.commit()
        self.db.refresh(client)
        return client

    def delete(self, client: Client) -> None:
        """PostgreSQL deletes the client's reservations too (ON DELETE CASCADE)."""
        self.db.delete(client)
        self.db.commit()
