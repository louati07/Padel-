"""
Creation of the first SuperAdmin account when the API starts.

No account is written in database/init.sql (a password, even hashed, must not be in a
file of the repository). Instead, at startup, if the admins table is empty, the API
creates a SuperAdmin from the ADMIN_USERNAME / ADMIN_PASSWORD environment variables
(file .env), with a bcrypt hash computed right now.
"""

import logging

from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.database import SessionLocal
from app.repositories.admin_repository import AdminRepository, SessionRepository
from app.services.auth_service import AuthService

logger = logging.getLogger("uvicorn.error")  # shown in the uvicorn / docker logs
EXAMPLE_PASSWORD = "change_me"  # the placeholder of .env.example


def create_first_admin() -> None:
    try:
        with SessionLocal() as db:
            admins = AdminRepository(db)
            created = AuthService(admins, SessionRepository(db)).ensure_first_admin(
                settings.admin_username, settings.admin_password
            )
            has_accounts = admins.count() > 0
    except SQLAlchemyError as error:
        logger.warning("Comptes staff non vérifiés : base de données injoignable (%s).", error.__class__.__name__)
        return
    except ValueError:
        logger.error("ADMIN_PASSWORD est trop long (72 octets maximum) : aucun compte créé.")
        return

    if created:
        logger.info("Premier compte SuperAdmin « %s » créé (ADMIN_USERNAME / ADMIN_PASSWORD).", settings.admin_username)
        if settings.admin_password == EXAMPLE_PASSWORD:
            logger.warning("ADMIN_PASSWORD vaut encore la valeur d'exemple : changez-la dans .env.")
    elif not has_accounts:
        logger.warning("Aucun compte staff : définissez ADMIN_USERNAME et ADMIN_PASSWORD dans .env puis redémarrez l'API.")
