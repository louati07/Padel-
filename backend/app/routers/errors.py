"""Translation of domain exceptions into HTTP status codes (the only place that does it)."""

from fastapi import Request
from fastapi.responses import JSONResponse

from app.exceptions import (
    BusinessRuleError,
    ConflictError,
    DomainError,
    ForbiddenError,
    NotFoundError,
    ScoringUnavailableError,
    UnauthorizedError,
)

STATUS_BY_ERROR = {
    NotFoundError: 404,
    BusinessRuleError: 400,
    UnauthorizedError: 401,
    ForbiddenError: 403,
    ConflictError: 409,
    ScoringUnavailableError: 503,
}

# Shown in Swagger next to each route
ERROR_RESPONSES = {
    400: {"description": "Règle métier non respectée"},
    401: {"description": "Non connecté ou session expirée"},
    403: {"description": "Action réservée au SuperAdmin"},
    404: {"description": "Ressource introuvable"},
    409: {"description": "Conflit (créneau occupé, doublon, transition interdite, stock insuffisant)"},
}


async def domain_error_handler(request: Request, error: DomainError) -> JSONResponse:
    """Any DomainError raised by a service becomes {"detail": "<message en français>"}."""
    status_code = STATUS_BY_ERROR.get(type(error), 400)
    return JSONResponse(status_code=status_code, content={"detail": error.message})
