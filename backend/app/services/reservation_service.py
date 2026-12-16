"""
Reservation business rules (R1 to R12 of the brief): staff CRUD, public booking,
status transitions and orchestration of the priority score.
"""

from datetime import date, time
from decimal import Decimal

from app.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.models import Client, Court, PromoCode, Reservation
from app.repositories.client_repository import ClientRepository
from app.repositories.court_repository import CourtRepository
from app.repositories.promo_repository import PromoRepository
from app.repositories.reservation_repository import ReservationRepository
from app.schemas.booking import BookingCreate, BookingResult
from app.schemas.reservation import (
    ClientSummary,
    CourtSummary,
    ReservationCreate,
    ReservationDetail,
    ReservationUpdate,
)
from app.schemas.score import ScoreResult
from app.services.pricing import (
    PriceBreakdown,
    compute_price,
    duration_hours,
    find_conflict,
    validate_time_range,
)
from app.services.scoring_client import ScoringClient

STATUS_LABELS = {
    "Pending": "en attente",
    "Confirmed": "confirmée",
    "Cancelled": "annulée",
    "Completed": "terminée",
}

# R8: for each target status, the statuses it may come from.
# Cancelled and Completed never appear on the right: they are final.
ALLOWED_TRANSITIONS = {
    "Confirmed": {"Pending"},
    "Cancelled": {"Pending", "Confirmed"},
    "Completed": {"Confirmed"},
}


def to_detail(reservation: Reservation) -> ReservationDetail:
    """ORM Reservation -> ReservationDetail DTO (the API never returns ORM objects)."""
    return ReservationDetail(
        id=reservation.id,
        client=ClientSummary.model_validate(reservation.client),
        court=CourtSummary.model_validate(reservation.court),
        promo_code=reservation.promo.code if reservation.promo else None,
        booking_date=reservation.booking_date,
        start_time=reservation.start_time,
        end_time=reservation.end_time,
        duration_hours=round(float(duration_hours(reservation.start_time, reservation.end_time)), 2),
        total_price=reservation.total_price,
        status=reservation.status,
        created_at=reservation.created_at,
    )


def booking_message(reservation_id: int, price: PriceBreakdown, hourly_rate: Decimal) -> str:
    """e.g. 'Réservation #14 enregistrée : 2.0 h × 80.00 TND/h − 25 % = 120.00 TND'"""
    hours = round(float(price.duration_hours), 2)
    message = f"Réservation #{reservation_id} enregistrée : {hours} h × {hourly_rate:.2f} TND/h"
    if price.discount_percent > 0:
        # normalize() turns 25.00 into 25 ; ':f' avoids the scientific notation 1E+2 for 100
        message += f" − {price.discount_percent.normalize():f} %"
    return message + f" = {price.total_price:.2f} TND"


class ReservationService:
    def __init__(
        self,
        reservations: ReservationRepository,
        courts: CourtRepository,
        clients: ClientRepository,
        promos: PromoRepository,
        scoring: ScoringClient,
    ) -> None:
        self.reservations = reservations
        self.courts = courts
        self.clients = clients
        self.promos = promos
        self.scoring = scoring

    # ------------------------------------------------------------------ reads
    def list_all(
        self,
        status: str | None = None,
        court_id: int | None = None,
        booking_date: date | None = None,
        search: str | None = None,
    ) -> list[ReservationDetail]:
        rows = self.reservations.find_all(status, court_id, booking_date, search)
        return [to_detail(reservation) for reservation in rows]

    def get(self, reservation_id: int) -> ReservationDetail:
        return to_detail(self._get_or_404(reservation_id))

    # ---------------------------------------------------------------- creates
    def create(self, data: ReservationCreate) -> ReservationDetail:
        """Staff creation for an existing client."""
        client = self.clients.get(data.client_id)
        if client is None:
            raise NotFoundError(f"Client #{data.client_id} introuvable.")
        reservation, _ = self._build_new_reservation(
            client, client.email, data.court_id, data.booking_date,
            data.start_time, data.end_time, data.promo_code, data.status,
        )
        return to_detail(self.reservations.save(reservation))

    def create_booking(self, data: BookingCreate) -> BookingResult:
        """Public booking: find the client by e-mail or create it (R9), always Pending."""
        email = data.email.lower()
        client = self.clients.get_by_email(email)
        if client is None:
            client = Client(
                first_name=data.first_name.strip().capitalize(),
                last_name=data.last_name.strip().upper(),
                email=email,
                phone=data.phone.strip(),
            )
        reservation, price = self._build_new_reservation(
            client, email, data.court_id, data.booking_date,
            data.start_time, data.end_time, data.promo_code, "Pending",
        )
        # One commit saves the new client (if any), the reservation and the used promo (R7)
        saved = self.reservations.save(reservation)
        return BookingResult(
            reservation=to_detail(saved),
            duration_hours=round(float(price.duration_hours), 2),
            base_price=price.base_price,
            discount_percent=price.discount_percent,
            discount_amount=price.discount_amount,
            total_price=price.total_price,
            message=booking_message(saved.id, price, saved.court.hourly_rate),
        )

    def _build_new_reservation(
        self,
        client: Client,
        email: str,
        court_id: int,
        booking_date: date,
        start: time,
        end: time,
        promo_code: str | None,
        status: str,
    ) -> tuple[Reservation, PriceBreakdown]:
        """Checks every rule, then builds (without saving) the new reservation."""
        validate_time_range(start, end)                                    # R1 -> 400
        if booking_date < date.today():                                    # R12 -> 400
            raise BusinessRuleError("La date de réservation ne peut pas être dans le passé.")
        court = self._get_bookable_court(court_id)                         # 404 / R10 -> 400
        promo = None
        if promo_code and promo_code.strip():
            promo = self._get_valid_promo(promo_code, email)               # R5 / R11 -> 400
        self._check_no_overlap(court.id, booking_date, start, end)         # R2 -> 409

        discount = promo.discount_percent if promo else Decimal("0")
        price = compute_price(start, end, court.hourly_rate, discount)     # R3, R4, R6
        if promo:
            promo.is_used = True                                           # R7 (same commit)

        reservation = Reservation(
            client=client,
            court=court,
            promo=promo,
            booking_date=booking_date,
            start_time=start,
            end_time=end,
            total_price=price.total_price,
            status=status,
        )
        return reservation, price

    # ---------------------------------------------------------------- updates
    def update(self, reservation_id: int, data: ReservationUpdate) -> ReservationDetail:
        """Full edit: recompute the price (keeping the promo %), re-check the overlap without itself."""
        reservation = self._get_or_404(reservation_id)
        validate_time_range(data.start_time, data.end_time)
        court = reservation.court
        if data.court_id != reservation.court_id:
            court = self._get_bookable_court(data.court_id)
        if data.status != reservation.status:
            self._check_transition(reservation.status, data.status)
        if data.status != "Cancelled":
            self._check_no_overlap(
                court.id, data.booking_date, data.start_time, data.end_time, exclude_id=reservation.id
            )

        discount = reservation.promo.discount_percent if reservation.promo else Decimal("0")
        price = compute_price(data.start_time, data.end_time, court.hourly_rate, discount)
        reservation.court = court
        reservation.booking_date = data.booking_date
        reservation.start_time = data.start_time
        reservation.end_time = data.end_time
        reservation.total_price = price.total_price
        if data.status != reservation.status:
            self._apply_status(reservation, data.status)
        return to_detail(self.reservations.save(reservation))

    def change_status(self, reservation_id: int, new_status: str) -> ReservationDetail:
        """PATCH /status: confirm, cancel or complete (R8)."""
        reservation = self._get_or_404(reservation_id)
        self._check_transition(reservation.status, new_status)
        self._apply_status(reservation, new_status)
        return to_detail(self.reservations.save(reservation))

    def delete(self, reservation_id: int) -> None:
        self.reservations.delete(self._get_or_404(reservation_id))

    # ------------------------------------------------------------------ score
    def get_score(self, reservation_id: int) -> ScoreResult:
        """Collects the client's history and asks the scoring micro-service (503 if it is down)."""
        reservation = self._get_or_404(reservation_id)
        completed = self.reservations.count_for_client(reservation.client_id, "Completed")
        cancelled = self.reservations.count_for_client(reservation.client_id, "Cancelled")
        days_before = max(0, (reservation.booking_date - date.today()).days)
        hours = float(duration_hours(reservation.start_time, reservation.end_time))
        payload = {
            "reservation_id": reservation.id,
            # min(...) keeps the values inside the bounds accepted by the scoring service
            "reservations_terminees": min(completed, 1000),
            "annulations": min(cancelled, 1000),
            "jours_avant_reservation": min(days_before, 365),
            "duree_heures": min(hours, 12.0),
        }
        return ScoreResult.model_validate(self.scoring.compute_score(payload))

    # ---------------------------------------------------------------- helpers
    def _get_or_404(self, reservation_id: int) -> Reservation:
        reservation = self.reservations.get(reservation_id)
        if reservation is None:
            raise NotFoundError(f"Réservation #{reservation_id} introuvable.")
        return reservation

    def _get_bookable_court(self, court_id: int) -> Court:
        court = self.courts.get(court_id)
        if court is None:
            raise NotFoundError(f"Terrain #{court_id} introuvable.")
        if not court.is_active:  # R10
            raise BusinessRuleError(f"Le terrain « {court.name} » n'est pas disponible à la réservation.")
        return court

    def _get_valid_promo(self, promo_code: str, email: str) -> PromoCode:
        """R5 + R11: the code must exist, be unused and belong to this e-mail; otherwise 400."""
        code = promo_code.strip().upper()
        promo = self.promos.get_by_code(code)
        if promo is None:
            raise BusinessRuleError(f"Le code promo {code} n'existe pas.")
        if promo.is_used:
            raise BusinessRuleError(f"Le code promo {code} a déjà été utilisé.")
        if promo.winner_email.lower() != email.lower():
            raise BusinessRuleError(f"Le code promo {code} n'est pas associé à l'adresse {email}.")
        return promo

    def _check_no_overlap(
        self, court_id: int, booking_date: date, start: time, end: time, exclude_id: int | None = None
    ) -> None:
        same_day = self.reservations.list_for_court_on_date(court_id, booking_date, exclude_id)
        conflict = find_conflict(same_day, start, end)
        if conflict is not None:
            raise ConflictError(
                "Créneau déjà réservé : ce terrain est occupé de "
                f"{conflict.start_time:%H:%M} à {conflict.end_time:%H:%M} ce jour-là."
            )

    @staticmethod
    def _check_transition(current: str, new_status: str) -> None:
        if current not in ALLOWED_TRANSITIONS.get(new_status, set()):
            raise ConflictError(
                f"Transition impossible : une réservation {STATUS_LABELS[current]} "
                f"ne peut pas devenir {STATUS_LABELS[new_status]}."
            )

    @staticmethod
    def _apply_status(reservation: Reservation, new_status: str) -> None:
        reservation.status = new_status
        if new_status == "Cancelled" and reservation.promo is not None:
            reservation.promo.is_used = False  # R8: a cancelled booking gives the promo code back
