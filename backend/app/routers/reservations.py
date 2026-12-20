from datetime import date

from fastapi import APIRouter, Depends, Query, Response, status

from app.dependencies import get_current_admin, get_reservation_service, require_super_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.common import ReservationStatus
from app.schemas.reservation import ReservationCreate, ReservationDetail, ReservationUpdate, StatusUpdate
from app.schemas.score import ScoreResult
from app.services.reservation_service import ReservationService

# Every route: staff only; deleting is SuperAdmin only (cancelling is enough for the reception desk)
router = APIRouter(prefix="/api/reservations", tags=["Réservations"], responses=ERROR_RESPONSES, dependencies=[Depends(get_current_admin)])


@router.get("", response_model=list[ReservationDetail], summary="Lister les réservations (filtres facultatifs)")
def list_reservations(
    status_filter: ReservationStatus | None = Query(None, alias="status"),
    court_id: int | None = None,
    booking_date: date | None = Query(None, alias="date"),
    q: str | None = None,
    service: ReservationService = Depends(get_reservation_service),
):
    return service.list_all(status_filter, court_id, booking_date, q)


@router.get("/{reservation_id}", response_model=ReservationDetail, summary="Détail d'une réservation")
def get_reservation(reservation_id: int, service: ReservationService = Depends(get_reservation_service)):
    return service.get(reservation_id)


@router.post("", response_model=ReservationDetail, status_code=status.HTTP_201_CREATED, summary="Créer une réservation (staff)")
def create_reservation(data: ReservationCreate, service: ReservationService = Depends(get_reservation_service)):
    return service.create(data)


@router.put("/{reservation_id}", response_model=ReservationDetail, summary="Modifier une réservation (prix recalculé)")
def update_reservation(
    reservation_id: int, data: ReservationUpdate, service: ReservationService = Depends(get_reservation_service)
):
    return service.update(reservation_id, data)


@router.patch("/{reservation_id}/status", response_model=ReservationDetail, summary="Confirmer, annuler ou terminer une réservation")
def change_status(
    reservation_id: int, data: StatusUpdate, service: ReservationService = Depends(get_reservation_service)
):
    return service.change_status(reservation_id, data.status)


@router.delete("/{reservation_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer une réservation", dependencies=[Depends(require_super_admin)])
def delete_reservation(reservation_id: int, service: ReservationService = Depends(get_reservation_service)):
    service.delete(reservation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{reservation_id}/score",
    response_model=ScoreResult,
    summary="Score de priorité de confirmation (calculé par le service de scoring)",
    responses={503: {"description": "Service de scoring indisponible"}},
)
def get_score(reservation_id: int, service: ReservationService = Depends(get_reservation_service)):
    return service.get_score(reservation_id)
