from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Product


class ProductRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self, active: bool | None = None) -> list[Product]:
        query = select(Product).order_by(Product.category, Product.price)
        if active is not None:
            query = query.where(Product.is_active == active)
        return list(self.db.scalars(query))

    def get(self, product_id: int) -> Product | None:
        return self.db.get(Product, product_id)

    def get_for_update(self, product_id: int) -> Product | None:
        """SELECT ... FOR UPDATE: locks the row until the commit, so two sales made at the
        same moment cannot both read the same stock and sell the last item twice."""
        return self.db.get(Product, product_id, with_for_update=True)

    def get_by_name(self, name: str) -> Product | None:
        return self.db.scalars(select(Product).where(Product.name == name)).first()

    def save(self, product: Product) -> Product:
        """INSERT or UPDATE, then COMMIT."""
        self.db.add(product)
        self.db.commit()
        self.db.refresh(product)
        return product

    def delete(self, product: Product) -> None:
        self.db.delete(product)
        self.db.commit()
