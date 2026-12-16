from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.common import Money


class PromoCodeCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=50, description="Stocké en majuscules")
    discount_percent: Decimal = Field(..., gt=0, le=100, max_digits=5, decimal_places=2)
    winner_email: EmailStr = Field(..., max_length=150)

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"code": "SUMMER20", "discount_percent": 20, "winner_email": "nour.jebali@email.com"}]}
    )


class PromoCodeUpdate(BaseModel):
    is_used: bool

    model_config = ConfigDict(json_schema_extra={"examples": [{"is_used": False}]})


class PromoCodeRead(BaseModel):
    id: int
    code: str
    discount_percent: Money
    winner_email: str
    is_used: bool

    model_config = ConfigDict(from_attributes=True)
