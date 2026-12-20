from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ContactMessageCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    email: EmailStr = Field(..., max_length=150)
    subject: str = Field(..., min_length=1, max_length=200)
    message: str = Field(..., min_length=1, max_length=5000)

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "Salma Kefi",
                    "email": "salma.kefi@email.com",
                    "subject": "Cours pour débutants",
                    "message": "Proposez-vous des cours collectifs le samedi matin ?",
                }
            ]
        }
    )


class ContactMessageRead(BaseModel):
    id: int
    name: str
    email: str
    subject: str
    message: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
