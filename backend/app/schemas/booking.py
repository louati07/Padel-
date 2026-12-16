from datetime import date, time

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.common import Money
from app.schemas.reservation import ReservationDetail


class BookingCreate(BaseModel):
    """Public booking form: the client is found (or created) from the e-mail."""

    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr = Field(..., max_length=150)
    phone: str = Field("", max_length=30)
    court_id: int = Field(..., ge=1)
    booking_date: date
    start_time: time
    end_time: time
    promo_code: str | None = Field(None, max_length=50)

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "first_name": "Ahmed",
                    "last_name": "Ben Ali",
                    "email": "ahmed.benali@email.com",
                    "phone": "+216 55 111 222",
                    "court_id": 1,
                    "booking_date": "2030-06-15",
                    "start_time": "18:00",
                    "end_time": "20:00",
                    "promo_code": "PADEL25",
                }
            ]
        }
    )


class BookingResult(BaseModel):
    reservation: ReservationDetail
    duration_hours: float
    base_price: Money
    discount_percent: Money
    discount_amount: Money
    total_price: Money
    message: str
