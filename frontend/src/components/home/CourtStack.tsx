import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import type { Court, SurfaceType } from "../../models/court";
import { SURFACE_DESCRIPTIONS, SURFACE_LABELS, courtImage } from "../../utils/format";

const SURFACES: SurfaceType[] = ["Indoor", "Panoramic", "Outdoor"];

/** One court of each type, as large photo cards that slide over each other while scrolling. */
export default function CourtStack({ courts }: { courts: Court[] }) {
  const featured = SURFACES.map((surface) => courts.find((court) => court.surface_type === surface)).filter((court) => court !== undefined);

  return (
    <section className="court-stack">
      <div className="container court-stack-head">
        <h2 className="home-title">Choisissez votre ambiance</h2>
        <Link to="/courts" className="home-link">
          Voir tous les terrains
        </Link>
      </div>
      <div className="container">
        {featured.map((court, index) => (
          <article key={court.id} className="stack-card" style={{ "--i": index } as CSSProperties}>
            <img src={courtImage(court)} alt="" loading="lazy" />
            <div className="stack-card-text">
              <p className="stack-card-type">{SURFACE_LABELS[court.surface_type]}</p>
              <h3>{court.name}</h3>
              <p>{SURFACE_DESCRIPTIONS[court.surface_type]}</p>
            </div>
            <div className="stack-card-action">
              <p className="stack-card-rate">
                {court.hourly_rate} <span>TND / heure</span>
              </p>
              <Link to={`/booking?court=${court.id}`} className="btn btn-primary" aria-label={`Réserver ${court.name}`}>
                Réserver
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
