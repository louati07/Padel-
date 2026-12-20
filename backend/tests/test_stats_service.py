"""
Tests du tableau de bord et du classement des meilleurs clients (StatsService, repositories simulés).
"""

from datetime import date
from decimal import Decimal
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.dependencies import get_current_admin, get_stats_service
from app.main import app
from app.services.stats_service import StatsService
from tests.factories import make_client, make_staff


def build_stats_service() -> tuple[StatsService, MagicMock]:
    reservations = MagicMock()
    reservations.count_on_date.return_value = 0
    reservations.revenue_between.return_value = Decimal("0")
    reservations.count_by_day.return_value = {}
    reservations.count_by_status.return_value = {}
    clients = MagicMock()
    clients.count.return_value = 0
    courts = MagicMock()
    courts.count_active.return_value = 7
    return StatsService(reservations, clients, courts), reservations


def test_repartition_du_mois_contient_toujours_les_4_statuts():
    # Arrange
    service, reservations = build_stats_service()
    reservations.count_by_status.return_value = {"Pending": 3, "Confirmed": 5}

    # Act
    stats = service.dashboard(today=date(2026, 12, 20))

    # Assert
    assert stats.month_by_status == {"Pending": 3, "Confirmed": 5, "Cancelled": 0, "Completed": 0}


def test_repartition_du_mois_couvre_tout_le_mois_meme_en_fevrier():
    # Arrange
    service, reservations = build_stats_service()

    # Act
    service.dashboard(today=date(2028, 2, 10))  # 2028 est bissextile

    # Assert
    reservations.count_by_status.assert_called_once_with(date(2028, 2, 1), date(2028, 2, 29))


def test_les_7_derniers_jours_comptent_0_les_jours_sans_reservation():
    # Arrange
    service, reservations = build_stats_service()
    reservations.count_by_day.return_value = {date(2026, 12, 20): 4}

    # Act
    stats = service.dashboard(today=date(2026, 12, 20))

    # Assert
    assert [day.count for day in stats.last_7_days] == [0, 0, 0, 0, 0, 0, 4]
    assert stats.last_7_days[0].date == date(2026, 12, 14)


def test_meilleurs_clients_convertit_les_secondes_en_heures_et_garde_l_ordre():
    # Arrange
    service, reservations = build_stats_service()
    ahmed = make_client(1, "ahmed.benali@email.com")
    salma = make_client(8, "salma.khelifi@email.com")
    reservations.top_clients.return_value = [
        (ahmed, 3, Decimal("19800"), Decimal("400.00"), date(2026, 12, 20)),  # 5 h 30
        (salma, 1, Decimal("7200"), Decimal("180.00"), date(2026, 12, 21)),  # 2 h
    ]

    # Act
    ranking = service.top_clients(limit=5)

    # Assert
    reservations.top_clients.assert_called_once_with(5, ("Confirmed", "Completed"))
    assert [row.client_id for row in ranking] == [1, 8]
    assert ranking[0].visits == 3
    assert ranking[0].hours_played == 5.5
    assert ranking[0].total_spent == Decimal("400.00")
    assert ranking[1].email == "salma.khelifi@email.com"


def test_meilleurs_clients_vide_sans_reservation_confirmee():
    # Arrange
    service, reservations = build_stats_service()
    reservations.top_clients.return_value = []

    # Act / Assert
    assert service.top_clients() == []


def test_route_meilleurs_clients_reservee_au_staff_et_limite_a_20():
    # Arrange
    api = TestClient(app)
    service, reservations = build_stats_service()
    reservations.top_clients.return_value = []

    try:
        # Act
        anonymous = api.get("/api/stats/top-clients")
        app.dependency_overrides[get_current_admin] = lambda: make_staff(role="Receptionist")
        app.dependency_overrides[get_stats_service] = lambda: service
        too_many = api.get("/api/stats/top-clients?limit=50")
        ok = api.get("/api/stats/top-clients?limit=3")
    finally:
        app.dependency_overrides.clear()

    # Assert
    assert anonymous.status_code == 401
    assert too_many.status_code == 422
    assert ok.status_code == 200
    reservations.top_clients.assert_called_once_with(3, ("Confirmed", "Completed"))
