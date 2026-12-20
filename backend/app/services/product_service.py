from app.exceptions import ConflictError, NotFoundError
from app.models import Product
from app.repositories.product_repository import ProductRepository
from app.schemas.product import ProductCreate, ProductRead, ProductUpdate


class ProductService:
    def __init__(self, products: ProductRepository) -> None:
        self.products = products

    def list_all(self, active: bool | None = None) -> list[ProductRead]:
        return [ProductRead.model_validate(product) for product in self.products.find_all(active)]

    def get(self, product_id: int) -> ProductRead:
        return ProductRead.model_validate(self._get_or_404(product_id))

    def create(self, data: ProductCreate) -> ProductRead:
        name = data.name.strip()
        if self.products.get_by_name(name):
            raise ConflictError(f"Un article nommé « {name} » existe déjà.")
        product = Product(**data.model_dump(exclude={"name", "description"}), name=name, description=data.description.strip())
        return ProductRead.model_validate(self.products.save(product))

    def update(self, product_id: int, data: ProductUpdate) -> ProductRead:
        product = self._get_or_404(product_id)
        name = data.name.strip()
        same_name = self.products.get_by_name(name)
        if same_name and same_name.id != product_id:  # the product itself keeps its name
            raise ConflictError(f"Un article nommé « {name} » existe déjà.")
        product.name = name
        product.category = data.category
        product.description = data.description.strip()
        product.price = data.price
        product.stock = data.stock
        product.is_active = data.is_active
        product.image_url = data.image_url
        return ProductRead.model_validate(self.products.save(product))

    def change_stock(self, product_id: int, quantity: int) -> ProductRead:
        """Sale (quantity < 0) or delivery (quantity > 0) recorded at the reception desk."""
        product = self.products.get_for_update(product_id)
        if product is None:
            raise NotFoundError(f"Article #{product_id} introuvable.")
        new_stock = product.stock + quantity
        if new_stock < 0 and product.stock == 0:
            raise ConflictError(f"« {product.name} » est en rupture de stock.")
        if new_stock < 0:
            raise ConflictError(f"Stock insuffisant : il reste {product.stock} article(s) « {product.name} ».")
        product.stock = new_stock
        return ProductRead.model_validate(self.products.save(product))

    def delete(self, product_id: int) -> None:
        self.products.delete(self._get_or_404(product_id))

    def _get_or_404(self, product_id: int) -> Product:
        product = self.products.get(product_id)
        if product is None:
            raise NotFoundError(f"Article #{product_id} introuvable.")
        return product
