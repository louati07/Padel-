import { useEffect, useState } from "react";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorMessage from "../../components/ErrorMessage";
import type { ContactMessage } from "../../models/contactMessage";
import { ApiError } from "../../services/apiClient";
import { contactService } from "../../services/contactService";
import { formatDateTime } from "../../utils/format";

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.detail : "Erreur inattendue";
}

/** Messages sent with the public "Contact" form (newest first). */
export default function MessagesPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ContactMessage | null>(null);

  useEffect(() => {
    contactService
      .list()
      .then((data) => {
        setMessages(data);
        setLoaded(true);
      })
      .catch((err: unknown) => setError(errorText(err)));
  }, []);

  async function confirmDelete() {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    try {
      await contactService.remove(id);
      setMessages(messages.filter((message) => message.id !== id));
    } catch (err: unknown) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <h1 className="page-title">Messages</h1>
      <p className="page-subtitle">Demandes envoyées depuis la page Contact du site. Répondez par e-mail au client.</p>
      <ErrorMessage message={error} />

      {loaded && messages.length === 0 && <div className="card empty-state">Aucun message pour le moment.</div>}

      {messages.map((message) => (
        <article key={message.id} className="card">
          <div className="page-header" style={{ marginBottom: 8 }}>
            <div>
              <h3>{message.subject}</h3>
              <p className="muted small">
                {message.name} · <a href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject}`)}`}>{message.email}</a> ·{" "}
                {formatDateTime(message.created_at)}
              </p>
            </div>
            <div className="actions">
              <a className="btn btn-secondary btn-sm" href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject}`)}`}>
                Répondre
              </a>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setToDelete(message)}>
                Supprimer
              </button>
            </div>
          </div>
          <p className="message-body">{message.message}</p>
        </article>
      ))}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce message ?"
        message={`Le message de ${toDelete?.name ?? ""} sera définitivement supprimé.`}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
