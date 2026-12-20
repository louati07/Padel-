import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorMessage from "../../components/ErrorMessage";
import IconButton from "../../components/IconButton";
import StatusBadge from "../../components/StatusBadge";
import TopClientsCard from "../../components/TopClientsCard";
import type { ReservationDetail } from "../../models/reservation";
import type { DashboardStats } from "../../models/stats";
import { ApiError } from "../../services/apiClient";
import { reservationService } from "../../services/reservationService";
import { statsService } from "../../services/statsService";
import { STATUS_LABELS, formatDate, formatHours, formatMoney, todayIso } from "../../utils/format";

// Colour of each status in the month breakdown (same colours as the badges)
const STATUS_COLORS: Record<string, string> = {
  Pending: "var(--warning)",
  Confirmed: "var(--success)",
  Cancelled: "var(--error)",
  Completed: "var(--accent-2)",
};

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [today, setToday] = useState<ReservationDetail[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    statsService
      .dashboard()
      .then(setStats)
      .catch((err: unknown) => setError(errorText(err)));
    // Today's schedule = the reservation list filtered on today's date, sorted by start time
    reservationService
      .list({ date: todayIso() })
      .then((list) => setToday([...list].sort((a, b) => a.start_time.localeCompare(b.start_time))))
      .catch((err: unknown) => setError(errorText(err)));
  }, []);

  // Tallest bar = 100 % of the height (at least 1 to avoid a division by zero)
  const maxCount = stats ? Math.max(1, ...stats.last_7_days.map((day) => day.count)) : 1;
  const monthTotal = stats ? Object.values(stats.month_by_status).reduce((sum, n) => sum + n, 0) : 0;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Tableau de <span>bord</span>
          </h1>
          <p className="muted small">{formatDate(todayIso())}</p>
        </div>
        <Link to="/admin/reservations" className="btn btn-primary">
          Gérer les réservations
        </Link>
      </div>
      <ErrorMessage message={error} />
      {stats && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Réservations aujourd'hui</span>
              <span className="kpi-value accent">{stats.total_today}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Confirmées aujourd'hui</span>
              <span className="kpi-value success">{stats.confirmed_today}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">En attente aujourd'hui</span>
              <span className="kpi-value warning">{stats.pending_today}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Chiffre d'affaires du jour</span>
              <span className="kpi-value">{formatMoney(stats.revenue_today)}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Chiffre d'affaires du mois</span>
              <span className="kpi-value purple">{formatMoney(stats.revenue_month)}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Clients</span>
              <span className="kpi-value info">{stats.total_clients}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Terrains actifs</span>
              <span className="kpi-value info">{stats.active_courts}</span>
            </div>
          </div>

          <div className="dashboard-grid">
            <div className="card">
              <h3 className="card-title-sm">Réservations des 7 derniers jours</h3>
              <div className="bar-chart">
                {stats.last_7_days.map((day) => (
                  <div key={day.date} className="bar-column">
                    <span className="bar-count">{day.count}</span>
                    <div className="bar" style={{ height: `${(day.count / maxCount) * 100}%` }} />
                    <span className="bar-label">{formatDate(day.date).slice(0, 5)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <h3 className="card-title-sm">Répartition du mois ({monthTotal} réservations)</h3>
              {Object.entries(stats.month_by_status).map(([status, count]) => (
                <div key={status} className="status-row">
                  <span className="status-dot" style={{ background: STATUS_COLORS[status] }}></span>
                  {STATUS_LABELS[status]}
                  <strong>{count}</strong>
                </div>
              ))}
              <p className="muted small" style={{ marginTop: 12 }}>
                Le chiffre d'affaires compte uniquement les réservations confirmées ou terminées.
              </p>
            </div>
          </div>
        </>
      )}

      <TopClientsCard />

      <div className="card table-wrapper">
        <div style={{ padding: "18px 18px 0" }}>
          <h3 className="card-title-sm">Planning du jour</h3>
        </div>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Horaire</th>
              <th>Terrain</th>
              <th>Client</th>
              <th>Durée</th>
              <th>Prix</th>
              <th>Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {today.map((r) => (
              <tr key={r.id}>
                <td className="nowrap">
                  {r.start_time} – {r.end_time}
                </td>
                <td>{r.court.name}</td>
                <td>
                  {r.client.first_name} {r.client.last_name}
                </td>
                <td>{formatHours(r.duration_hours)}</td>
                <td className="accent-text nowrap">{formatMoney(r.total_price)}</td>
                <td>
                  <StatusBadge status={r.status} />
                </td>
                <td>
                  <IconButton icon="eye" label={`Voir le détail de la réservation #${r.id}`} to={`/admin/reservations/${r.id}`} />
                </td>
              </tr>
            ))}
            {today.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-state">
                  Aucune réservation aujourd'hui.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="muted small" style={{ padding: "10px 18px" }}>
          {today.length} réservation(s) aujourd'hui
        </p>
      </div>
    </>
  );
}
