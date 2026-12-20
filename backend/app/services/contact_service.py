from app.exceptions import NotFoundError
from app.models import ContactMessage
from app.repositories.contact_message_repository import ContactMessageRepository
from app.schemas.contact_message import ContactMessageCreate, ContactMessageRead


class ContactService:
    def __init__(self, messages: ContactMessageRepository) -> None:
        self.messages = messages

    def send(self, data: ContactMessageCreate) -> ContactMessageRead:
        """Public form: the text fields are stored without the spaces around them."""
        message = ContactMessage(
            name=data.name.strip(),
            email=data.email.lower(),
            subject=data.subject.strip(),
            message=data.message.strip(),
        )
        return ContactMessageRead.model_validate(self.messages.save(message))

    def list_all(self) -> list[ContactMessageRead]:
        return [ContactMessageRead.model_validate(message) for message in self.messages.find_all()]

    def delete(self, message_id: int) -> None:
        message = self.messages.get(message_id)
        if message is None:
            raise NotFoundError(f"Message #{message_id} introuvable.")
        self.messages.delete(message)
