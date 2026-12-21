import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import IconButton from "../../components/IconButton";
import Modal from "../../components/Modal";
import { PRODUCT_CATEGORIES, byCategoryThenPrice, type Product, type ProductCategory, type ProductInput } from "../../models/product";
import { ApiError } from "../../services/apiClient";
import { productService } from "../../services/productService";
import { CATEGORY_LABELS, LOW_STOCK, formatMoney, productImage, stockStatus } from "../../utils/format";

interface ProductForm {
  name: string;
  category: ProductCategory;
  description: string;
  price: string;
  stock: string;
  is_active: boolean;
  image_url: string;
}

type StockFilter = "" | "low" | "out" | "hidden";

const EMPTY_FORM: ProductForm = { name: "", category: "Balls", description: "", price: "", stock: "0", is_active: true, image_url: "" };

// Illustrations shipped with the site (frontend/public/images/store), proposed in the image field
const STORE_IMAGES = [
  "racket-silver.webp", "racket-lime.webp", "racket-gold.webp", "balls-tube.svg", "balls-pack.svg", "grip.svg",
  "bag.svg", "backpack.svg", "protector.svg", "wristbands.svg", "headband.svg", "bottle.svg",
].map((file) => `/images/store/${file}`);

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

export default function ProductsAdminPage() {
  const { admin } = useAuth();
  const canEdit = admin?.role === "SuperAdmin"; // a Receptionist only records sales and deliveries
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("");
  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null); // null = creation
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);

  useEffect(() => {
    productService
      .list() // every item, hidden ones included
      .then((list) => setProducts([...list].sort(byCategoryThenPrice)))
      .catch((err: unknown) => setError(errorText(err)))
      .finally(() => setLoading(false));
  }, []);

  function replaceProduct(updated: Product) {
    setProducts((list) => list.map((p) => (p.id === updated.id ? updated : p)));
  }

  // ---- Indicators and filters (computed in the browser: the catalogue is small) ----
  const onSale = products.filter((p) => p.is_active);
  const outOfStock = onSale.filter((p) => p.stock === 0).length;
  const lowStock = onSale.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length;
  const stockValue = products.reduce((sum, p) => sum + p.price * p.stock, 0);

  const query = search.trim().toLowerCase();
  const visibleProducts = products.filter(
    (p) =>
      (category === "" || p.category === category) &&
      (query === "" || p.name.toLowerCase().includes(query)) &&
      (stockFilter === "" ||
        (stockFilter === "low" && p.stock > 0 && p.stock <= LOW_STOCK) ||
        (stockFilter === "out" && p.stock === 0) ||
        (stockFilter === "hidden" && !p.is_active)),
  );

  // ---- Stock: sale (-1) or delivery (+1) at the desk ----
  async function changeStock(product: Product, quantity: number) {
    setError(null);
    try {
      replaceProduct(await productService.changeStock(product.id, quantity));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  // ---- Create / edit (SuperAdmin) ----
  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      description: product.description,
      price: String(product.price),
      stock: String(product.stock),
      is_active: product.is_active,
      image_url: product.image_url ?? "",
    });
    setFormError(null);
    setFormOpen(true);
  }

  function toInput(values: ProductForm): ProductInput {
    return {
      name: values.name.trim(),
      category: values.category,
      description: values.description.trim(),
      price: Number(values.price),
      stock: Number(values.stock),
      is_active: values.is_active,
      image_url: values.image_url.trim() || null,
    };
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    try {
      if (editingId === null) {
        const created = await productService.create(toInput(form));
        setProducts((list) => [...list, created]);
      } else {
        replaceProduct(await productService.update(editingId, toInput(form)));
      }
      setFormOpen(false);
    } catch (err: unknown) {
      setFormError(errorText(err));
    }
  }

  async function toggleVisibility(product: Product) {
    setError(null);
    try {
      // PUT sends every field: same values, only the visibility changes
      const { name, category, description, price, stock, image_url } = product;
      replaceProduct(await productService.update(product.id, { name, category, description, price, stock, image_url, is_active: !product.is_active }));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    try {
      await productService.remove(id);
      setProducts((list) => list.filter((p) => p.id !== id));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  const preview = productImage({ image_url: form.image_url.trim() || null, category: form.category });

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Bou<span>tique</span>
          </h1>
          <p className="page-subtitle">
            {canEdit
              ? "Articles affichés sur le site et leur stock. Le bouton − enregistre une vente, le + une réception."
              : "Enregistrez les ventes (−) et les réceptions (+). Seul le SuperAdmin peut ajouter ou modifier un article."}
          </p>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Nouvel article
          </button>
        )}
      </div>

      <div className="kpi-grid kpi-grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Articles en vente</span>
          <span className="kpi-value accent">{onSale.length}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">En rupture</span>
          <span className="kpi-value" style={{ color: outOfStock ? "var(--error)" : undefined }}>
            {outOfStock}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Stock bas (≤ {LOW_STOCK})</span>
          <span className="kpi-value warning">{lowStock}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Valeur du stock</span>
          <span className="kpi-value purple kpi-money">{formatMoney(stockValue)}</span>
        </div>
      </div>

      <div className="filters">
        <select className="form-input" value={category} onChange={(e) => setCategory(PRODUCT_CATEGORIES.find((c) => c === e.target.value) ?? "")} aria-label="Filtrer par catégorie">
          <option value="">Toutes les catégories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select className="form-input" value={stockFilter} onChange={(e) => setStockFilter(e.target.value === "low" || e.target.value === "out" || e.target.value === "hidden" ? e.target.value : "")} aria-label="Filtrer par stock">
          <option value="">Tous les stocks</option>
          <option value="low">Stock bas</option>
          <option value="out">En rupture</option>
          <option value="hidden">Masqués du site</option>
        </select>
        <input className="form-input" placeholder="Rechercher un article…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher un article" />
      </div>

      <ErrorMessage message={error} />

      <div className="table-wrapper card">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Article</th>
              <th>Prix</th>
              <th>Stock</th>
              {canEdit && <th className="col-actions">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {visibleProducts.map((product) => {
              const stock = stockStatus(product.stock);
              return (
                <tr key={product.id} className={product.is_active ? undefined : "row-muted"}>
                  <td>
                    <div className="product-cell">
                      <img src={productImage(product)} alt="" className="product-thumb" />
                      <div>
                        <strong>{product.name}</strong>
                        <div className="product-meta">
                          <span className="muted small">{CATEGORY_LABELS[product.category]}</span>
                          {!product.is_active && <span className="badge badge-used">Masqué du site</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="accent-text nowrap">{formatMoney(product.price)}</td>
                  <td>
                    <div className="stock-stepper">
                      <IconButton icon="minus" label={`Vente : retirer 1 « ${product.name} » du stock`} onClick={() => changeStock(product, -1)} disabled={product.stock === 0} />
                      <output className={`stock-value stock-${stock.tone}`} aria-live="polite" title={stock.label}>
                        {product.stock}
                      </output>
                      <IconButton icon="plus" label={`Réception : ajouter 1 « ${product.name} » au stock`} onClick={() => changeStock(product, 1)} />
                    </div>
                  </td>
                  {canEdit && (
                    <td>
                      <div className="icon-actions">
                        <IconButton icon="pencil" label={`Modifier « ${product.name} »`} onClick={() => openEdit(product)} />
                        <IconButton
                          icon={product.is_active ? "eye-off" : "eye"}
                          label={product.is_active ? "Masquer de la boutique du site" : "Remettre en vente sur le site"}
                          onClick={() => toggleVisibility(product)}
                        />
                        <IconButton icon="trash" label={`Supprimer « ${product.name} »`} tone="danger" onClick={() => setToDelete(product)} />
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && visibleProducts.length === 0 && <p className="empty-state">Aucun article ne correspond à ces filtres.</p>}
        {loading && <p className="empty-state">Chargement…</p>}
      </div>

      {formOpen && (
        <Modal title={editingId === null ? "Nouvel article" : "Modifier l'article"} onClose={() => setFormOpen(false)}>
          <form className="form-grid" onSubmit={handleSubmit}>
            <label className="form-group full">
              <span className="form-label">Nom</span>
              <input className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} />
            </label>
            <label className="form-group">
              <span className="form-label">Catégorie</span>
              <select className="form-input" value={form.category} onChange={(e) => setForm({ ...form, category: PRODUCT_CATEGORIES.find((c) => c === e.target.value) ?? "Accessory" })}>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-group">
              <span className="form-label">Prix (TND)</span>
              <input type="number" min="0.01" step="0.01" className="form-input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </label>
            <label className="form-group">
              <span className="form-label">Stock</span>
              <input type="number" min="0" step="1" className="form-input" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
            </label>
            <label className="form-check">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Afficher dans la boutique du site
            </label>
            <label className="form-group full">
              <span className="form-label">Description ({form.description.length}/500)</span>
              <textarea className="form-input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
            </label>
            <div className="form-group full">
              <label className="form-label" htmlFor="product-image">
                Image (facultatif)
              </label>
              <div className="image-field">
                <img src={preview} alt="Aperçu" className="product-thumb product-thumb-lg" />
                <div className="image-field-input">
                  <input id="product-image" className="form-input" list="store-images" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} maxLength={255} placeholder="/images/store/… ou https://…" />
                  <span className="form-hint">Vide = illustration de la catégorie. Choisissez une illustration du site ou collez l'adresse d'une photo.</span>
                </div>
              </div>
              <datalist id="store-images">
                {STORE_IMAGES.map((path) => (
                  <option key={path} value={path} />
                ))}
              </datalist>
            </div>
            <div className="full">
              <ErrorMessage message={formError} />
              <div className="dialog-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingId === null ? "Ajouter l'article" : "Enregistrer"}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer l'article ?"
        message={toDelete ? `« ${toDelete.name} » sera retiré du catalogue. Pour l'enlever seulement du site, masquez-le plutôt.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
