import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../auth/AuthContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import { ROLE_LABELS, type Admin, type AdminCreate, type AdminRole } from "../../models/admin";
import { ApiError } from "../../services/apiClient";
import { adminService } from "../../services/adminService";
import { formatDate } from "../../utils/format";

const EMPTY_FORM: AdminCreate = { username: "", password: "", role: "Receptionist" };

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

/** Staff accounts (SuperAdmin only): create, change role, enable/disable, delete. */
export default function StaffPage() {
  const { admin: me } = useAuth();
  const [accounts, setAccounts] = useState<Admin[]>([]);
  const [form, setForm] = useState<AdminCreate>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Admin | null>(null);

  useEffect(() => {
    adminService
      .list()
      .then(setAccounts)
      .catch((err: unknown) => setError(errorText(err)));
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    try {
      const created = await adminService.create(form);
      setAccounts([...accounts, created]);
      setForm(EMPTY_FORM);
    } catch (err: unknown) {
      setFormError(errorText(err));
    }
  }

  async function update(account: Admin, changes: { role?: AdminRole; is_active?: boolean }) {
    setError(null);
    try {
      const updated = await adminService.update(account.id, {
        role: changes.role ?? account.role,
        is_active: changes.is_active ?? account.is_active,
        password: null, // keep the password
      });
      setAccounts(accounts.map((a) => (a.id === updated.id ? updated : a)));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    try {
      await adminService.remove(id);
      setAccounts(accounts.filter((a) => a.id !== id));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <h1 className="page-title">
        Comptes <span>staff</span>
      </h1>
      <p className="page-subtitle">
        Le réceptionniste gère les réservations, les clients et les messages ; le SuperAdmin gère aussi les terrains, les
        codes promo et les comptes.
      </p>

      <form className="card form-grid form-compact" onSubmit={handleCreate}>
        <h3 className="full">Nouveau compte</h3>
        <label className="form-group">
          <span className="form-label">Identifiant</span>
          <input
            className="form-input"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            required
            minLength={3}
            maxLength={50}
            pattern="[A-Za-z0-9._\-]+"
            title="Lettres, chiffres, point, tiret ou tiret bas"
            autoComplete="off"
          />
        </label>
        <label className="form-group">
          <span className="form-label">Mot de passe (8 caractères min.)</span>
          <input
            className="form-input"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        <label className="form-group">
          <span className="form-label">Rôle</span>
          <select className="form-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AdminRole })}>
            <option value="Receptionist">Réceptionniste</option>
            <option value="SuperAdmin">SuperAdmin</option>
          </select>
        </label>
        <div className="full">
          <ErrorMessage message={formError} />
          <button type="submit" className="btn btn-primary">
            Créer le compte
          </button>
        </div>
      </form>

      <ErrorMessage message={error} />
      <div className="card table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Identifiant</th>
              <th>Rôle</th>
              <th>État</th>
              <th>Créé le</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => {
              const isMe = account.id === me?.id;
              return (
                <tr key={account.id}>
                  <td className="muted">{account.id}</td>
                  <td>
                    <strong>{account.username}</strong>
                    {isMe && <span className="muted small"> (vous)</span>}
                  </td>
                  <td>{ROLE_LABELS[account.role]}</td>
                  <td>
                    <span className={account.is_active ? "badge badge-active" : "badge badge-inactive"}>
                      {account.is_active ? "Actif" : "Désactivé"}
                    </span>
                  </td>
                  <td>{formatDate(account.created_at)}</td>
                  <td className="actions">
                    {/* You cannot change your own role, disable or delete yourself (the API refuses too) */}
                    {!isMe && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => update(account, { role: account.role === "SuperAdmin" ? "Receptionist" : "SuperAdmin" })}
                        >
                          {account.role === "SuperAdmin" ? "Passer réceptionniste" : "Passer SuperAdmin"}
                        </button>
                        <button
                          type="button"
                          className={account.is_active ? "btn btn-sm btn-warning" : "btn btn-sm btn-success"}
                          onClick={() => update(account, { is_active: !account.is_active })}
                        >
                          {account.is_active ? "Désactiver" : "Réactiver"}
                        </button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => setToDelete(account)}>
                          Supprimer
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce compte ?"
        message={`Le compte ${toDelete?.username ?? ""} ne pourra plus se connecter.`}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
