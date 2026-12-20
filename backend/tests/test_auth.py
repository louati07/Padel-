"""
Tests de la connexion staff (US-09) : hachage bcrypt, sessions, rôles et routes protégées.
Aucune base de données : les repositories sont des MagicMock.
"""

from datetime import datetime, timedelta
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.dependencies import get_admin_service, get_court_service, get_current_admin
from app.exceptions import BusinessRuleError, UnauthorizedError
from app.main import app
from app.models import Admin, AdminSession
from app.schemas.admin import AdminCreate
from app.security import hash_password, token_fingerprint, verify_password
from app.services.admin_service import AdminService
from app.services.auth_service import AuthService
from tests.factories import CREATED_AT, make_staff

NOW = datetime(2026, 12, 20, 10, 0)
# Mot de passe généré pour les tests uniquement (ce n'est le mot de passe d'aucun vrai compte)
TEST_PASSWORD = "essai-" + "x" * 10


def make_admin(role: str = "Receptionist", is_active: bool = True, admin_id: int = 2) -> Admin:
    return Admin(
        id=admin_id,
        username="accueil.sara",
        password_hash=hash_password(TEST_PASSWORD),
        role=role,
        is_active=is_active,
        created_at=CREATED_AT,
    )


def build_auth_service() -> tuple[AuthService, MagicMock, MagicMock]:
    admins, sessions = MagicMock(), MagicMock()
    return AuthService(admins, sessions, session_hours=8), admins, sessions


@pytest.fixture
def api():
    yield TestClient(app)
    app.dependency_overrides.clear()


# ------------------------------------------------------------------------------
# Mots de passe et jetons
# ------------------------------------------------------------------------------
def test_le_mot_de_passe_est_hache_et_verifiable():
    # Act
    password_hash = hash_password(TEST_PASSWORD)

    # Assert
    assert TEST_PASSWORD not in password_hash
    assert password_hash.startswith("$2b$")  # format bcrypt
    assert verify_password(TEST_PASSWORD, password_hash)
    assert not verify_password("autre-mot-de-passe", password_hash)


def test_un_mot_de_passe_de_plus_de_72_octets_est_refuse_a_la_creation():
    # Act / Assert : 37 « é » = 74 octets en UTF-8
    with pytest.raises(ValidationError, match="72 octets"):
        AdminCreate(username="accueil.sara", password="é" * 37, role="Receptionist")


# ------------------------------------------------------------------------------
# Connexion
# ------------------------------------------------------------------------------
def test_connexion_reussie_enregistre_l_empreinte_du_jeton_et_pas_le_jeton():
    # Arrange
    service, admins, sessions = build_auth_service()
    admins.get_by_username.return_value = make_admin()

    # Act
    result = service.login("accueil.sara", TEST_PASSWORD, now=NOW)

    # Assert
    saved: AdminSession = sessions.save.call_args.args[0]
    assert saved.token_hash == token_fingerprint(result.token)
    assert saved.token_hash != result.token
    assert saved.expires_at == NOW + timedelta(hours=8)
    assert result.admin.role == "Receptionist"


@pytest.mark.parametrize(
    "admin, password",
    [
        (None, TEST_PASSWORD),  # identifiant inconnu
        ("actif", "mauvais-mot-de-passe"),
        ("inactif", TEST_PASSWORD),  # compte désactivé
    ],
)
def test_connexion_refusee_avec_toujours_le_meme_message(admin, password):
    # Arrange
    service, admins, sessions = build_auth_service()
    admins.get_by_username.return_value = None if admin is None else make_admin(is_active=admin == "actif")

    # Act / Assert
    with pytest.raises(UnauthorizedError, match="Identifiant ou mot de passe incorrect"):
        service.login("accueil.sara", password, now=NOW)
    sessions.save.assert_not_called()


def test_jeton_expire_ou_inconnu_renvoie_non_autorise():
    # Arrange : le repository ne trouve aucune session valide
    service, _, sessions = build_auth_service()
    sessions.get_valid.return_value = None

    # Act / Assert
    with pytest.raises(UnauthorizedError):
        service.current_admin("jeton-perime", now=NOW)


# ------------------------------------------------------------------------------
# Premier SuperAdmin (variables d'environnement)
# ------------------------------------------------------------------------------
def test_premier_superadmin_cree_seulement_si_aucun_compte():
    # Arrange
    service, admins, _ = build_auth_service()
    admins.count.return_value = 0

    # Act
    created = service.ensure_first_admin("admin", TEST_PASSWORD)

    # Assert
    saved: Admin = admins.save.call_args.args[0]
    assert created
    assert saved.role == "SuperAdmin"
    assert saved.password_hash != TEST_PASSWORD
    assert verify_password(TEST_PASSWORD, saved.password_hash)


def test_aucun_compte_cree_si_la_table_contient_deja_un_compte():
    # Arrange
    service, admins, _ = build_auth_service()
    admins.count.return_value = 1

    # Act
    created = service.ensure_first_admin("admin", TEST_PASSWORD)

    # Assert
    assert not created
    admins.save.assert_not_called()


# ------------------------------------------------------------------------------
# Gestion des comptes
# ------------------------------------------------------------------------------
def test_un_superadmin_ne_peut_pas_supprimer_son_propre_compte():
    # Arrange
    admins = MagicMock()
    admins.get.return_value = make_admin(role="SuperAdmin", admin_id=1)
    service = AdminService(admins)

    # Act / Assert
    with pytest.raises(BusinessRuleError, match="propre compte"):
        service.delete(1, current=make_staff(admin_id=1))
    admins.delete.assert_not_called()


# ------------------------------------------------------------------------------
# Routes protégées
# ------------------------------------------------------------------------------
def test_route_staff_sans_jeton_renvoie_401(api):
    # Act
    response = api.get("/api/reservations")

    # Assert
    assert response.status_code == 401
    assert response.json() == {"detail": "Connexion requise."}


def test_route_superadmin_avec_un_receptionniste_renvoie_403(api):
    # Arrange
    app.dependency_overrides[get_current_admin] = lambda: make_staff(role="Receptionist")
    app.dependency_overrides[get_admin_service] = lambda: MagicMock()

    # Act
    response = api.get("/api/admins")

    # Assert
    assert response.status_code == 403
    assert response.json() == {"detail": "Action réservée au SuperAdmin."}


def test_le_catalogue_des_terrains_reste_public(api):
    """GET /api/courts sans jeton : 200 (POST /api/bookings et /api/contact-messages
    sont aussi testés sans jeton dans test_api_routes.py et test_contact_messages.py)."""
    # Arrange
    app.dependency_overrides[get_court_service] = lambda: MagicMock(list_all=MagicMock(return_value=[]))

    # Act
    response = api.get("/api/courts")

    # Assert
    assert response.status_code == 200
    assert response.json() == []
