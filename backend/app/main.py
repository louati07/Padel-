"""
PadelPro API — entry point.

Run in development (from backend/):  uvicorn app.main:app --reload --port 8080
Swagger UI:                          http://localhost:8080/docs
"""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.bootstrap import create_first_admin
from app.config import settings
from app.database import get_db
from app.exceptions import DomainError
from app.repositories.health_repository import HealthRepository
from app.routers import (
    admins,
    auth,
    bookings,
    clients,
    contact_messages,
    courts,
    products,
    promo_codes,
    reservations,
    stats,
)
from app.routers.errors import domain_error_handler


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs once when the API starts: creates the first SuperAdmin if there is no account."""
    create_first_admin()
    yield


app = FastAPI(
    title="PadelPro API",
    version="1.0.0",
    description="API REST de réservation de terrains de padel (Projet Fédérateur IRM 2A).",
    lifespan=lifespan,
)

# CORS: the browser only lets the React app (another origin/port) call this API
# if the API says so in its response headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Every DomainError raised by a service becomes a clean JSON error (400/401/403/404/409/503)
app.add_exception_handler(DomainError, domain_error_handler)

app.include_router(auth.router)
app.include_router(admins.router)
app.include_router(courts.router)
app.include_router(clients.router)
app.include_router(reservations.router)
app.include_router(bookings.router)
app.include_router(promo_codes.router)
app.include_router(stats.router)
app.include_router(contact_messages.router)
app.include_router(products.router)


@app.get("/api/health", tags=["Santé"], summary="Vérifier que l'API et la base de données répondent")
def health(db: Session = Depends(get_db)):
    try:
        HealthRepository(db).ping()  # SELECT 1
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"status": "error", "database": "unreachable"})
    return {"status": "ok", "database": "ok"}
