import { useEffect, useState, type FormEvent } from "react";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import IconButton from "../../components/IconButton";
import type { PromoCode, PromoStatusFilter } from "../../models/promoCode";
import { ApiError } from "../../services/apiClient";
import { promoService } from "../../services/promoService";

interface PromoForm {
  code: string;
  discount_percent: string;
  winner_email: string;
}

const EMPTY_FORM: PromoForm = { code: "", discount_percent: "", winner_email: "" };

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

export default function PromoCodesPage() {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [statusFilter, setStatusFilter] = useState<PromoStatusFilter | "">("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<PromoForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<PromoCode | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      promoService
        .list(statusFilter, search)
        .then((data) => {
          setPromos(data);
          setLoaded(true);
        })
        .catch((err: unknown) => setError(errorText(err)));
    }, 250);
    return () => clearTimeout(timer);
  }, [statusFilter, search]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    try {
      const created = await promoService.create({
        code: form.code,
        discount_percent: Number(form.discount_percent),
        winner_email: form.winner_email,
      });
      setPromos([created, ...promos]);
      setForm(EMPTY_FORM);
    } catch (err: unknown) {
      setFormError(errorText(err));
    }
  }

  async function toggleUsed(promo: PromoCode) {
    setError(null);
    try {
      const updated = await promoService.setUsed(promo.id, !promo.is_used);
      setPromos(promos.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    try {
      await promoService.remove(id);
      setPromos(promos.filter((p) => p.id !== id));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <h1 className="page-title">Codes promo</h1>
      <p className="page-subtitle">Un code ne sert qu'une fois, et uniquement avec l'e-mail du gagnant.</p>

      <form className="card form-grid form-compact" onSubmit={handleSubmit}>
        <h3 className="full">Nouveau code promo</h3>
        <label className="form-group">
          <span className="form-label">Code</span>
          <input className="form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required maxLength={50} />
        </label>
        <label className="form-group">
          <span className="form-label">Remise (%)</span>
          <input type="number" min="0.01" max="100" step="0.01" className="form-input" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} required />
        </label>
        <label className="form-group">
          <span className="form-label">E-mail du gagnant</span>
          <input type="email" className="form-input" value={form.winner_email} onChange={(e) => setForm({ ...form, winner_email: e.target.value })} required maxLength={150} />
        </label>
        <div className="full">
          <ErrorMessage message={formError} />
          <button type="submit" className="btn btn-primary">Ajouter</button>
        </div>
      </form>

      <div className="filters">
        <select
          className="form-input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value === "available" || e.target.value === "used" ? e.target.value : "")}
          aria-label="Filtrer par état"
        >
          <option value="">Tous</option>
          <option value="available">Disponibles</option>
          <option value="used">Utilisés</option>
        </select>
        <input className="form-input" placeholder="Rechercher (code ou e-mail)…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher un code" />
      </div>
      <ErrorMessage message={error} />

      <div className="table-wrapper card">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Remise</th>
              <th>Gagnant</th>
              <th>État</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {promos.map((promo) => (
              <tr key={promo.id}>
                <td><strong className="accent-text">{promo.code}</strong></td>
                <td>{promo.discount_percent} %</td>
                <td>{promo.winner_email}</td>
                <td>
                  <span className={promo.is_used ? "badge badge-used" : "badge badge-confirmed"}>{promo.is_used ? "Utilisé" : "Disponible"}</span>
                </td>
                <td>
                  <div className="icon-actions">
                    <IconButton
                      icon={promo.is_used ? "reply" : "check"}
                      label={promo.is_used ? `Rendre ${promo.code} de nouveau disponible` : `Marquer ${promo.code} comme utilisé`}
                      onClick={() => toggleUsed(promo)}
                    />
                    <IconButton icon="trash" tone="danger" label={`Supprimer le code ${promo.code}`} onClick={() => setToDelete(promo)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loaded && promos.length === 0 && <p className="empty-state">Aucun code promo.</p>}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer le code promo ?"
        message={toDelete ? `Le code ${toDelete.code} sera supprimé. Les réservations qui l'ont utilisé gardent leur prix.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
