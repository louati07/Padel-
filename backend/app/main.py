"""
PadelPro API — entry point.

Run in development (from backend/):  uvicorn app.main:app --reload --port 8080
Swagger UI:                          http://localhost:8080/docs
"""

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.exceptions import DomainError
from app.repositories.health_repository import HealthRepository
from app.routers import bookings, clients, contact_messages, courts, promo_codes, reservations, stats
from app.routers.errors import domain_error_handler

app = FastAPI(
    title="PadelPro API",
    version="1.0.0",
    description="API REST de réservation de terrains de padel (Projet Fédérateur IRM 2A).",
)

# CORS: the browser only lets the React app (another origin/port) call this API
# if the API says so in its response headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Every DomainError raised by a service becomes a clean JSON error (400/404/409/503)
app.add_exception_handler(DomainError, domain_error_handler)

app.include_router(courts.router)
app.include_router(clients.router)
app.include_router(reservations.router)
app.include_router(bookings.router)
app.include_router(promo_codes.router)
app.include_router(stats.router)
app.include_router(contact_messages.router)


@app.get("/api/health", tags=["Santé"], summary="Vérifier que l'API et la base de données répondent")
def health(db: Session = Depends(get_db)):
    try:
        HealthRepository(db).ping()  # SELECT 1
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"status": "error", "database": "unreachable"})
    return {"status": "ok", "database": "ok"}
