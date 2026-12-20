from app.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.models import Admin
from app.repositories.admin_repository import AdminRepository
from app.schemas.admin import AdminCreate, AdminRead, AdminUpdate
from app.security import hash_password


class AdminService:
    """Staff accounts management (SuperAdmin only, checked by the router)."""

    def __init__(self, admins: AdminRepository) -> None:
        self.admins = admins

    def list_all(self) -> list[AdminRead]:
        return [AdminRead.model_validate(admin) for admin in self.admins.find_all()]

    def create(self, data: AdminCreate) -> AdminRead:
        if self.admins.get_by_username(data.username):
            raise ConflictError(f"L'identifiant {data.username} est déjà utilisé.")
        admin = Admin(username=data.username, password_hash=hash_password(data.password), role=data.role, is_active=True)
        return AdminRead.model_validate(self.admins.save(admin))

    def update(self, admin_id: int, data: AdminUpdate, current: AdminRead) -> AdminRead:
        admin = self._get_or_404(admin_id)
        # You cannot lock yourself out: there is always at least one active SuperAdmin
        if admin.id == current.id and (data.role != "SuperAdmin" or not data.is_active):
            raise BusinessRuleError("Vous ne pouvez pas retirer vos propres droits ni désactiver votre compte.")
        admin.role = data.role
        admin.is_active = data.is_active
        if data.password:
            admin.password_hash = hash_password(data.password)
        return AdminRead.model_validate(self.admins.save(admin))

    def delete(self, admin_id: int, current: AdminRead) -> None:
        admin = self._get_or_404(admin_id)
        if admin.id == current.id:
            raise BusinessRuleError("Vous ne pouvez pas supprimer votre propre compte.")
        self.admins.delete(admin)

    def _get_or_404(self, admin_id: int) -> Admin:
        admin = self.admins.get(admin_id)
        if admin is None:
            raise NotFoundError(f"Compte staff #{admin_id} introuvable.")
        return admin
