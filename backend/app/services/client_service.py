from app.exceptions import ConflictError, NotFoundError
from app.models import Client
from app.repositories.client_repository import ClientRepository
from app.schemas.client import ClientCreate, ClientRead, ClientUpdate


class ClientService:
    def __init__(self, clients: ClientRepository) -> None:
        self.clients = clients

    def list_all(self, search: str | None = None) -> list[ClientRead]:
        return [ClientRead.model_validate(client) for client in self.clients.find_all(search)]

    def get(self, client_id: int) -> ClientRead:
        return ClientRead.model_validate(self._get_or_404(client_id))

    def create(self, data: ClientCreate) -> ClientRead:
        email = data.email.lower()  # e-mails are always stored in lower case
        if self.clients.get_by_email(email):  # R14
            raise ConflictError(f"Un client avec l'e-mail {email} existe déjà.")
        client = Client(
            first_name=data.first_name.strip(),
            last_name=data.last_name.strip(),
            email=email,
            phone=data.phone.strip(),
        )
        return ClientRead.model_validate(self.clients.save(client))

    def update(self, client_id: int, data: ClientUpdate) -> ClientRead:
        client = self._get_or_404(client_id)
        email = data.email.lower()
        same_email = self.clients.get_by_email(email)
        if same_email and same_email.id != client_id:  # R14
            raise ConflictError(f"Un client avec l'e-mail {email} existe déjà.")
        client.first_name = data.first_name.strip()
        client.last_name = data.last_name.strip()
        client.email = email
        client.phone = data.phone.strip()
        return ClientRead.model_validate(self.clients.save(client))

    def delete(self, client_id: int) -> None:
        """R13: the client's reservations are deleted too (ON DELETE CASCADE)."""
        self.clients.delete(self._get_or_404(client_id))

    def _get_or_404(self, client_id: int) -> Client:
        client = self.clients.get(client_id)
        if client is None:
            raise NotFoundError(f"Client #{client_id} introuvable.")
        return client
