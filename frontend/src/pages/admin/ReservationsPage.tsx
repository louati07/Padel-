import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import ScoreBadge from "../../components/ScoreBadge";
import StatusBadge from "../../components/StatusBadge";
import type { Client } from "../../models/client";
import type { Court } from "../../models/court";
import type { ReservationDetail, ReservationStatus } from "../../models/reservation";
import { ApiError } from "../../services/apiClient";
import { clientService } from "../../services/clientService";
import { courtService } from "../../services/courtService";
import { reservationService } from "../../services/reservationService";
import { formatDate, formatHours, formatMoney, todayIso } from "../../utils/format";

interface Filters {
  status: ReservationStatus | "";
  court_id: string;
  date: string;
  q: string;
}

interface AddForm {
  client_id: string;
  court_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  promo_code: string;
  status: "Pending" | "Confirmed";
}

interface EditForm {
  court_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: ReservationStatus;
}

const EMPTY_ADD: AddForm = {
  client_id: "",
  court_id: "",
  booking_date: "",
  start_time: "",
  end_time: "",
  promo_code: "",
  status: "Pending",
};

const STATUS_OPTIONS: { value: ReservationStatus; label: string }[] = [
  { value: "Pending", label: "En attente" },
  { value: "Confirmed", label: "Confirmée" },
  { value: "Cancelled", label: "Annulée" },
  { value: "Completed", label: "Terminée" },
];

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

export default function ReservationsPage() {
  const { admin } = useAuth();
  const isSuperAdmin = admin?.role === "SuperAdmin"; // deleting is SuperAdmin only (a Receptionist cancels)
  const [reservations, setReservations] = useState<ReservationDetail[]>([]);
  const [courts, setCourts] = useState<Court[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [filters, setFilters] = useState<Filters>({ status: "", court_id: "", date: "", q: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState<AddForm>(EMPTY_ADD);
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [toDelete, setToDelete] = useState<ReservationDetail | null>(null);
  // Incremented after any change that can modify a client's history -> score badges reload
  const [scoreVersion, setScoreVersion] = useState(0);

  // Courts and clients for the <select> lists (loaded once)
  useEffect(() => {
    Promise.all([courtService.list(), clientService.list()])
      .then(([courtList, clientList]) => {
        setCourts(courtList);
        setClients(clientList);
      })
      .catch((err: unknown) => setError(errorText(err)));
  }, []);

  // Reservations: reloaded when a filter changes (small delay so we don't call the API on every key press)
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      reservationService
        .list({ ...filters, court_id: filters.court_id ? Number(filters.court_id) : "" })
        .then(setReservations)
        .catch((err: unknown) => setError(errorText(err)))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [filters]);

  /** Replaces one row in the local state (no page reload). */
  function replaceRow(updated: ReservationDetail) {
    setReservations((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
    setScoreVersion((v) => v + 1);
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    setAddError(null);
    try {
      const created = await reservationService.create({
        client_id: Number(addForm.client_id),
        court_id: Number(addForm.court_id),
        booking_date: addForm.booking_date,
        start_time: addForm.start_time,
        end_time: addForm.end_time,
        promo_code: addForm.promo_code.trim() || null,
        status: addForm.status,
      });
      setReservations((rows) => [created, ...rows]); // new row on top, immediately
      setAddForm(EMPTY_ADD);
      setShowAdd(false);
    } catch (err: unknown) {
      setAddError(errorText(err));
    }
  }

  function startEdit(row: ReservationDetail) {
    setEditingId(row.id);
    setEditError(null);
    setEditForm({
      court_id: String(row.court.id),
      booking_date: row.booking_date,
      start_time: row.start_time,
      end_time: row.end_time,
      status: row.status,
    });
  }

  async function handleEdit(event: FormEvent) {
    event.preventDefault();
    if (editingId === null || editForm === null) return;
    setEditError(null);
    try {
      const updated = await reservationService.update(editingId, { ...editForm, court_id: Number(editForm.court_id) });
      replaceRow(updated);
      setEditingId(null);
      setEditForm(null);
    } catch (err: unknown) {
      setEditError(errorText(err));
    }
  }

  async function changeStatus(row: ReservationDetail, status: "Confirmed" | "Cancelled" | "Completed") {
    setError(null);
    try {
      replaceRow(await reservationService.changeStatus(row.id, status));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    try {
      await reservationService.remove(id);
      setReservations((rows) => rows.filter((row) => row.id !== id));
      setScoreVersion((v) => v + 1);
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Réservations</h1>
          <p className="page-subtitle">Le badge « Priorité » aide à décider quelles réservations en attente confirmer d'abord.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>
          {showAdd ? "Fermer" : "+ Nouvelle réservation"}
        </button>
      </div>

      {showAdd && (
        <form className="card form-grid form-compact" onSubmit={handleAdd}>
          <h3 className="full">Nouvelle réservation</h3>
          <label className="form-group">
            <span className="form-label">Client</span>
            <select className="form-input" value={addForm.client_id} onChange={(e) => setAddForm({ ...addForm, client_id: e.target.value })} required>
              <option value="">— Choisir —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name} ({c.email})
                </option>
              ))}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Terrain</span>
            <select className="form-input" value={addForm.court_id} onChange={(e) => setAddForm({ ...addForm, court_id: e.target.value })} required>
              <option value="">— Choisir —</option>
              {courts.filter((c) => c.is_active).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Date</span>
            <input type="date" min={todayIso()} className="form-input" value={addForm.booking_date} onChange={(e) => setAddForm({ ...addForm, booking_date: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">Début</span>
            <input type="time" className="form-input" value={addForm.start_time} onChange={(e) => setAddForm({ ...addForm, start_time: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">Fin</span>
            <input type="time" className="form-input" value={addForm.end_time} onChange={(e) => setAddForm({ ...addForm, end_time: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">Code promo</span>
            <input className="form-input" value={addForm.promo_code} onChange={(e) => setAddForm({ ...addForm, promo_code: e.target.value })} />
          </label>
          <label className="form-group">
            <span className="form-label">Statut</span>
            <select className="form-input" value={addForm.status} onChange={(e) => setAddForm({ ...addForm, status: e.target.value === "Confirmed" ? "Confirmed" : "Pending" })}>
              <option value="Pending">En attente</option>
              <option value="Confirmed">Confirmée</option>
            </select>
          </label>
          <div className="full">
            <ErrorMessage message={addError} />
            <button type="submit" className="btn btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {editForm && editingId !== null && (
        <form className="card form-grid form-compact" onSubmit={handleEdit}>
          <h3 className="full">Modifier la réservation #{editingId}</h3>
          <label className="form-group">
            <span className="form-label">Terrain</span>
            <select className="form-input" value={editForm.court_id} onChange={(e) => setEditForm({ ...editForm, court_id: e.target.value })}>
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Date</span>
            <input type="date" className="form-input" value={editForm.booking_date} onChange={(e) => setEditForm({ ...editForm, booking_date: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">Début</span>
            <input type="time" className="form-input" value={editForm.start_time} onChange={(e) => setEditForm({ ...editForm, start_time: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">Fin</span>
            <input type="time" className="form-input" value={editForm.end_time} onChange={(e) => setEditForm({ ...editForm, end_time: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">Statut</span>
            <select
              className="form-input"
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: STATUS_OPTIONS.find((o) => o.value === e.target.value)?.value ?? editForm.status })}
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <div className="full">
            <ErrorMessage message={editError} />
            <div className="actions">
              <button type="submit" className="btn btn-primary">
                Enregistrer
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingId(null)}>
                Annuler
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="filters">
        <select
          className="form-input"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: STATUS_OPTIONS.find((o) => o.value === e.target.value)?.value ?? "" })}
          aria-label="Filtrer par statut"
        >
          <option value="">Tous les statuts</option>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select className="form-input" value={filters.court_id} onChange={(e) => setFilters({ ...filters, court_id: e.target.value })} aria-label="Filtrer par terrain">
          <option value="">Tous les terrains</option>
          {courts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input type="date" className="form-input" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} aria-label="Filtrer par date" />
        <input className="form-input" placeholder="Rechercher un client…" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} aria-label="Rechercher" />
      </div>

      <ErrorMessage message={error} />

      <div className="table-wrapper card">
        <table className="admin-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Client</th>
              <th>Terrain</th>
              <th>Date</th>
              <th>Horaire</th>
              <th>Durée</th>
              <th>Prix</th>
              <th>Statut</th>
              <th>Priorité</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {reservations.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link to={`/admin/reservations/${r.id}`} title="Voir le détail">
                    #{r.id}
                  </Link>
                </td>
                <td>
                  <strong>
                    {r.client.first_name} {r.client.last_name}
                  </strong>
                  <div className="muted small">{r.client.email}</div>
                </td>
                <td>{r.court.name}</td>
                <td>{formatDate(r.booking_date)}</td>
                <td>
                  {r.start_time} – {r.end_time}
                </td>
                <td>{formatHours(r.duration_hours)}</td>
                <td className="accent-text">
                  {formatMoney(r.total_price)}
                  {r.promo_code && <div className="muted small">{r.promo_code}</div>}
                </td>
                <td>
                  <StatusBadge status={r.status} />
                </td>
                <td>{r.status === "Pending" ? <ScoreBadge reservationId={r.id} refreshKey={scoreVersion} /> : <span className="muted">—</span>}</td>
                <td className="actions">
                  {r.status === "Pending" && (
                    <button type="button" className="btn btn-sm btn-success" onClick={() => changeStatus(r, "Confirmed")}>
                      Confirmer
                    </button>
                  )}
                  {r.status === "Confirmed" && (
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => changeStatus(r, "Completed")}>
                      Terminer
                    </button>
                  )}
                  {(r.status === "Pending" || r.status === "Confirmed") && (
                    <button type="button" className="btn btn-sm btn-warning" onClick={() => changeStatus(r, "Cancelled")}>
                      Annuler
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => startEdit(r)}>
                    Modifier
                  </button>
                  {isSuperAdmin && (
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setToDelete(r)}>
                      Supprimer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && reservations.length === 0 && <p className="empty-state">Aucune réservation.</p>}
        {loading && <p className="empty-state">Chargement…</p>}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer la réservation ?"
        message={toDelete ? `La réservation #${toDelete.id} de ${toDelete.client.first_name} ${toDelete.client.last_name} sera définitivement supprimée.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
