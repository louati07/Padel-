import { useEffect, useState, type FormEvent } from "react";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import IconButton from "../../components/IconButton";
import type { Client, ClientInput } from "../../models/client";
import { ApiError } from "../../services/apiClient";
import { clientService } from "../../services/clientService";
import { formatDate } from "../../utils/format";

const EMPTY_FORM: ClientInput = { first_name: "", last_name: "", email: "", phone: "" };

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<ClientInput>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Client | null>(null);
  const [loaded, setLoaded] = useState(false); // avoids showing "Aucun client" before the first answer

  // Search on the server (GET /api/clients?q=...), with a small delay while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      clientService
        .list(search)
        .then((data) => {
          setClients(data);
          setLoaded(true);
        })
        .catch((err: unknown) => setError(errorText(err)));
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    try {
      if (editingId === null) {
        const created = await clientService.create(form);
        setClients([created, ...clients]); // newest first, like the API
      } else {
        const updated = await clientService.update(editingId, form);
        setClients(clients.map((c) => (c.id === updated.id ? updated : c)));
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
    } catch (err: unknown) {
      setFormError(errorText(err));
    }
  }

  function startEdit(client: Client) {
    setEditingId(client.id);
    setFormError(null);
    setForm({ first_name: client.first_name, last_name: client.last_name, email: client.email, phone: client.phone });
    window.scrollTo({ top: 0, behavior: "smooth" }); // the form is at the top of the page
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    try {
      await clientService.remove(id);
      setClients(clients.filter((c) => c.id !== id));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <h1 className="page-title">Clients</h1>

      <form className="card form-grid form-compact" onSubmit={handleSubmit}>
        <h3 className="full">{editingId === null ? "Nouveau client" : `Modifier le client #${editingId}`}</h3>
        <label className="form-group">
          <span className="form-label">Prénom</span>
          <input className="form-input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required maxLength={100} />
        </label>
        <label className="form-group">
          <span className="form-label">Nom</span>
          <input className="form-input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required maxLength={100} />
        </label>
        <label className="form-group">
          <span className="form-label">E-mail</span>
          <input type="email" className="form-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required maxLength={150} />
        </label>
        <label className="form-group">
          <span className="form-label">Téléphone</span>
          <input className="form-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={30} />
        </label>
        <div className="full">
          <ErrorMessage message={formError} />
          <div className="actions">
            <button type="submit" className="btn btn-primary">{editingId === null ? "Ajouter" : "Enregistrer"}</button>
            {editingId !== null && (
              <button type="button" className="btn btn-secondary" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}>
                Annuler
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="filters">
        <input className="form-input" placeholder="Rechercher (nom, e-mail, téléphone)…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher un client" />
      </div>
      <ErrorMessage message={error} />

      <div className="table-wrapper card">
        <table className="admin-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Nom</th>
              <th>E-mail</th>
              <th>Téléphone</th>
              <th>Inscrit le</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client) => (
              <tr key={client.id}>
                <td className="muted">{client.id}</td>
                <td><strong>{client.first_name} {client.last_name}</strong></td>
                <td>{client.email}</td>
                <td>{client.phone || <span className="muted">—</span>}</td>
                <td>{formatDate(client.created_at)}</td>
                <td>
                  <div className="icon-actions">
                    <IconButton icon="pencil" label={`Modifier ${client.first_name} ${client.last_name}`} onClick={() => startEdit(client)} />
                    <IconButton icon="trash" tone="danger" label={`Supprimer ${client.first_name} ${client.last_name}`} onClick={() => setToDelete(client)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loaded && clients.length === 0 && <p className="empty-state">Aucun client.</p>}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer le client ?"
        message={toDelete ? `${toDelete.first_name} ${toDelete.last_name} sera supprimé, ainsi que TOUTES ses réservations.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
