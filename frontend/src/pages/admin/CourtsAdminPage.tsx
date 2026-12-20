import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import type { Court, CourtInput, SurfaceType } from "../../models/court";
import { ApiError } from "../../services/apiClient";
import { courtService } from "../../services/courtService";
import { SURFACE_LABELS, formatMoney } from "../../utils/format";

interface CourtForm {
  name: string;
  surface_type: SurfaceType;
  hourly_rate: string;
  is_active: boolean;
  image_url: string;
}

const EMPTY_FORM: CourtForm = { name: "", surface_type: "Indoor", hourly_rate: "", is_active: true, image_url: "" };
const SURFACES: SurfaceType[] = ["Indoor", "Outdoor", "Panoramic"];

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

export default function CourtsAdminPage() {
  const { admin } = useAuth();
  const canEdit = admin?.role === "SuperAdmin"; // a Receptionist only reads the list
  const [courts, setCourts] = useState<Court[]>([]);
  const [form, setForm] = useState<CourtForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null); // null = creation mode
  const [formError, setFormError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Court | null>(null);

  useEffect(() => {
    courtService.list().then(setCourts).catch((err: unknown) => setError(errorText(err)));
  }, []);

  function toInput(values: CourtForm): CourtInput {
    return {
      name: values.name.trim(),
      surface_type: values.surface_type,
      hourly_rate: Number(values.hourly_rate),
      is_active: values.is_active,
      image_url: values.image_url.trim() || null,
    };
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    try {
      if (editingId === null) {
        const created = await courtService.create(toInput(form));
        setCourts([...courts, created]);
      } else {
        const updated = await courtService.update(editingId, toInput(form));
        setCourts(courts.map((c) => (c.id === updated.id ? updated : c)));
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
    } catch (err: unknown) {
      setFormError(errorText(err));
    }
  }

  function startEdit(court: Court) {
    setEditingId(court.id);
    setFormError(null);
    setForm({
      name: court.name,
      surface_type: court.surface_type,
      hourly_rate: String(court.hourly_rate),
      is_active: court.is_active,
      image_url: court.image_url ?? "",
    });
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    setError(null);
    try {
      await courtService.remove(id);
      setCourts(courts.filter((c) => c.id !== id));
    } catch (err: unknown) {
      // 409: the court has reservations (FK ON DELETE RESTRICT)
      setError(err instanceof ApiError && err.status === 409 ? "Ce terrain a des réservations : désactivez-le plutôt que de le supprimer." : errorText(err));
    }
  }

  return (
    <>
      <h1 className="page-title">Terrains</h1>
      {!canEdit && <p className="page-subtitle">Lecture seule : seul le SuperAdmin peut ajouter, modifier ou supprimer un terrain.</p>}

      {canEdit && (
        <form className="card form-grid form-compact" onSubmit={handleSubmit}>
          <h3 className="full">{editingId === null ? "Nouveau terrain" : `Modifier le terrain #${editingId}`}</h3>
          <label className="form-group">
            <span className="form-label">Nom</span>
            <input className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={100} />
          </label>
          <label className="form-group">
            <span className="form-label">Surface</span>
            <select
              className="form-input"
              value={form.surface_type}
              onChange={(e) => setForm({ ...form, surface_type: SURFACES.find((s) => s === e.target.value) ?? "Indoor" })}
            >
              {SURFACES.map((s) => (
                <option key={s} value={s}>
                  {SURFACE_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Tarif horaire (TND)</span>
            <input type="number" min="0.01" step="0.01" className="form-input" value={form.hourly_rate} onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })} required />
          </label>
          <label className="form-group">
            <span className="form-label">URL de l'image (facultatif)</span>
            <input className="form-input" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} maxLength={255} />
          </label>
          <label className="form-check">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Ouvert à la réservation
          </label>
          <div className="full">
            <ErrorMessage message={formError} />
            <div className="actions">
              <button type="submit" className="btn btn-primary">
                {editingId === null ? "Ajouter" : "Enregistrer"}
              </button>
              {editingId !== null && (
                <button type="button" className="btn btn-secondary" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}>
                  Annuler
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      <ErrorMessage message={error} />
      <div className="table-wrapper card">
        <table className="admin-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Nom</th>
              <th>Surface</th>
              <th>Tarif</th>
              <th>État</th>
              {canEdit && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {courts.map((court) => (
              <tr key={court.id}>
                <td className="muted">{court.id}</td>
                <td><strong>{court.name}</strong></td>
                <td>{SURFACE_LABELS[court.surface_type]}</td>
                <td className="accent-text">{formatMoney(court.hourly_rate)} / h</td>
                <td>
                  <span className={court.is_active ? "badge badge-confirmed" : "badge badge-cancelled"}>{court.is_active ? "Actif" : "Inactif"}</span>
                </td>
                {canEdit && (
                  <td className="actions">
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => startEdit(court)}>Modifier</button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setToDelete(court)}>Supprimer</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer le terrain ?"
        message={toDelete ? `Le terrain « ${toDelete.name} » sera supprimé. Impossible s'il a déjà des réservations.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
