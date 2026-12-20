"""
Tests de la boutique : le service (repository simulé) et les routes HTTP (droits d'accès, validation).
"""

from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_current_admin, get_product_service
from app.exceptions import ConflictError, NotFoundError
from app.main import app
from app.models import Product
from app.schemas.product import ProductCreate
from app.services.product_service import ProductService
from tests.factories import make_staff


def make_product(product_id: int = 1, name: str = "Tube de 3 balles Pro", stock: int = 40) -> Product:
    return Product(
        id=product_id,
        name=name,
        category="Balls",
        description="Balles pressurisées.",
        price=Decimal("25.00"),
        stock=stock,
        is_active=True,
        image_url=None,
    )


def fake_save(product: Product) -> Product:
    """Imite PostgreSQL : donne un id à un nouvel article."""
    if product.id is None:
        product.id = 14
    return product


def build_service() -> tuple[ProductService, MagicMock]:
    repository = MagicMock()
    repository.save.side_effect = fake_save
    repository.get_by_name.return_value = None
    return ProductService(repository), repository


def product_json(**changes) -> dict:
    data = {"name": "Bandeau éponge", "category": "Accessory", "description": "", "price": 15, "stock": 10, "is_active": True, "image_url": None}
    data.update(changes)
    return data


@pytest.fixture
def api():
    yield TestClient(app)
    app.dependency_overrides.clear()


# ---- Service -------------------------------------------------------------------------


def test_creer_un_article_nettoie_le_nom_et_enregistre():
    # Arrange
    service, repository = build_service()
    data = ProductCreate(**product_json(name="  Bandeau éponge ", image_url="   "))

    # Act
    result = service.create(data)

    # Assert
    repository.save.assert_called_once()
    assert result.id == 14
    assert result.name == "Bandeau éponge"
    assert result.image_url is None  # vide = illustration de la catégorie


def test_creer_un_article_avec_un_nom_deja_pris_renvoie_conflit():
    # Arrange
    service, repository = build_service()
    repository.get_by_name.return_value = make_product(name="Bandeau éponge")

    # Act / Assert
    with pytest.raises(ConflictError, match="existe déjà"):
        service.create(ProductCreate(**product_json()))
    repository.save.assert_not_called()


def test_une_vente_retire_l_article_du_stock_en_verrouillant_la_ligne():
    # Arrange
    service, repository = build_service()
    repository.get_for_update.return_value = make_product(stock=40)

    # Act
    result = service.change_stock(1, -1)

    # Assert
    repository.get_for_update.assert_called_once_with(1)
    assert result.stock == 39


def test_vendre_plus_que_le_stock_est_refuse_et_rien_n_est_enregistre():
    # Arrange
    service, repository = build_service()
    repository.get_for_update.return_value = make_product(stock=2)

    # Act / Assert
    with pytest.raises(ConflictError, match="il reste 2 article"):
        service.change_stock(1, -3)
    repository.save.assert_not_called()


def test_changer_le_stock_d_un_article_inexistant_renvoie_introuvable():
    # Arrange
    service, repository = build_service()
    repository.get_for_update.return_value = None

    # Act / Assert
    with pytest.raises(NotFoundError, match="Article #99 introuvable"):
        service.change_stock(99, 5)


# ---- Routes HTTP ---------------------------------------------------------------------


def test_le_catalogue_de_la_boutique_est_public(api):
    # Arrange
    service, repository = build_service()
    repository.find_all.return_value = [make_product()]
    app.dependency_overrides[get_product_service] = lambda: service

    # Act
    response = api.get("/api/products?active=true")

    # Assert
    assert response.status_code == 200
    assert response.json()[0]["price"] == 25.0
    repository.find_all.assert_called_once_with(True)


def test_ajouter_un_article_sans_jeton_renvoie_401(api):
    # Act
    response = api.post("/api/products", json=product_json())

    # Assert
    assert response.status_code == 401


def test_un_receptionniste_ne_peut_pas_ajouter_d_article_mais_peut_vendre(api):
    # Arrange
    service, repository = build_service()
    repository.get_for_update.return_value = make_product(stock=40)
    app.dependency_overrides[get_product_service] = lambda: service
    app.dependency_overrides[get_current_admin] = lambda: make_staff(role="Receptionist")

    # Act
    created = api.post("/api/products", json=product_json())
    sold = api.patch("/api/products/1/stock", json={"quantity": -1})

    # Assert
    assert created.status_code == 403
    assert sold.status_code == 200
    assert sold.json()["stock"] == 39


@pytest.mark.parametrize(
    "changes",
    [{"price": 0}, {"stock": -1}, {"category": "Shoes"}, {"image_url": "javascript:alert(1)"}],
)
def test_article_invalide_renvoie_422(api, changes):
    # Arrange
    service, repository = build_service()
    app.dependency_overrides[get_product_service] = lambda: service
    app.dependency_overrides[get_current_admin] = lambda: make_staff(role="SuperAdmin")

    # Act
    response = api.post("/api/products", json=product_json(**changes))

    # Assert
    assert response.status_code == 422
    repository.save.assert_not_called()


def test_un_mouvement_de_stock_de_zero_renvoie_422(api):
    # Arrange
    app.dependency_overrides[get_current_admin] = lambda: make_staff(role="Receptionist")

    # Act
    response = api.patch("/api/products/1/stock", json={"quantity": 0})

    # Assert
    assert response.status_code == 422


def test_vendre_un_article_en_rupture_donne_un_message_clair():
    # Arrange
    service, repository = build_service()
    repository.get_for_update.return_value = make_product(name="Pack de 4 tubes de balles", stock=0)

    # Act / Assert
    with pytest.raises(ConflictError, match="« Pack de 4 tubes de balles » est en rupture de stock"):
        service.change_stock(1, -1)
