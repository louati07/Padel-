import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import type { Court } from "../models/court";
import { ApiError } from "../services/apiClient";
import { courtService } from "../services/courtService";
import { SURFACE_LABELS, formatMoney } from "../utils/format";

export default function CourtsPage() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    courtService
      .list(true) // GET /api/courts?active=true
      .then(setCourts)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <h1 className="page-title">Nos terrains</h1>
      <p className="page-subtitle">Tous les terrains actuellement ouverts à la réservation.</p>
      <ErrorMessage message={error} />
      {loading && <p className="muted">Chargement…</p>}
      <div className="card-grid">
        {courts.map((court) => (
          <article key={court.id} className="card court-card">
            {court.image_url ? (
              <img className="court-image" src={court.image_url} alt={court.name} />
            ) : (
              <div className={`court-image placeholder surface-bg-${court.surface_type.toLowerCase()}`} aria-hidden="true" />
            )}
            <span className={`surface surface-${court.surface_type.toLowerCase()}`}>{SURFACE_LABELS[court.surface_type]}</span>
            <h3>{court.name}</h3>
            <p className="price">{formatMoney(court.hourly_rate)} / h</p>
            <Link to={`/booking?court=${court.id}`} className="btn btn-primary btn-sm">
              Réserver
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}
