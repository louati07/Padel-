import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import IconButton from "../../components/IconButton";
import Modal from "../../components/Modal";
import type { Court, CourtInput, SurfaceType } from "../../models/court";
import { ApiError } from "../../services/apiClient";
import { courtService } from "../../services/courtService";
import { SURFACE_DESCRIPTIONS, SURFACE_LABELS, courtImage } from "../../utils/format";

interface CourtForm {
  name: string;
  surface_type: SurfaceType;
  hourly_rate: string;
  is_active: boolean;
  image_url: string;
}

type StateFilter = "" | "open" | "closed";

const EMPTY_FORM: CourtForm = { name: "", surface_type: "Indoor", hourly_rate: "", is_active: true, image_url: "" };
const SURFACES: SurfaceType[] = ["Indoor", "Outdoor", "Panoramic"];

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

/** Staff courts page: the same photo cards as the public catalogue, with the management actions. */
export default function CourtsAdminPage() {
  const { admin } = useAuth();
  const canEdit = admin?.role === "SuperAdmin"; // a Receptionist only looks at the courts
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [surface, setSurface] = useState<SurfaceType | "">("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("");

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CourtForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null); // null = creation
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Court | null>(null);

  useEffect(() => {
    courtService
      .list()
      .then(setCourts)
      .catch((err: unknown) => setError(errorText(err)))
      .finally(() => setLoading(false));
  }, []);

  const openCount = courts.filter((c) => c.is_active).length;
  const visibleCourts = courts.filter(
    (court) =>
      (surface === "" || court.surface_type === surface) &&
      (stateFilter === "" || (stateFilter === "open" ? court.is_active : !court.is_active)),
  );

  function replaceCourt(updated: Court) {
    setCourts((list) => list.map((c) => (c.id === updated.id ? updated : c)));
  }

  function toInput(values: CourtForm): CourtInput {
    return {
      name: values.name.trim(),
      surface_type: values.surface_type,
      hourly_rate: Number(values.hourly_rate),
      is_active: values.is_active,
      image_url: values.image_url.trim() || null,
    };
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(court: Court) {
    setEditingId(court.id);
    setForm({
      name: court.name,
      surface_type: court.surface_type,
      hourly_rate: String(court.hourly_rate),
      is_active: court.is_active,
      image_url: court.image_url ?? "",
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    try {
      if (editingId === null) {
        const created = await courtService.create(toInput(form));
        setCourts((list) => [...list, created]);
      } else {
        replaceCourt(await courtService.update(editingId, toInput(form)));
      }
      setFormOpen(false);
    } catch (err: unknown) {
      setFormError(errorText(err));
    }
  }

  /** Opens or closes the court to booking (PUT sends every field, only is_active changes). */
  async function toggleOpen(court: Court) {
    setError(null);
    try {
      const { name, surface_type, hourly_rate, image_url } = court;
      replaceCourt(await courtService.update(court.id, { name, surface_type, hourly_rate, image_url, is_active: !court.is_active }));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    setError(null);
    try {
      await courtService.remove(id);
      setCourts((list) => list.filter((c) => c.id !== id));
    } catch (err: unknown) {
      // 409: the court has reservations (FK ON DELETE RESTRICT)
      setError(err instanceof ApiError && err.status === 409 ? "Ce terrain a des réservations : fermez-le plutôt que de le supprimer." : errorText(err));
    }
  }

  const preview = courtImage({ image_url: form.image_url.trim() || null, surface_type: form.surface_type });

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Ter<span>rains</span>
          </h1>
          <p className="page-subtitle">
            {courts.length} terrain(s) · {openCount} ouvert(s) à la réservation
            {!canEdit && " — lecture seule : seul le SuperAdmin peut modifier un terrain."}
          </p>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Nouveau terrain
          </button>
        )}
      </div>

      <div className="filter-bar admin-filter-bar">
        <div className="filter-group">
          <span className="filter-label" id="surface-filter">
            Type
          </span>
          <div className="filter-pills" role="group" aria-labelledby="surface-filter">
            {(["", ...SURFACES] as const).map((value) => (
              <button
                key={value || "all"}
                type="button"
                className={surface === value ? "filter-pill active" : "filter-pill"}
                aria-pressed={surface === value}
                onClick={() => setSurface(value)}
              >
                {value === "" ? "Tous" : SURFACE_LABELS[value]}
              </button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-label" id="state-filter">
            État
          </span>
          <div className="filter-pills" role="group" aria-labelledby="state-filter">
            {([
              ["", "Tous"],
              ["open", "Ouverts"],
              ["closed", "Fermés"],
            ] as const).map(([value, label]) => (
              <button
                key={label}
                type="button"
                className={stateFilter === value ? "filter-pill active" : "filter-pill"}
                aria-pressed={stateFilter === value}
                onClick={() => setStateFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ErrorMessage message={error} />
      {loading && <p className="muted">Chargement…</p>}

      <div className="courts-grid admin-courts-grid">
        {visibleCourts.map((court) => (
          <article key={court.id} className={court.is_active ? "court-card admin-court-card" : "court-card admin-court-card closed"}>
            <div className="court-card-image">
              <img src={courtImage(court)} alt={court.name} loading="lazy" />
              <span className={`badge badge-${court.surface_type.toLowerCase()}`}>{SURFACE_LABELS[court.surface_type]}</span>
              <span className={court.is_active ? "badge badge-state badge-active" : "badge badge-state badge-inactive"}>
                {court.is_active ? "Ouvert" : "Fermé"}
              </span>
            </div>
            <div className="court-card-body">
              <h3 className="court-card-title">{court.name}</h3>
              <p className="court-card-desc">{SURFACE_DESCRIPTIONS[court.surface_type]}</p>
              <div className="court-card-footer">
                <div className="court-card-price">
                  <span className="amount">{court.hourly_rate}</span> <span className="unit">TND/h</span>
                </div>
                <div className="icon-actions">
                  <IconButton icon="calendar" label={`Voir les réservations de ${court.name}`} to={`/admin/reservations?court=${court.id}`} />
                  {canEdit && (
                    <>
                      <IconButton icon="pencil" label={`Modifier ${court.name}`} onClick={() => openEdit(court)} />
                      <IconButton
                        icon="power"
                        tone={court.is_active ? "warning" : "success"}
                        label={court.is_active ? `Fermer ${court.name} à la réservation` : `Ouvrir ${court.name} à la réservation`}
                        onClick={() => toggleOpen(court)}
                      />
                      <IconButton icon="trash" tone="danger" label={`Supprimer ${court.name}`} onClick={() => setToDelete(court)} />
                    </>
                  )}
                </div>
              </div>
            </div>
          </article>
        ))}
        {!loading && !error && visibleCourts.length === 0 && <div className="no-results">Aucun terrain ne correspond à ces filtres.</div>}
      </div>

      {formOpen && (
        <Modal title={editingId === null ? "Nouveau terrain" : `Modifier ${form.name || "le terrain"}`} onClose={() => setFormOpen(false)}>
          <form className="form-grid" onSubmit={handleSubmit}>
            <img src={preview} alt="Aperçu de la photo" className="full court-form-preview" />
            <label className="form-group full">
              <span className="form-label">Nom</span>
              <input className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={100} />
            </label>
            <label className="form-group">
              <span className="form-label">Type de terrain</span>
              <select className="form-input" value={form.surface_type} onChange={(e) => setForm({ ...form, surface_type: SURFACES.find((s) => s === e.target.value) ?? "Indoor" })}>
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
            <label className="form-group full">
              <span className="form-label">Adresse de la photo (facultatif)</span>
              <input className="form-input" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} maxLength={255} placeholder="https://…" />
              <span className="form-hint">Vide = photo par défaut du type de terrain.</span>
            </label>
            <label className="form-check full">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Ouvert à la réservation
            </label>
            <div className="full">
              <ErrorMessage message={formError} />
              <div className="dialog-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingId === null ? "Ajouter le terrain" : "Enregistrer"}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer le terrain ?"
        message={toDelete ? `Le terrain « ${toDelete.name} » sera supprimé. Impossible s'il a déjà des réservations : fermez-le plutôt.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
