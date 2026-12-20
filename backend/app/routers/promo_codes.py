from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status

from app.dependencies import get_promo_service, require_super_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.promo_code import PromoCodeCreate, PromoCodeRead, PromoCodeUpdate
from app.services.promo_service import PromoService

# Every route: SuperAdmin only
router = APIRouter(prefix="/api/promo-codes", tags=["Codes promo"], responses=ERROR_RESPONSES, dependencies=[Depends(require_super_admin)])


@router.get("", response_model=list[PromoCodeRead], summary="Lister les codes promo (?status=available|used&q=)")
def list_promo_codes(
    status_filter: Literal["available", "used"] | None = Query(None, alias="status"),
    q: str | None = None,
    service: PromoService = Depends(get_promo_service),
):
    return service.list_all(status_filter, q)


@router.post("", response_model=PromoCodeRead, status_code=status.HTTP_201_CREATED, summary="Créer un code promo")
def create_promo_code(data: PromoCodeCreate, service: PromoService = Depends(get_promo_service)):
    return service.create(data)


@router.patch("/{promo_id}", response_model=PromoCodeRead, summary="Marquer un code comme utilisé / disponible")
def update_promo_code(promo_id: int, data: PromoCodeUpdate, service: PromoService = Depends(get_promo_service)):
    return service.set_used(promo_id, data)


@router.delete("/{promo_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer un code promo")
def delete_promo_code(promo_id: int, service: PromoService = Depends(get_promo_service)):
    service.delete(promo_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
