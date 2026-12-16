import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorMessage from "../../components/ErrorMessage";
import type { DashboardStats } from "../../models/stats";
import { ApiError } from "../../services/apiClient";
import { statsService } from "../../services/statsService";
import { formatDate, formatMoney } from "../../utils/format";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    statsService
      .dashboard()
      .then(setStats)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"));
  }, []);

  // Tallest bar = 100 % of the height (at least 1 to avoid a division by zero)
  const maxCount = stats ? Math.max(1, ...stats.last_7_days.map((day) => day.count)) : 1;

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Tableau de bord</h1>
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
              <span className="kpi-value">{formatMoney(stats.revenue_month)}</span>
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

          <div className="card">
            <h3>Réservations des 7 derniers jours</h3>
            <p className="muted small">Le chiffre d'affaires compte uniquement les réservations confirmées ou terminées.</p>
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
        </>
      )}
    </>
  );
}
