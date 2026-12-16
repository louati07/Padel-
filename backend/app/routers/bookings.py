from fastapi import APIRouter, Depends, status

from app.dependencies import get_reservation_service
from app.routers.errors import ERROR_RESPONSES
from app.schemas.booking import BookingCreate, BookingResult
from app.services.reservation_service import ReservationService

router = APIRouter(prefix="/api/bookings", tags=["Réservation publique"], responses=ERROR_RESPONSES)


@router.post(
    "",
    response_model=BookingResult,
    status_code=status.HTTP_201_CREATED,
    summary="Réserver un terrain depuis le formulaire public",
)
def create_booking(data: BookingCreate, service: ReservationService = Depends(get_reservation_service)):
    return service.create_booking(data)
