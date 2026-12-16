"""
Tests du service réservations avec des repositories simulés (unittest.mock.MagicMock).
Le Mock remplace la base de données : on contrôle ce qu'il renvoie et on vérifie comment
le service l'a appelé (save appelé ou non, avec quel objet…).
"""

from datetime import date, time, timedelta
from decimal import Decimal
from unittest.mock import MagicMock, patch

import httpx
import pytest

from app.exceptions import BusinessRuleError, ConflictError, ScoringUnavailableError
from app.services.client_service import ClientService
from app.services.court_service import CourtService
from app.services.scoring_client import ScoringClient
from app.schemas.client import ClientCreate
from app.schemas.reservation import ReservationUpdate
from tests.factories import (
    TOMORROW,
    booking_body,
    build_reservation_service,
    make_client,
    make_court,
    make_promo,
    make_reservation,
)


# ------------------------------------------------------------------------------
# Réservation publique (create_booking)
# ------------------------------------------------------------------------------
def test_reservation_publique_nominale():
    """Terrain actif, aucun chevauchement : la réservation est enregistrée « Pending » à 160.00 TND."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.clients.get_by_email.return_value = make_client()
    mocks.courts.get.return_value = make_court()

    # Act
    result = service.create_booking(booking_body())

    # Assert
    saved = mocks.reservations.save.call_args.args[0]
    assert saved.total_price == Decimal("160.00")
    assert saved.status == "Pending"
    assert result.total_price == Decimal("160.00")
    assert result.message == "Réservation #14 enregistrée : 2.0 h × 80.00 TND/h = 160.00 TND"


def test_reservation_publique_avec_chevauchement_est_refusee():
    """Un créneau 11:00-13:00 chevauche une réservation 10:00-12:00 : ConflictError, rien n'est enregistré."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.clients.get_by_email.return_value = make_client()
    mocks.courts.get.return_value = make_court()
    mocks.reservations.list_for_court_on_date.return_value = [make_reservation(start=time(10), end=time(12))]

    # Act / Assert
    with pytest.raises(ConflictError, match="Créneau déjà réservé"):
        service.create_booking(booking_body(start_time=time(11), end_time=time(13)))
    mocks.reservations.save.assert_not_called()


def test_code_promo_d_un_autre_email_est_refuse():
    """R5/R11 : le code PADEL25 appartient à Ahmed ; Fatma ne peut pas l'utiliser (400)."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.clients.get_by_email.return_value = make_client(email="fatma.trabelsi@email.com")
    mocks.courts.get.return_value = make_court()
    mocks.promos.get_by_code.return_value = make_promo(winner_email="ahmed.benali@email.com")

    # Act / Assert
    with pytest.raises(BusinessRuleError, match="n'est pas associé"):
        service.create_booking(booking_body(email="fatma.trabelsi@email.com", promo_code="PADEL25"))
    mocks.reservations.save.assert_not_called()


def test_terrain_inactif_ne_peut_pas_etre_reserve():
    """R10 : un terrain désactivé n'est pas réservable."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.clients.get_by_email.return_value = make_client()
    mocks.courts.get.return_value = make_court(is_active=False)

    # Act / Assert
    with pytest.raises(BusinessRuleError, match="pas disponible"):
        service.create_booking(booking_body())
    mocks.reservations.save.assert_not_called()


def test_code_promo_valide_applique_la_remise_et_devient_utilise():
    """R5 + R7 : PADEL25 (25 %) sur 2 h × 80 = 120.00 TND, et le code passe à is_used = True."""
    # Arrange
    service, mocks = build_reservation_service()
    promo = make_promo()
    mocks.clients.get_by_email.return_value = make_client()
    mocks.courts.get.return_value = make_court()
    mocks.promos.get_by_code.return_value = promo

    # Act
    result = service.create_booking(booking_body(promo_code=" padel25 "))

    # Assert
    mocks.promos.get_by_code.assert_called_once_with("PADEL25")  # code nettoyé et mis en majuscules
    assert result.total_price == Decimal("120.00")
    assert result.message.endswith("− 25 % = 120.00 TND")
    assert promo.is_used is True


def test_nouveau_client_est_cree_avec_prenom_et_nom_normalises():
    """R9 : e-mail inconnu → client créé (prénom « Ahmed », nom « BEN ALI », e-mail en minuscules)."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.clients.get_by_email.return_value = None
    mocks.courts.get.return_value = make_court()

    # Act
    service.create_booking(booking_body())

    # Assert
    new_client = mocks.reservations.save.call_args.args[0].client
    assert new_client.first_name == "Ahmed"
    assert new_client.last_name == "BEN ALI"
    assert new_client.email == "ahmed.benali@email.com"


def test_date_passee_est_refusee():
    """R12 : on ne peut pas réserver pour hier."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.clients.get_by_email.return_value = make_client()
    yesterday = date.today() - timedelta(days=1)

    # Act / Assert
    with pytest.raises(BusinessRuleError, match="passé"):
        service.create_booking(booking_body(booking_date=yesterday))


# ------------------------------------------------------------------------------
# Changements de statut (R8)
# ------------------------------------------------------------------------------
def test_annuler_une_reservation_avec_promo_libere_le_code():
    """R8 : annuler une réservation confirmée qui utilisait un code le rend à nouveau disponible."""
    # Arrange
    service, mocks = build_reservation_service()
    promo = make_promo(is_used=True)
    mocks.reservations.get.return_value = make_reservation(status="Confirmed", promo=promo)

    # Act
    result = service.change_status(1, "Cancelled")

    # Assert
    assert result.status == "Cancelled"
    assert promo.is_used is False
    mocks.reservations.save.assert_called_once()


def test_confirmer_une_reservation_annulee_est_interdit():
    """R8 : « Cancelled » est un statut final : confirmer → ConflictError (409)."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.reservations.get.return_value = make_reservation(status="Cancelled")

    # Act / Assert
    with pytest.raises(ConflictError, match="Transition impossible"):
        service.change_status(1, "Confirmed")
    mocks.reservations.save.assert_not_called()


def test_terminer_n_est_possible_que_depuis_confirmee():
    """R8 : une réservation en attente ne peut pas passer directement à « Completed »."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.reservations.get.return_value = make_reservation(status="Pending")

    # Act / Assert
    with pytest.raises(ConflictError):
        service.change_status(1, "Completed")


def test_modification_exclut_la_reservation_elle_meme_du_controle_de_chevauchement():
    """Sur un PUT, la réservation ne doit pas entrer en conflit avec elle-même (exclude_id)."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.reservations.get.return_value = make_reservation(reservation_id=7)
    mocks.courts.get.return_value = make_court()

    data = ReservationUpdate(court_id=1, booking_date=TOMORROW, start_time=time(10), end_time=time(11, 30), status="Pending")

    # Act
    result = service.update(7, data)

    # Assert
    mocks.reservations.list_for_court_on_date.assert_called_once_with(1, TOMORROW, 7)
    assert result.total_price == Decimal("120.00")  # 1 h 30 × 80


# ------------------------------------------------------------------------------
# Score de priorité
# ------------------------------------------------------------------------------
def test_score_indisponible_si_le_service_de_scoring_ne_repond_pas():
    """Si le micro-service de scoring est arrêté, get_score lève ScoringUnavailableError (→ 503)."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.reservations.get.return_value = make_reservation()
    mocks.reservations.count_for_client.return_value = 0
    mocks.scoring.compute_score.side_effect = ScoringUnavailableError("Service de scoring indisponible")

    # Act / Assert
    with pytest.raises(ScoringUnavailableError):
        service.get_score(1)


def test_score_envoie_l_historique_du_client_au_service():
    """Le backend calcule les entrées du score (terminées, annulations, jours, durée) avant l'appel HTTP."""
    # Arrange
    service, mocks = build_reservation_service()
    mocks.reservations.get.return_value = make_reservation(booking_date=TOMORROW, start=time(18), end=time(20))
    mocks.reservations.count_for_client.side_effect = lambda client_id, status: 2 if status == "Completed" else 0
    mocks.scoring.compute_score.return_value = {
        "reservation_id": 1,
        "score_priorite": 80,
        "niveau": "HAUTE",
        "recommandation": "Confirmer immédiatement : client fiable et créneau proche.",
        "details_calcul": {"score_base": 50, "score_brut": 80},
    }

    # Act
    result = service.get_score(1)

    # Assert
    mocks.scoring.compute_score.assert_called_once_with(
        {
            "reservation_id": 1,
            "reservations_terminees": 2,
            "annulations": 0,
            "jours_avant_reservation": 1,
            "duree_heures": 2.0,
        }
    )
    assert result.niveau == "HAUTE"


def test_client_de_scoring_transforme_une_erreur_reseau_en_indisponible():
    """ScoringClient : une erreur de connexion httpx devient ScoringUnavailableError (aucun vrai réseau utilisé)."""
    # Arrange
    scoring = ScoringClient("http://ai-service:8000")
    network_error = httpx.ConnectError("Connection refused")

    # Act / Assert
    with patch("app.services.scoring_client.httpx.post", side_effect=network_error):
        with pytest.raises(ScoringUnavailableError, match="indisponible"):
            scoring.compute_score({"reservation_id": 1})


# ------------------------------------------------------------------------------
# Terrains et clients (R13, R14)
# ------------------------------------------------------------------------------
def test_supprimer_un_terrain_qui_a_des_reservations_est_refuse():
    """R13 : la clé étrangère est RESTRICT ; le service refuse avant d'essayer (409)."""
    # Arrange
    courts = MagicMock()
    courts.get.return_value = make_court()
    courts.has_reservations.return_value = True
    service = CourtService(courts)

    # Act / Assert
    with pytest.raises(ConflictError, match="a des réservations"):
        service.delete(1)
    courts.delete.assert_not_called()


def test_creer_un_client_avec_un_email_existant_est_refuse():
    """R14 : l'e-mail est unique, même avec des majuscules différentes (409)."""
    # Arrange
    clients = MagicMock()
    clients.get_by_email.return_value = make_client(email="fatma.trabelsi@email.com")
    service = ClientService(clients)
    data = ClientCreate(first_name="Fatma", last_name="T", email="FATMA.Trabelsi@email.com", phone="")

    # Act / Assert
    with pytest.raises(ConflictError, match="existe déjà"):
        service.create(data)
    clients.get_by_email.assert_called_once_with("fatma.trabelsi@email.com")
    clients.save.assert_not_called()
