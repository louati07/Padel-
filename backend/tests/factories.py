"""
Petits constructeurs d'objets de test (Arrange) : des objets ORM en mémoire, sans base de données.
"""

from datetime import date, datetime, time, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.models import Client, Court, PromoCode, Reservation
from app.schemas.admin import AdminRead
from app.schemas.booking import BookingCreate
from app.services.reservation_service import ReservationService

TOMORROW = date.today() + timedelta(days=1)
CREATED_AT = datetime(2026, 1, 1, 9, 0)


def make_staff(role: str = "SuperAdmin", admin_id: int = 1) -> AdminRead:
    """A logged-in staff account, used to replace get_current_admin in the route tests."""
    return AdminRead(id=admin_id, username="test.staff", role=role, is_active=True, created_at=CREATED_AT)


def make_court(court_id: int = 1, name: str = "Court Alpha", hourly_rate: str = "80.00", is_active: bool = True) -> Court:
    return Court(id=court_id, name=name, surface_type="Indoor", hourly_rate=Decimal(hourly_rate), is_active=is_active, image_url=None)


def make_client(client_id: int = 1, email: str = "ahmed.benali@email.com") -> Client:
    return Client(id=client_id, first_name="Ahmed", last_name="BEN ALI", email=email, phone="", created_at=CREATED_AT)


def make_promo(code: str = "PADEL25", percent: str = "25.00", winner_email: str = "ahmed.benali@email.com", is_used: bool = False) -> PromoCode:
    return PromoCode(id=1, code=code, discount_percent=Decimal(percent), winner_email=winner_email, is_used=is_used)


def make_reservation(
    reservation_id: int = 1,
    status: str = "Pending",
    start: time = time(10, 0),
    end: time = time(12, 0),
    booking_date: date = TOMORROW,
    promo: PromoCode | None = None,
) -> Reservation:
    court = make_court()
    client = make_client()
    return Reservation(
        id=reservation_id,
        client=client,
        client_id=client.id,
        court=court,
        court_id=court.id,
        promo=promo,
        booking_date=booking_date,
        start_time=start,
        end_time=end,
        total_price=Decimal("160.00"),
        status=status,
        created_at=CREATED_AT,
    )


def fake_save(reservation: Reservation) -> Reservation:
    """Imite ReservationRepository.save : PostgreSQL donnerait un id et une date de création."""
    if reservation.id is None:
        reservation.id = 14
    if reservation.created_at is None:
        reservation.created_at = CREATED_AT
    if reservation.client.id is None:  # client créé par la réservation publique
        reservation.client.id = 9
    return reservation


def build_reservation_service() -> tuple[ReservationService, SimpleNamespace]:
    """Le service réel, avec des MagicMock à la place des repositories et du client de scoring."""
    mocks = SimpleNamespace(
        reservations=MagicMock(),
        courts=MagicMock(),
        clients=MagicMock(),
        promos=MagicMock(),
        scoring=MagicMock(),
    )
    mocks.reservations.list_for_court_on_date.return_value = []  # aucun chevauchement par défaut
    mocks.reservations.save.side_effect = fake_save
    service = ReservationService(mocks.reservations, mocks.courts, mocks.clients, mocks.promos, mocks.scoring)
    return service, mocks


def booking_body(**changes) -> BookingCreate:
    """Formulaire public valide : Ahmed, Court Alpha, demain 10:00-12:00 (2 h)."""
    data = {
        "first_name": "ahmed",
        "last_name": "ben ali",
        "email": "Ahmed.BenAli@email.com",
        "phone": "",
        "court_id": 1,
        "booking_date": TOMORROW,
        "start_time": time(10, 0),
        "end_time": time(12, 0),
        "promo_code": None,
    }
    data.update(changes)
    return BookingCreate(**data)
