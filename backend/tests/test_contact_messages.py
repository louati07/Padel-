"""
Tests des messages de contact : le service (repository simulé) et la route HTTP publique.
"""

from datetime import datetime
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_contact_service
from app.exceptions import NotFoundError
from app.main import app
from app.models import ContactMessage
from app.schemas.contact_message import ContactMessageCreate
from app.services.contact_service import ContactService


def fake_save(message: ContactMessage) -> ContactMessage:
    """Imite PostgreSQL : donne un id et une date de création à l'objet enregistré."""
    message.id = 3
    message.created_at = datetime(2026, 12, 20, 10, 30)
    return message


def build_service() -> tuple[ContactService, MagicMock]:
    repository = MagicMock()
    repository.save.side_effect = fake_save
    return ContactService(repository), repository


def message_json(**changes) -> dict:
    data = {
        "name": "Salma Kefi",
        "email": "salma.kefi@email.com",
        "subject": "Cours pour débutants",
        "message": "Proposez-vous des cours le samedi ?",
    }
    data.update(changes)
    return data


@pytest.fixture
def api():
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_envoyer_un_message_nettoie_les_champs_et_enregistre():
    # Arrange
    service, repository = build_service()
    data = ContactMessageCreate(**message_json(name="  Salma Kefi ", email="Salma.Kefi@Email.com", subject=" Cours "))

    # Act
    result = service.send(data)

    # Assert
    repository.save.assert_called_once()
    assert result.id == 3
    assert result.name == "Salma Kefi"
    assert result.email == "salma.kefi@email.com"
    assert result.subject == "Cours"


def test_supprimer_un_message_inexistant_renvoie_introuvable():
    # Arrange
    service, repository = build_service()
    repository.get.return_value = None

    # Act / Assert
    with pytest.raises(NotFoundError, match="Message #42 introuvable"):
        service.delete(42)
    repository.delete.assert_not_called()


def test_post_contact_message_renvoie_201(api):
    # Arrange
    service, _ = build_service()
    app.dependency_overrides[get_contact_service] = lambda: service

    # Act
    response = api.post("/api/contact-messages", json=message_json())

    # Assert
    assert response.status_code == 201
    assert response.json()["id"] == 3
    assert response.json()["subject"] == "Cours pour débutants"


def test_post_contact_message_vide_renvoie_422(api):
    """Un message vide est refusé par Pydantic avant d'arriver au service."""
    # Arrange
    service, repository = build_service()
    app.dependency_overrides[get_contact_service] = lambda: service

    # Act
    response = api.post("/api/contact-messages", json=message_json(message=""))

    # Assert
    assert response.status_code == 422
    repository.save.assert_not_called()
