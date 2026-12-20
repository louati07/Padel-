import { useEffect, useState } from "react";
import type { TopClient } from "../models/stats";
import { ApiError } from "../services/apiClient";
import { statsService } from "../services/statsService";
import { formatDate, formatHours, formatMoney } from "../utils/format";
import ErrorMessage from "./ErrorMessage";
import Icon from "./Icon";
import IconButton from "./IconButton";

/** "Ahmed BEN ALI" -> "AB" (shown in the round avatar). */
function initials(client: TopClient): string {
  return `${client.first_name.charAt(0)}${client.last_name.charAt(0)}`.toUpperCase();
}

/**
 * Dashboard card: the clients who come most often (confirmed or completed reservations).
 * The top 3 get a gold, silver or bronze rank; the bar compares each client to the first one.
 */
export default function TopClientsCard() {
  const [ranking, setRanking] = useState<TopClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    statsService
      .topClients(5)
      .then(setRanking)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"))
      .finally(() => setLoading(false));
  }, []);

  const maxVisits = Math.max(1, ...ranking.map((client) => client.visits));

  return (
    <section className="card top-clients" aria-labelledby="top-clients-title">
      <div className="top-clients-header">
        <h3 id="top-clients-title" className="card-title-sm">
          <Icon name="crown" /> Top fans — les clients les plus fidèles
        </h3>
        <span className="muted small">Réservations confirmées ou terminées</span>
      </div>
      <ErrorMessage message={error} />
      {loading && <p className="muted small">Chargement…</p>}
      {!loading && !error && ranking.length === 0 && <p className="empty-state">Aucune réservation confirmée pour l'instant.</p>}

      <ol className="leaderboard">
        {ranking.map((client, index) => (
          <li key={client.client_id} className={`leader-row rank-${index + 1}`}>
            <span className="leader-rank" aria-label={`Rang ${index + 1}`}>
              {index + 1}
            </span>
            <span className="leader-avatar" aria-hidden="true">
              {initials(client)}
            </span>
            <div className="leader-body">
              <div className="leader-name">
                <strong>
                  {client.first_name} {client.last_name}
                </strong>
                {index === 0 && <span className="badge badge-top-fan">Top fan</span>}
                <div className="muted small">
                  {client.phone || client.email} · dernier créneau le {formatDate(client.last_booking_date)}
                </div>
              </div>
              <div className="leader-visits">
                <div className="leader-bar" aria-hidden="true">
                  <span style={{ width: `${(client.visits / maxVisits) * 100}%` }} />
                </div>
                <span>
                  <strong>{client.visits}</strong> venue{client.visits > 1 ? "s" : ""}
                </span>
              </div>
              <dl className="leader-stats">
                <div>
                  <dt>Temps de jeu</dt>
                  <dd>{formatHours(client.hours_played)}</dd>
                </div>
                <div>
                  <dt>Dépensé</dt>
                  <dd className="accent-text">{formatMoney(client.total_spent)}</dd>
                </div>
              </dl>
            </div>
            <IconButton icon="calendar" label={`Voir les réservations de ${client.first_name} ${client.last_name}`} to={`/admin/reservations?q=${encodeURIComponent(client.email)}`} />
          </li>
        ))}
      </ol>
    </section>
  );
}
