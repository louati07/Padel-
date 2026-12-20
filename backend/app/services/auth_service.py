from datetime import datetime, timedelta

from app.exceptions import UnauthorizedError
from app.models import Admin, AdminSession
from app.repositories.admin_repository import AdminRepository, SessionRepository
from app.schemas.admin import AdminRead, LoginResponse
from app.security import hash_password, new_session_token, token_fingerprint, verify_password

BAD_LOGIN = "Identifiant ou mot de passe incorrect."
# Checked when the username does not exist, so that a wrong username takes as long as a
# wrong password (otherwise the response time would reveal which usernames exist).
DUMMY_HASH = hash_password("compte-inexistant")


class AuthService:
    def __init__(self, admins: AdminRepository, sessions: SessionRepository, session_hours: int = 8) -> None:
        self.admins = admins
        self.sessions = sessions
        self.session_hours = session_hours

    def login(self, username: str, password: str, now: datetime | None = None) -> LoginResponse:
        now = now or datetime.now()
        admin = self.admins.get_by_username(username.strip())
        password_ok = verify_password(password, admin.password_hash if admin else DUMMY_HASH)
        # Same message in every case: we do not say whether the username exists
        if admin is None or not password_ok or not admin.is_active:
            raise UnauthorizedError(BAD_LOGIN)

        self.sessions.delete_expired(now)  # housekeeping
        token = new_session_token()
        expires_at = now + timedelta(hours=self.session_hours)
        self.sessions.save(AdminSession(admin_id=admin.id, token_hash=token_fingerprint(token), expires_at=expires_at))
        return LoginResponse(token=token, expires_at=expires_at, admin=AdminRead.model_validate(admin))

    def current_admin(self, token: str | None, now: datetime | None = None) -> AdminRead:
        """The logged-in account for this token, or UnauthorizedError (401)."""
        if not token:
            raise UnauthorizedError("Connexion requise.")
        session = self.sessions.get_valid(token_fingerprint(token), now or datetime.now())
        if session is None or not session.admin.is_active:
            raise UnauthorizedError("Session expirée, veuillez vous reconnecter.")
        return AdminRead.model_validate(session.admin)

    def logout(self, token: str) -> None:
        self.sessions.delete_by_hash(token_fingerprint(token))

    def ensure_first_admin(self, username: str | None, password: str | None) -> bool:
        """
        Creates the first SuperAdmin from the environment variables, only if there is no
        account at all. Returns True if an account was created.
        """
        if self.admins.count() > 0 or not username or not password:
            return False
        self.admins.save(Admin(username=username.strip(), password_hash=hash_password(password), role="SuperAdmin", is_active=True))
        return True
