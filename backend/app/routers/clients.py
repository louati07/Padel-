from fastapi import APIRouter, Depends, Response, status

from app.dependencies import get_client_service, get_current_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.client import ClientCreate, ClientRead, ClientUpdate
from app.services.client_service import ClientService

# Every route: staff only (SuperAdmin or Receptionist)
router = APIRouter(prefix="/api/clients", tags=["Clients"], responses=ERROR_RESPONSES, dependencies=[Depends(get_current_admin)])


@router.get("", response_model=list[ClientRead], summary="Lister les clients (?q= recherche nom, e-mail, téléphone)")
def list_clients(q: str | None = None, service: ClientService = Depends(get_client_service)):
    return service.list_all(q)


@router.get("/{client_id}", response_model=ClientRead, summary="Détail d'un client")
def get_client(client_id: int, service: ClientService = Depends(get_client_service)):
    return service.get(client_id)


@router.post("", response_model=ClientRead, status_code=status.HTTP_201_CREATED, summary="Créer un client")
def create_client(data: ClientCreate, service: ClientService = Depends(get_client_service)):
    return service.create(data)


@router.put("/{client_id}", response_model=ClientRead, summary="Modifier un client")
def update_client(client_id: int, data: ClientUpdate, service: ClientService = Depends(get_client_service)):
    return service.update(client_id, data)


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer un client (et ses réservations)")
def delete_client(client_id: int, service: ClientService = Depends(get_client_service)):
    service.delete(client_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
