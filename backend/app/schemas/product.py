from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import Money, ProductCategory


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    category: ProductCategory
    description: str = Field("", max_length=500)
    price: Decimal = Field(..., gt=0, max_digits=8, decimal_places=2)
    stock: int = Field(0, ge=0, le=100000)
    is_active: bool = True
    image_url: str | None = Field(None, max_length=255)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        """Empty = illustration of the category. Otherwise a site path (/images/...) or a web address."""
        if value is None or not value.strip():
            return None
        value = value.strip()
        if not value.startswith(("/", "https://", "http://")):
            raise ValueError("L'image doit être un chemin du site (/images/...) ou une adresse http(s)://")
        return value

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "Tube de 3 balles Pro",
                    "category": "Balls",
                    "description": "Balles pressurisées, homologuées pour la compétition.",
                    "price": 25,
                    "stock": 40,
                    "is_active": True,
                    "image_url": None,
                }
            ]
        }
    )


class ProductUpdate(ProductCreate):
    """PUT replaces every field, so it has the same fields as the creation."""


class StockChange(BaseModel):
    """Stock movement made at the reception desk: -1 = one item sold, +12 = delivery received."""

    quantity: int = Field(..., ge=-1000, le=1000)

    @field_validator("quantity")
    @classmethod
    def not_zero(cls, value: int) -> int:
        if value == 0:
            raise ValueError("La quantité doit être différente de 0")
        return value

    model_config = ConfigDict(json_schema_extra={"examples": [{"quantity": -1}]})


class ProductRead(BaseModel):
    id: int
    name: str
    category: ProductCategory
    description: str
    price: Money
    stock: int
    is_active: bool
    image_url: str | None

    model_config = ConfigDict(from_attributes=True)
