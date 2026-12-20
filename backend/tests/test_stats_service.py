"""
Tests du tableau de bord (StatsService) avec des repositories simulés.
"""

from datetime import date
from decimal import Decimal
from unittest.mock import MagicMock

from app.services.stats_service import StatsService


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
