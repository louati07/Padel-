import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import type { Court } from "../models/court";
import { ApiError } from "../services/apiClient";
import { courtService } from "../services/courtService";
import { SURFACE_LABELS, formatMoney } from "../utils/format";

export default function HomePage() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    courtService
      .list(true)
      .then((data) => setCourts(data.slice(0, 3))) // 3 featured courts
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"));
  }, []);

  return (
    <>
      <section className="hero">
        <p className="section-label">Club de padel</p>
        <h1 className="hero-title">
          Réservez votre terrain <span>en 30 secondes</span>
        </h1>
        <p className="hero-text">
          Fini les réservations par téléphone et les doubles réservations : choisissez un terrain, un créneau, et le
          prix s'affiche avant de valider.
        </p>
        <div className="hero-actions">
          <Link to="/booking" className="btn btn-primary btn-lg">
            Réserver un terrain
          </Link>
          <Link to="/courts" className="btn btn-secondary btn-lg">
            Voir les terrains
          </Link>
        </div>
      </section>

      <section>
        <h2 className="section-title">
          Terrains <span>à la une</span>
        </h2>
        <ErrorMessage message={error} />
        <div className="card-grid">
          {courts.map((court) => (
            <article key={court.id} className="card court-card">
              <span className={`surface surface-${court.surface_type.toLowerCase()}`}>{SURFACE_LABELS[court.surface_type]}</span>
              <h3>{court.name}</h3>
              <p className="price">{formatMoney(court.hourly_rate)} / h</p>
              <Link to={`/booking?court=${court.id}`} className="btn btn-secondary btn-sm">
                Réserver
              </Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
