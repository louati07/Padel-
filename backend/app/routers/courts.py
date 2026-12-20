from fastapi import APIRouter, Depends, Response, status

from app.dependencies import get_court_service, require_super_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.court import CourtCreate, CourtRead, CourtUpdate
from app.services.court_service import CourtService

# Reading the courts is public (catalogue); creating, editing and deleting is SuperAdmin only
router = APIRouter(prefix="/api/courts", tags=["Terrains"], responses=ERROR_RESPONSES)


@router.get("", response_model=list[CourtRead], summary="Lister les terrains (?active=true pour les actifs)")
def list_courts(active: bool | None = None, service: CourtService = Depends(get_court_service)):
    return service.list_all(active)


@router.get("/{court_id}", response_model=CourtRead, summary="Détail d'un terrain")
def get_court(court_id: int, service: CourtService = Depends(get_court_service)):
    return service.get(court_id)


@router.post("", response_model=CourtRead, status_code=status.HTTP_201_CREATED, summary="Créer un terrain", dependencies=[Depends(require_super_admin)])
def create_court(data: CourtCreate, service: CourtService = Depends(get_court_service)):
    return service.create(data)


@router.put("/{court_id}", response_model=CourtRead, summary="Modifier un terrain (tous les champs)", dependencies=[Depends(require_super_admin)])
def update_court(court_id: int, data: CourtUpdate, service: CourtService = Depends(get_court_service)):
    return service.update(court_id, data)


@router.delete(
    "/{court_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Supprimer un terrain (409 s'il a des réservations)",
    dependencies=[Depends(require_super_admin)],
)
def delete_court(court_id: int, service: CourtService = Depends(get_court_service)):
    service.delete(court_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
