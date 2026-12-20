from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ContactMessage


class ContactMessageRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self) -> list[ContactMessage]:
        """Newest messages first."""
        query = select(ContactMessage).order_by(ContactMessage.created_at.desc(), ContactMessage.id.desc())
        return list(self.db.scalars(query))

    def get(self, message_id: int) -> ContactMessage | None:
        return self.db.get(ContactMessage, message_id)

    def save(self, message: ContactMessage) -> ContactMessage:
        self.db.add(message)
        self.db.commit()
        self.db.refresh(message)
        return message

    def delete(self, message: ContactMessage) -> None:
        self.db.delete(message)
        self.db.commit()
