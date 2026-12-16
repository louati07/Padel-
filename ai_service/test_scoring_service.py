"""
Tests du micro-service de scoring.

Lancement : cd ai_service && python -m pytest -v
Chaque test suit le schéma AAA (Arrange / Act / Assert).
La fonction pure calculer() est testée directement ; les routes HTTP sont testées avec le
TestClient de FastAPI (aucun serveur à lancer, aucun réseau).
"""

import pytest
from fastapi.testclient import TestClient

from scoring_service import ScoringRequest, ScoringResponse, app, calculer

client = TestClient(app)


def make_request(terminees: int, annulations: int, jours: int, duree: float) -> ScoringRequest:
    """Construit une requête de scoring (petit utilitaire pour alléger les tests)."""
    return ScoringRequest(
        reservation_id=1,
        reservations_terminees=terminees,
        annulations=annulations,
        jours_avant_reservation=jours,
        duree_heures=duree,
    )


# ------------------------------------------------------------------------------
# Fonction pure calculer()
# ------------------------------------------------------------------------------
def test_cas_nominal_score_65_moyenne():
    """Cas nominal : 3 réservations terminées, 1 annulation, J+2, 1 h 30 → 65 / MOYENNE."""
    # Arrange
    request = make_request(terminees=3, annulations=1, jours=2, duree=1.5)

    # Act
    result = calculer(request)

    # Assert
    assert result.score_priorite == 65
    assert result.niveau == "MOYENNE"
    assert result.recommandation == "Confirmer après un appel ou un SMS de rappel au client."


def test_client_fidele_et_creneau_urgent_score_95_haute():
    """Client très fidèle, aucune annulation, créneau aujourd'hui de 2 h → 95 / HAUTE."""
    # Arrange
    request = make_request(terminees=10, annulations=0, jours=0, duree=2)

    # Act
    result = calculer(request)

    # Assert
    assert result.score_priorite == 95
    assert result.niveau == "HAUTE"


def test_client_risque_et_creneau_lointain_score_20_basse():
    """Cas limite : 5 annulations, créneau dans 30 jours → 20 / BASSE (minimum théorique)."""
    # Arrange
    request = make_request(terminees=0, annulations=5, jours=30, duree=1)

    # Act
    result = calculer(request)

    # Assert
    assert result.score_priorite == 20
    assert result.niveau == "BASSE"
    assert result.recommandation.startswith("Appeler le client")


@pytest.mark.parametrize(
    ("jours", "bonus_attendu", "score_attendu"),
    [
        (7, 5, 55),  # dernier jour qui donne encore +5
        (8, 0, 50),  # au-delà de 7 jours : plus de bonus
    ],
)
def test_frontiere_7_et_8_jours(jours, bonus_attendu, score_attendu):
    """Frontière du bonus d'urgence : 7 jours → +5, 8 jours → 0."""
    # Arrange
    request = make_request(terminees=0, annulations=0, jours=jours, duree=1)

    # Act
    result = calculer(request)

    # Assert
    assert result.details_calcul["bonus_urgence"] == bonus_attendu
    assert result.score_priorite == score_attendu
    assert result.niveau == "MOYENNE"


def test_plafonds_fidelite_et_annulations():
    """Les plafonds s'appliquent : fidélité au plus +25, annulations au plus −30."""
    # Arrange
    tres_fidele = make_request(terminees=100, annulations=0, jours=30, duree=1)
    tres_annuleur = make_request(terminees=0, annulations=100, jours=30, duree=1)

    # Act
    result_fidele = calculer(tres_fidele)
    result_annuleur = calculer(tres_annuleur)

    # Assert
    assert result_fidele.details_calcul["bonus_fidelite"] == 25
    assert result_annuleur.details_calcul["penalite_annulations"] == 30


@pytest.mark.parametrize(
    ("terminees", "annulations", "jours", "duree"),
    [
        (0, 0, 0, 0.5),
        (1000, 0, 0, 12),
        (0, 1000, 365, 0.25),
        (1000, 1000, 0, 2),
        (0, 1000, 365, 12),
    ],
)
def test_score_toujours_entre_0_et_100(terminees, annulations, jours, duree):
    """Quelles que soient les entrées extrêmes, le score reste borné entre 0 et 100."""
    # Arrange
    request = make_request(terminees, annulations, jours, duree)

    # Act
    result = calculer(request)

    # Assert
    assert 0 <= result.score_priorite <= 100


def test_details_calcul_somme_egale_score_brut():
    """Transparence : les termes de details_calcul additionnés redonnent score_brut."""
    # Arrange
    request = make_request(terminees=2, annulations=1, jours=3, duree=2)

    # Act
    details = calculer(request).details_calcul

    # Assert
    somme = (
        details["score_base"]
        + details["bonus_fidelite"]
        - details["penalite_annulations"]
        + details["bonus_urgence"]
        + details["bonus_duree"]
    )
    assert somme == details["score_brut"]


@pytest.mark.parametrize(
    ("terminees", "annulations", "jours", "duree", "score", "niveau"),
    [
        (2, 0, 1, 2, 80, "HAUTE"),    # réservation #13 du seed (Ahmed)
        (0, 0, 0, 2, 70, "MOYENNE"),  # réservation #2 du seed (Fatma)
        (0, 2, 3, 2, 45, "BASSE"),    # réservation #12 du seed (Karim)
    ],
)
def test_reservations_de_demo_du_seed(terminees, annulations, jours, duree, score, niveau):
    """Les trois réservations en attente du seed donnent bien HAUTE, MOYENNE et BASSE."""
    # Arrange
    request = make_request(terminees, annulations, jours, duree)

    # Act
    result = calculer(request)

    # Assert
    assert result.score_priorite == score
    assert result.niveau == niveau


# ------------------------------------------------------------------------------
# Routes HTTP (TestClient)
# ------------------------------------------------------------------------------
def test_api_annulations_negatives_renvoie_422():
    """Un nombre d'annulations négatif est refusé par la validation Pydantic (422)."""
    # Arrange
    body = {
        "reservation_id": 1,
        "reservations_terminees": 3,
        "annulations": -1,
        "jours_avant_reservation": 2,
        "duree_heures": 1.5,
    }

    # Act
    response = client.post("/calculer-score", json=body)

    # Assert
    assert response.status_code == 422


def test_api_corps_valide_renvoie_200_et_respecte_le_schema():
    """Un corps valide renvoie 200 et une réponse conforme au schéma ScoringResponse."""
    # Arrange
    body = {
        "reservation_id": 7,
        "reservations_terminees": 3,
        "annulations": 1,
        "jours_avant_reservation": 2,
        "duree_heures": 1.5,
    }

    # Act
    response = client.post("/calculer-score", json=body)

    # Assert
    assert response.status_code == 200
    data = ScoringResponse.model_validate(response.json())
    assert data.reservation_id == 7
    assert data.score_priorite == 65
    assert set(data.details_calcul) == {
        "score_base",
        "bonus_fidelite",
        "penalite_annulations",
        "bonus_urgence",
        "bonus_duree",
        "score_brut",
    }


def test_api_route_de_sante():
    """La route GET / indique que le service est en ligne."""
    # Arrange
    expected = {"status": "ok", "service": "PadelPro scoring", "version": "1.0.0"}

    # Act
    response = client.get("/")

    # Assert
    assert response.status_code == 200
    assert response.json() == expected
