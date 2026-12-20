from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.security import MAX_PASSWORD_BYTES

AdminRole = Literal["SuperAdmin", "Receptionist"]


def check_password_length(password: str | None) -> str | None:
    """bcrypt limit: 72 bytes (an accented letter takes 2 bytes)."""
    if password is not None and len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise ValueError(f"Le mot de passe ne doit pas dépasser {MAX_PASSWORD_BYTES} octets.")
    return password


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1, max_length=200)


class AdminRead(BaseModel):
    """A staff account as returned by the API (never the password hash)."""

    id: int
    username: str
    role: AdminRole
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LoginResponse(BaseModel):
    token: str  # to send back in the header "Authorization: Bearer <token>"
    expires_at: datetime
    admin: AdminRead


class AdminCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[A-Za-z0-9._-]+$")
    password: str = Field(..., min_length=8)
    role: AdminRole = "Receptionist"

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        return check_password_length(value)

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"username": "accueil.sara", "password": "<8 caractères minimum>", "role": "Receptionist"}]}
    )


class AdminUpdate(BaseModel):
    role: AdminRole
    is_active: bool
    # Leave empty to keep the current password
    password: str | None = Field(None, min_length=8)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str | None) -> str | None:
        return check_password_length(value)
