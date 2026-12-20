import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import Icon from "../components/Icon";
import { useScrollReveal } from "../hooks/useScrollReveal";
import { PRODUCT_CATEGORIES, byCategoryThenPrice, type Product, type ProductCategory } from "../models/product";
import { ApiError } from "../services/apiClient";
import { productService } from "../services/productService";
import { CATEGORY_LABELS, formatMoney, productImage, stockStatus } from "../utils/format";

const PERKS = [
  { icon: "pin", title: "Retrait à l'accueil", text: "Vos articles vous attendent au club, le jour de votre match." },
  { icon: "card", title: "Paiement sur place", text: "Espèces ou carte, directement à l'accueil." },
  { icon: "medal", title: "Conseils de nos coachs", text: "Pas sûr de votre raquette ? Essayez-la avant d'acheter." },
];

/** Contact form link with the subject already filled in (the staff reads it in « Messages »). */
function contactLink(product: Product): string {
  const subject = product.stock > 0 ? `Boutique : ${product.name}` : `Boutique : ${product.name} (retour en stock)`;
  return `/contact?subject=${encodeURIComponent(subject)}`;
}

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [selected, setSelected] = useState<Product | null>(null); // item shown in the details window

  useEffect(() => {
    productService
      .list(true) // GET /api/products?active=true : hidden items are not shown
      .then((list) => setProducts([...list].sort(byCategoryThenPrice)))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"))
      .finally(() => setLoading(false));
  }, []);

  const visibleProducts = products.filter((product) => category === "" || product.category === category);
  const countOf = (value: ProductCategory | "") => products.filter((p) => value === "" || p.category === value).length;

  useScrollReveal([visibleProducts.length]);

  // Details window: close with Escape, and block the page scroll while it is open
  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [selected]);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="section-label">Boutique du club</div>
          <h1 className="section-title">
            Équipez-vous pour le <span>padel</span>
          </h1>
          <p className="section-subtitle">
            Raquettes, balles, grips et accessoires : tout est disponible à l'accueil du club, à retirer avant ou après votre match.
          </p>
        </div>
      </section>

      <section className="container">
        <ul className="shop-perks">
          {PERKS.map((perk) => (
            <li key={perk.title} className="shop-perk">
              <span className="shop-perk-icon">
                <Icon name={perk.icon} size={20} />
              </span>
              <div>
                <strong>{perk.title}</strong>
                <p>{perk.text}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="filter-bar">
          <div className="filter-group">
            <span className="filter-label" id="shop-filter-label">
              Catégorie
            </span>
            <div className="filter-pills" role="group" aria-labelledby="shop-filter-label">
              {(["", ...PRODUCT_CATEGORIES] as const).map((value) => (
                <button
                  key={value || "all"}
                  type="button"
                  className={category === value ? "filter-pill active" : "filter-pill"}
                  aria-pressed={category === value}
                  onClick={() => setCategory(value)}
                >
                  {value === "" ? "Tout" : CATEGORY_LABELS[value]} <span className="pill-count">{countOf(value)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <ErrorMessage message={error} />
        {loading && <p className="muted">Chargement…</p>}

        <div className="products-grid">
          {visibleProducts.map((product) => {
            const stock = stockStatus(product.stock);
            return (
              <article
                key={product.id}
                className={product.stock === 0 ? "product-card reveal sold-out" : "product-card reveal"}
                onClick={() => setSelected(product)}
              >
                <div className="product-card-media">
                  <img src={productImage(product)} alt="" loading="lazy" />
                  <span className="badge badge-category">{CATEGORY_LABELS[product.category]}</span>
                </div>
                <div className="product-card-body">
                  <h3 className="product-card-title">{product.name}</h3>
                  <p className="product-card-desc">{product.description}</p>
                  <p className={`stock-line stock-${stock.tone}`}>
                    <span className="stock-dot" aria-hidden="true"></span>
                    {stock.label}
                  </p>
                  <div className="product-card-footer">
                    <span className="product-price">{formatMoney(product.price)}</span>
                    <button type="button" className="court-card-btn" aria-label={`Voir le détail : ${product.name}`}>
                      Détails
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          {!loading && !error && visibleProducts.length === 0 && <div className="no-results">Aucun article dans cette catégorie pour le moment.</div>}
        </div>
      </section>

      {selected && (
        <div className="modal-overlay active" role="presentation" onClick={() => setSelected(null)}>
          <div className="modal product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fermer" onClick={() => setSelected(null)}>
              ×
            </button>
            <div className="product-modal-media">
              <img src={productImage(selected)} alt={selected.name} />
            </div>
            <div className="modal-body">
              <span className="badge badge-category">{CATEGORY_LABELS[selected.category]}</span>
              <h2 id="product-modal-title">{selected.name}</h2>
              <p>{selected.description}</p>
              <div className="modal-meta">
                <div className="modal-meta-item">
                  <span className="meta-label">Prix</span>
                  <span className="meta-value accent-text">{formatMoney(selected.price)}</span>
                </div>
                <div className="modal-meta-item">
                  <span className="meta-label">Disponibilité</span>
                  <span className={`meta-value stock-line stock-${stockStatus(selected.stock).tone}`}>
                    <span className="stock-dot" aria-hidden="true"></span>
                    {stockStatus(selected.stock).label}
                  </span>
                </div>
              </div>
              <p className="muted small">Pas de paiement en ligne : réservez l'article par message, puis payez et retirez-le à l'accueil du club.</p>
              <Link to={contactLink(selected)} className="btn btn-primary">
                {selected.stock > 0 ? "Réserver cet article →" : "Être prévenu du retour en stock →"}
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
