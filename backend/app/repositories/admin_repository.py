from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, joinedload

from app.models import Admin, AdminSession


class AdminRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self) -> list[Admin]:
        return list(self.db.scalars(select(Admin).order_by(Admin.id)))

    def get(self, admin_id: int) -> Admin | None:
        return self.db.get(Admin, admin_id)

    def get_by_username(self, username: str) -> Admin | None:
        return self.db.scalars(select(Admin).where(Admin.username == username)).first()

    def count(self) -> int:
        return self.db.scalar(select(func.count()).select_from(Admin)) or 0

    def save(self, admin: Admin) -> Admin:
        self.db.add(admin)
        self.db.commit()
        self.db.refresh(admin)
        return admin

    def delete(self, admin: Admin) -> None:
        """PostgreSQL also deletes the account's sessions (ON DELETE CASCADE)."""
        self.db.delete(admin)
        self.db.commit()


class SessionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def save(self, session: AdminSession) -> AdminSession:
        self.db.add(session)
        self.db.commit()
        return session

    def get_valid(self, token_hash: str, now: datetime) -> AdminSession | None:
        """The session with this fingerprint, if it has not expired (with its admin, in one JOIN)."""
        query = (
            select(AdminSession)
            .options(joinedload(AdminSession.admin))
            .where(AdminSession.token_hash == token_hash, AdminSession.expires_at > now)
        )
        return self.db.scalars(query).first()

    def delete_by_hash(self, token_hash: str) -> None:
        self.db.execute(delete(AdminSession).where(AdminSession.token_hash == token_hash))
        self.db.commit()

    def delete_expired(self, now: datetime) -> None:
        self.db.execute(delete(AdminSession).where(AdminSession.expires_at <= now))
        self.db.commit()
