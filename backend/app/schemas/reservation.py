from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import HourMinute, Money, ReservationStatus, SurfaceType


class ReservationCreate(BaseModel):
    """Staff creation. A new reservation can only start as Pending or Confirmed."""

    client_id: int = Field(..., ge=1)
    court_id: int = Field(..., ge=1)
    booking_date: date
    start_time: time
    end_time: time
    promo_code: str | None = Field(None, max_length=50)
    status: Literal["Pending", "Confirmed"] = "Pending"

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "client_id": 3,
                    "court_id": 4,
                    "booking_date": "2030-06-15",
                    "start_time": "10:00",
                    "end_time": "11:30",
                    "promo_code": None,
                    "status": "Pending",
                }
            ]
        }
    )


class ReservationUpdate(BaseModel):
    """Full staff edit: the price is recomputed and the overlap re-checked."""

    court_id: int = Field(..., ge=1)
    booking_date: date
    start_time: time
    end_time: time
    status: ReservationStatus

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"court_id": 4, "booking_date": "2030-06-15", "start_time": "11:00", "end_time": "13:00", "status": "Pending"}
            ]
        }
    )


class StatusUpdate(BaseModel):
    """Body of PATCH /api/reservations/{id}/status."""

    status: Literal["Confirmed", "Cancelled", "Completed"]

    model_config = ConfigDict(json_schema_extra={"examples": [{"status": "Confirmed"}]})


class ClientSummary(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    phone: str

    model_config = ConfigDict(from_attributes=True)


class CourtSummary(BaseModel):
    id: int
    name: str
    surface_type: SurfaceType
    hourly_rate: Money

    model_config = ConfigDict(from_attributes=True)


class ReservationDetail(BaseModel):
    """A reservation with its client and court, as shown in the staff table."""

    id: int
    client: ClientSummary
    court: CourtSummary
    promo_code: str | None
    booking_date: date
    start_time: HourMinute
    end_time: HourMinute
    duration_hours: float
    total_price: Money
    status: ReservationStatus
    created_at: datetime
