from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ClientCreate(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr = Field(..., max_length=150)
    phone: str = Field("", max_length=30)

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"first_name": "Lina", "last_name": "MANSOURI", "email": "lina.mansouri@email.com", "phone": "+216 50 123 456"}
            ]
        }
    )


class ClientUpdate(ClientCreate):
    """PUT replaces every field."""


class ClientRead(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    phone: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
