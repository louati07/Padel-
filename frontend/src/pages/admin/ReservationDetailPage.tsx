import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import ScoreBadge from "../../components/ScoreBadge";
import StatusBadge from "../../components/StatusBadge";
import type { ReservationDetail } from "../../models/reservation";
import { ApiError } from "../../services/apiClient";
import { reservationService } from "../../services/reservationService";
import { SURFACE_LABELS, formatDate, formatDateTime, formatHours, formatMoney } from "../../utils/format";

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

/** One reservation with all its details and the status actions (/admin/reservations/:id). */
export default function ReservationDetailPage() {
  const { admin } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askDelete, setAskDelete] = useState(false);
  const [scoreVersion, setScoreVersion] = useState(0);

  useEffect(() => {
    reservationService
      .get(Number(id))
      .then(setReservation)
      .catch((err: unknown) => setError(errorText(err)));
  }, [id]);

  async function changeStatus(status: "Confirmed" | "Cancelled" | "Completed") {
    if (!reservation) return;
    setError(null);
    try {
      setReservation(await reservationService.changeStatus(reservation.id, status));
      setScoreVersion(scoreVersion + 1);
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  async function confirmDelete() {
    if (!reservation) return;
    setAskDelete(false);
    try {
      await reservationService.remove(reservation.id);
      navigate("/admin/reservations");
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <Link to="/admin/reservations" className="small">
            ← Retour aux réservations
          </Link>
          <h1 className="page-title">
            Réservation <span>#{id}</span>
          </h1>
        </div>
        {reservation && <StatusBadge status={reservation.status} />}
      </div>
      <ErrorMessage message={error} />

      {reservation && (
        <>
          <div className="dashboard-grid">
            <div className="card">
              <h3 className="card-title-sm">Client</h3>
              <div className="detail-item">
                <span className="detail-label">Nom</span>
                <span className="detail-value">
                  {reservation.client.first_name} {reservation.client.last_name}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">E-mail</span>
                <a className="detail-value" href={`mailto:${reservation.client.email}`}>
                  {reservation.client.email}
                </a>
              </div>
              <div className="detail-item">
                <span className="detail-label">Téléphone</span>
                <span className="detail-value">{reservation.client.phone || "—"}</span>
              </div>
            </div>

            <div className="card">
              <h3 className="card-title-sm">Créneau</h3>
              <div className="detail-item">
                <span className="detail-label">Terrain</span>
                <span className="detail-value">
                  {reservation.court.name} ({SURFACE_LABELS[reservation.court.surface_type]})
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Date</span>
                <span className="detail-value">{formatDate(reservation.booking_date)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Horaire</span>
                <span className="detail-value">
                  {reservation.start_time} – {reservation.end_time} ({formatHours(reservation.duration_hours)})
                </span>
              </div>
            </div>

            <div className="card">
              <h3 className="card-title-sm">Paiement</h3>
              <div className="detail-item">
                <span className="detail-label">Code promo</span>
                <span className="detail-value">{reservation.promo_code ?? "Aucun"}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Total</span>
                <span className="detail-value accent-text">{formatMoney(reservation.total_price)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Créée le</span>
                <span className="detail-value">{formatDateTime(reservation.created_at)}</span>
              </div>
            </div>
          </div>

          {reservation.status === "Pending" && (
            <div className="card">
              <h3 className="card-title-sm">Priorité (service de scoring)</h3>
              <ScoreBadge reservationId={reservation.id} refreshKey={scoreVersion} />
            </div>
          )}

          <div className="actions">
            {reservation.status === "Pending" && (
              <button type="button" className="btn btn-success" onClick={() => changeStatus("Confirmed")}>
                Confirmer
              </button>
            )}
            {reservation.status === "Confirmed" && (
              <button type="button" className="btn btn-secondary" onClick={() => changeStatus("Completed")}>
                Terminer
              </button>
            )}
            {(reservation.status === "Pending" || reservation.status === "Confirmed") && (
              <button type="button" className="btn btn-warning" onClick={() => changeStatus("Cancelled")}>
                Annuler
              </button>
            )}
            {admin?.role === "SuperAdmin" && (
              <button type="button" className="btn btn-danger" onClick={() => setAskDelete(true)}>
                Supprimer
              </button>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={askDelete}
        title="Supprimer la réservation ?"
        message={`La réservation #${id} sera définitivement supprimée.`}
        onConfirm={confirmDelete}
        onCancel={() => setAskDelete(false)}
      />
    </>
  );
}
