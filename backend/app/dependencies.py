"""
FastAPI dependencies: build each service with its repositories.

All repositories of one request share the SAME Session, so one commit can save several
objects together (e.g. the reservation AND its promo code marked as used).
In tests, app.dependency_overrides replaces these functions with fakes.
"""

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.exceptions import ForbiddenError
from app.repositories.admin_repository import AdminRepository, SessionRepository
from app.repositories.client_repository import ClientRepository
from app.repositories.contact_message_repository import ContactMessageRepository
from app.repositories.court_repository import CourtRepository
from app.repositories.product_repository import ProductRepository
from app.repositories.promo_repository import PromoRepository
from app.repositories.reservation_repository import ReservationRepository
from app.schemas.admin import AdminRead
from app.services.admin_service import AdminService
from app.services.auth_service import AuthService
from app.services.client_service import ClientService
from app.services.contact_service import ContactService
from app.services.court_service import CourtService
from app.services.product_service import ProductService
from app.services.promo_service import PromoService
from app.services.reservation_service import ReservationService
from app.services.scoring_client import ScoringClient
from app.services.stats_service import StatsService


# Reads the header "Authorization: Bearer <token>" (and adds the "Authorize" button in Swagger)
bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_service(db: Session = Depends(get_db)) -> AuthService:
    return AuthService(AdminRepository(db), SessionRepository(db), settings.session_hours)


def get_admin_service(db: Session = Depends(get_db)) -> AdminService:
    return AdminService(AdminRepository(db))


def get_current_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    auth: AuthService = Depends(get_auth_service),
) -> AdminRead:
    """Staff routes: the logged-in account, or 401 if there is no valid token."""
    return auth.current_admin(credentials.credentials if credentials else None)


def require_super_admin(admin: AdminRead = Depends(get_current_admin)) -> AdminRead:
    """SuperAdmin-only routes: 403 for a Receptionist."""
    if admin.role != "SuperAdmin":
        raise ForbiddenError("Action réservée au SuperAdmin.")
    return admin


def get_court_service(db: Session = Depends(get_db)) -> CourtService:
    return CourtService(CourtRepository(db))


def get_client_service(db: Session = Depends(get_db)) -> ClientService:
    return ClientService(ClientRepository(db))


def get_contact_service(db: Session = Depends(get_db)) -> ContactService:
    return ContactService(ContactMessageRepository(db))


def get_product_service(db: Session = Depends(get_db)) -> ProductService:
    return ProductService(ProductRepository(db))


def get_promo_service(db: Session = Depends(get_db)) -> PromoService:
    return PromoService(PromoRepository(db))


def get_reservation_service(db: Session = Depends(get_db)) -> ReservationService:
    return ReservationService(
        reservations=ReservationRepository(db),
        courts=CourtRepository(db),
        clients=ClientRepository(db),
        promos=PromoRepository(db),
        scoring=ScoringClient(settings.ai_service_url),
    )


def get_stats_service(db: Session = Depends(get_db)) -> StatsService:
    return StatsService(ReservationRepository(db), ClientRepository(db), CourtRepository(db))
