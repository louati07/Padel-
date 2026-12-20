"""
Tests des routes HTTP avec le TestClient de FastAPI.

app.dependency_overrides remplace le vrai service par un faux : aucune base de données,
on vérifie seulement la couche HTTP (codes de statut, format JSON, messages d'erreur).
"""

from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_court_service, get_current_admin, get_reservation_service
from app.exceptions import ConflictError, NotFoundError, ScoringUnavailableError
from app.main import app
from app.schemas.court import CourtRead
from tests.factories import TOMORROW, build_reservation_service, make_staff


class FakeCourtService:
    """Faux service : renvoie toujours un terrain, ou lève NotFoundError pour l'id 99."""

    def list_all(self, active=None):
        return [CourtRead(id=1, name="Court Alpha", surface_type="Indoor", hourly_rate=Decimal("80.00"), is_active=True, image_url=None)]

    def get(self, court_id):
        raise NotFoundError(f"Terrain #{court_id} introuvable.")


class FailingReservationService:
    """Faux service dont chaque méthode échoue comme on le décide."""

    def create_booking(self, data):
        raise ConflictError("Créneau déjà réservé : ce terrain est occupé de 10:00 à 12:00 ce jour-là.")

    def get_score(self, reservation_id):
        raise ScoringUnavailableError("Service de scoring indisponible")


@pytest.fixture
def api():
    """TestClient de l'application ; les remplacements sont effacés après chaque test."""
    yield TestClient(app)
    app.dependency_overrides.clear()


def booking_json(**changes) -> dict:
    data = {
        "first_name": "Ahmed",
        "last_name": "Ben Ali",
        "email": "ahmed.benali@email.com",
        "court_id": 1,
        "booking_date": TOMORROW.isoformat(),
        "start_time": "10:00",
        "end_time": "12:00",
    }
    data.update(changes)
    return data


def test_get_courts_renvoie_200_et_une_liste(api):
    """GET /api/courts → 200, liste JSON ; le prix Decimal est sérialisé en nombre."""
    # Arrange
    app.dependency_overrides[get_court_service] = FakeCourtService

    # Act
    response = api.get("/api/courts")

    # Assert
    assert response.status_code == 200
    assert response.json() == [
        {"id": 1, "name": "Court Alpha", "surface_type": "Indoor", "hourly_rate": 80.0, "is_active": True, "image_url": None}
    ]


def test_post_booking_fin_avant_debut_renvoie_400_en_francais(api):
    """POST /api/bookings avec fin < début → 400 et message français (règle R1 du vrai service)."""
    # Arrange
    service, mocks = build_reservation_service()
    app.dependency_overrides[get_reservation_service] = lambda: service

    # Act
    response = api.post("/api/bookings", json=booking_json(start_time="12:00", end_time="10:00"))

    # Assert
    assert response.status_code == 400
    assert response.json() == {"detail": "L'heure de fin doit être après l'heure de début."}
    mocks.reservations.save.assert_not_called()


def test_post_booking_conflit_renvoie_409(api):
    """Quand le service lève ConflictError, la route répond 409 avec le message du service."""
    # Arrange
    app.dependency_overrides[get_reservation_service] = FailingReservationService

    # Act
    response = api.post("/api/bookings", json=booking_json())

    # Assert
    assert response.status_code == 409
    assert response.json()["detail"].startswith("Créneau déjà réservé")


def test_post_booking_email_invalide_renvoie_422(api):
    """La validation Pydantic refuse un e-mail mal formé avant même d'appeler le service (422)."""
    # Arrange
    app.dependency_overrides[get_reservation_service] = FailingReservationService

    # Act
    response = api.post("/api/bookings", json=booking_json(email="pas-un-email"))

    # Assert
    assert response.status_code == 422


def test_terrain_introuvable_renvoie_404(api):
    """NotFoundError → 404 avec {"detail": ...}."""
    # Arrange
    app.dependency_overrides[get_court_service] = FakeCourtService

    # Act
    response = api.get("/api/courts/99")

    # Assert
    assert response.status_code == 404
    assert response.json() == {"detail": "Terrain #99 introuvable."}


def test_score_service_indisponible_renvoie_503(api):
    """Si le service de scoring est arrêté, GET /score répond 503 ; le reste de l'API fonctionne."""
    # Arrange
    app.dependency_overrides[get_reservation_service] = FailingReservationService
    app.dependency_overrides[get_current_admin] = lambda: make_staff()  # route staff : on simule un compte connecté

    # Act
    response = api.get("/api/reservations/1/score")

    # Assert
    assert response.status_code == 503
    assert response.json() == {"detail": "Service de scoring indisponible"}


def test_les_heures_sont_acceptees_avec_ou_sans_secondes(api):
    """Les heures « HH:MM » et « HH:MM:SS » sont acceptées (fin < début → 400 dans les deux formats)."""
    # Arrange
    service, _ = build_reservation_service()
    app.dependency_overrides[get_reservation_service] = lambda: service

    # Act
    short = api.post("/api/bookings", json=booking_json(start_time="12:00", end_time="10:00"))
    with_seconds = api.post("/api/bookings", json=booking_json(start_time="12:00:00", end_time="10:00:00"))

    # Assert
    assert short.status_code == with_seconds.status_code == 400
