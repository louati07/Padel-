from fastapi import APIRouter, Depends, Response, status

from app.dependencies import get_current_admin, get_product_service, require_super_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.product import ProductCreate, ProductRead, ProductUpdate, StockChange
from app.services.product_service import ProductService

# Reading the shop is public; the stock is changed by any staff member (sale at the desk);
# creating, editing and deleting an item is SuperAdmin only
router = APIRouter(prefix="/api/products", tags=["Boutique"], responses=ERROR_RESPONSES)


@router.get("", response_model=list[ProductRead], summary="Lister les articles (?active=true pour ceux en vente)")
def list_products(active: bool | None = None, service: ProductService = Depends(get_product_service)):
    return service.list_all(active)


@router.get("/{product_id}", response_model=ProductRead, summary="Détail d'un article")
def get_product(product_id: int, service: ProductService = Depends(get_product_service)):
    return service.get(product_id)


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED, summary="Ajouter un article", dependencies=[Depends(require_super_admin)])
def create_product(data: ProductCreate, service: ProductService = Depends(get_product_service)):
    return service.create(data)


@router.put("/{product_id}", response_model=ProductRead, summary="Modifier un article (tous les champs)", dependencies=[Depends(require_super_admin)])
def update_product(product_id: int, data: ProductUpdate, service: ProductService = Depends(get_product_service)):
    return service.update(product_id, data)


@router.patch(
    "/{product_id}/stock",
    response_model=ProductRead,
    summary="Vente (-1) ou réception (+n) d'articles : 409 si le stock deviendrait négatif",
    dependencies=[Depends(get_current_admin)],
)
def change_stock(product_id: int, data: StockChange, service: ProductService = Depends(get_product_service)):
    return service.change_stock(product_id, data.quantity)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Supprimer un article", dependencies=[Depends(require_super_admin)])
def delete_product(product_id: int, service: ProductService = Depends(get_product_service)):
    service.delete(product_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
