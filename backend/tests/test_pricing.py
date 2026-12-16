"""
Tests des règles pures de prix et de chevauchement (app/services/pricing.py).
Aucune base de données : ce sont de simples fonctions Python.
"""

from datetime import time
from decimal import Decimal
from types import SimpleNamespace

import pytest

from app.exceptions import BusinessRuleError
from app.services.pricing import compute_price, find_conflict, slots_overlap


def test_deux_heures_a_80_coutent_160():
    """Cas nominal : 2 h × 80 TND/h = 160.00 TND, sans remise."""
    # Arrange
    start, end, rate = time(10, 0), time(12, 0), Decimal("80.00")

    # Act
    price = compute_price(start, end, rate)

    # Assert
    assert price.duration_hours == Decimal(2)
    assert price.total_price == Decimal("160.00")
    assert price.discount_amount == Decimal("0.00")


def test_promo_25_pourcent_sur_1h30_a_120():
    """1 h 30 × 120 TND/h = 180 ; remise de 25 % = 45 ; total 135.00 TND."""
    # Arrange
    start, end, rate, discount = time(18, 0), time(19, 30), Decimal("120.00"), Decimal("25")

    # Act
    price = compute_price(start, end, rate, discount)

    # Assert
    assert price.base_price == Decimal("180.00")
    assert price.discount_amount == Decimal("45.00")
    assert price.total_price == Decimal("135.00")


def test_arrondi_1h20_a_90_donne_120():
    """1 h 20 = 1,3333… h ; × 90 = 119,9999… → arrondi ROUND_HALF_UP à 120.00 (Decimal, pas float)."""
    # Arrange
    start, end, rate = time(9, 0), time(10, 20), Decimal("90.00")

    # Act
    price = compute_price(start, end, rate)

    # Assert
    assert price.total_price == Decimal("120.00")
    assert isinstance(price.total_price, Decimal)
    assert price.total_price.as_tuple().exponent == -2  # exactement 2 décimales


@pytest.mark.parametrize(
    ("start", "end"),
    [
        (time(12, 0), time(10, 0)),  # fin avant début
        (time(10, 0), time(10, 0)),  # durée nulle
    ],
)
def test_fin_avant_ou_egale_au_debut_est_refusee(start, end):
    """R1 : l'heure de fin doit être strictement après l'heure de début."""
    # Arrange
    rate = Decimal("80.00")

    # Act / Assert
    with pytest.raises(BusinessRuleError, match="heure de fin"):
        compute_price(start, end, rate)


@pytest.mark.parametrize(
    ("existing", "new", "expected"),
    [
        ((time(10), time(12)), (time(11), time(13)), True),   # chevauchement partiel
        ((time(10), time(12)), (time(9), time(13)), True),    # le nouveau englobe l'existant
        ((time(10), time(12)), (time(10, 30), time(11)), True),  # inclus dans l'existant
        ((time(10), time(12)), (time(12), time(14)), False),  # créneaux qui se touchent
        ((time(10), time(12)), (time(8), time(10)), False),   # se touchent avant
        ((time(10), time(12)), (time(14), time(16)), False),  # aucun lien
    ],
)
def test_predicat_de_chevauchement(existing, new, expected):
    """R2 : autre.début < nouveau.fin ET autre.fin > nouveau.début ; des créneaux qui se touchent sont autorisés."""
    # Arrange
    (existing_start, existing_end), (new_start, new_end) = existing, new

    # Act
    result = slots_overlap(existing_start, existing_end, new_start, new_end)

    # Assert
    assert result is expected


def test_reservation_annulee_ne_bloque_pas_le_creneau():
    """R2 : une réservation « Cancelled » sur le même créneau est ignorée."""
    # Arrange
    cancelled = SimpleNamespace(start_time=time(10), end_time=time(12), status="Cancelled")
    pending = SimpleNamespace(start_time=time(10), end_time=time(12), status="Pending")

    # Act
    conflict_with_cancelled = find_conflict([cancelled], time(10), time(12))
    conflict_with_pending = find_conflict([cancelled, pending], time(10), time(12))

    # Assert
    assert conflict_with_cancelled is None
    assert conflict_with_pending is pending
