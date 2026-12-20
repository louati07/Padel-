from fastapi import APIRouter, Depends, Response, status

from app.dependencies import get_admin_service, require_super_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.admin import AdminCreate, AdminRead, AdminUpdate
from app.services.admin_service import AdminService

# Every route: SuperAdmin only
router = APIRouter(prefix="/api/admins", tags=["Comptes staff"], responses=ERROR_RESPONSES, dependencies=[Depends(require_super_admin)])


@router.get("", response_model=list[AdminRead], summary="Lister les comptes staff")
def list_admins(service: AdminService = Depends(get_admin_service)):
    return service.list_all()


@router.post("", response_model=AdminRead, status_code=status.HTTP_201_CREATED, summary="Créer un compte staff")
def create_admin(data: AdminCreate, service: AdminService = Depends(get_admin_service)):
    return service.create(data)


@router.put("/{admin_id}", response_model=AdminRead, summary="Modifier le rôle, l'état ou le mot de passe d'un compte")
def update_admin(
    admin_id: int,
    data: AdminUpdate,
    current: AdminRead = Depends(require_super_admin),
    service: AdminService = Depends(get_admin_service),
):
    return service.update(admin_id, data, current)


@router.delete("/{admin_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer un compte staff (pas le sien)")
def delete_admin(
    admin_id: int,
    current: AdminRead = Depends(require_super_admin),
    service: AdminService = Depends(get_admin_service),
):
    service.delete(admin_id, current)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
