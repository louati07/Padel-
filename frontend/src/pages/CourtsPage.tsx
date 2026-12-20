import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import { useScrollReveal } from "../hooks/useScrollReveal";
import type { Court, SurfaceType } from "../models/court";
import { ApiError } from "../services/apiClient";
import { courtService } from "../services/courtService";
import { SURFACE_DESCRIPTIONS, SURFACE_LABELS, courtImage, formatMoney } from "../utils/format";

const SURFACE_FILTERS: { value: SurfaceType | ""; label: string }[] = [
  { value: "", label: "Tous" },
  { value: "Indoor", label: "Intérieur" },
  { value: "Outdoor", label: "Extérieur" },
  { value: "Panoramic", label: "Panoramique" },
];

const MAX_BUDGET = 200;

export default function CourtsPage() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [surface, setSurface] = useState<SurfaceType | "">("");
  const [budget, setBudget] = useState(MAX_BUDGET);
  const [selected, setSelected] = useState<Court | null>(null); // court shown in the details window

  useEffect(() => {
    courtService
      .list(true) // GET /api/courts?active=true
      .then(setCourts)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"))
      .finally(() => setLoading(false));
  }, []);

  // Filters are applied in the browser: the list is small (a few courts)
  const visibleCourts = courts.filter(
    (court) => (surface === "" || court.surface_type === surface) && court.hourly_rate <= budget,
  );

  useScrollReveal([visibleCourts.length]);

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
          <div className="section-label">
            Catalogue
          </div>
          <h1 className="section-title">
            Découvrez nos <span>terrains</span>
          </h1>
          <p className="section-subtitle">
            Couverts, en plein air ou panoramiques : trouvez le terrain qui vous convient et réservez-le en ligne.
          </p>
        </div>
      </section>

      <section className="container">
        <div className="filter-bar">
          <div className="filter-group">
            <label>Type</label>
            <div className="filter-pills">
              {SURFACE_FILTERS.map((filter) => (
                <button
                  key={filter.label}
                  type="button"
                  className={surface === filter.value ? "filter-pill active" : "filter-pill"}
                  onClick={() => setSurface(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="budget">Budget max</label>
            <div className="filter-range">
              <input
                id="budget"
                type="range"
                min={30}
                max={MAX_BUDGET}
                step={10}
                value={budget}
                onChange={(event) => setBudget(Number(event.target.value))}
              />
              <span className="range-value">{budget} TND</span>
            </div>
          </div>
        </div>

        <ErrorMessage message={error} />
        {loading && <p className="muted">Chargement…</p>}

        <div className="courts-grid">
          {visibleCourts.map((court) => (
            <article key={court.id} className="court-card reveal" onClick={() => setSelected(court)}>
              <div className="court-card-image">
                <img src={courtImage(court)} alt={court.name} loading="lazy" />
                <span className={`badge badge-${court.surface_type.toLowerCase()}`}>{SURFACE_LABELS[court.surface_type]}</span>
              </div>
              <div className="court-card-body">
                <h3 className="court-card-title">{court.name}</h3>
                <p className="court-card-desc">{SURFACE_DESCRIPTIONS[court.surface_type]}</p>
                <div className="court-card-footer">
                  <div className="court-card-price">
                    <span className="amount">{court.hourly_rate}</span> <span className="unit">TND/h</span>
                  </div>
                  <button type="button" className="court-card-btn">
                    Voir le détail
                  </button>
                </div>
              </div>
            </article>
          ))}
          {!loading && !error && visibleCourts.length === 0 && (
            <div className="no-results">Aucun terrain ne correspond à ces filtres.</div>
          )}
        </div>
      </section>

      {selected && (
        <div className="modal-overlay active" role="presentation" onClick={() => setSelected(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="court-modal-title" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fermer" onClick={() => setSelected(null)}>
              ×
            </button>
            <img className="modal-image" src={courtImage(selected)} alt={selected.name} />
            <div className="modal-body">
              <h2 id="court-modal-title">{selected.name}</h2>
              <p>{SURFACE_DESCRIPTIONS[selected.surface_type]}</p>
              <div className="modal-meta">
                <div className="modal-meta-item">
                  <span className="meta-label">Type de terrain</span>
                  <span className="meta-value">{SURFACE_LABELS[selected.surface_type]}</span>
                </div>
                <div className="modal-meta-item">
                  <span className="meta-label">Tarif horaire</span>
                  <span className="meta-value">{formatMoney(selected.hourly_rate)}</span>
                </div>
                <div className="modal-meta-item">
                  <span className="meta-label">Statut</span>
                  <span className="meta-value">Ouvert à la réservation</span>
                </div>
                <div className="modal-meta-item">
                  <span className="meta-label">Exemple</span>
                  <span className="meta-value">1 h 30 = {formatMoney(selected.hourly_rate * 1.5)}</span>
                </div>
              </div>
              <Link to={`/booking?court=${selected.id}`} className="btn btn-primary">
                Réserver ce terrain →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
