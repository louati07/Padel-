from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import Money, SurfaceType


class CourtCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    surface_type: SurfaceType = "Indoor"
    hourly_rate: Decimal = Field(..., gt=0, max_digits=8, decimal_places=2)
    is_active: bool = True
    image_url: str | None = Field(None, max_length=255)

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"name": "Court Hotel", "surface_type": "Outdoor", "hourly_rate": 70, "is_active": True, "image_url": None}
            ]
        }
    )


class CourtUpdate(CourtCreate):
    """PUT replaces every field, so it has the same fields as the creation."""


class CourtRead(BaseModel):
    id: int
    name: str
    surface_type: SurfaceType
    hourly_rate: Money
    is_active: bool
    image_url: str | None

    model_config = ConfigDict(from_attributes=True)  # allows CourtRead.model_validate(orm_court)
