import { useState, type ChangeEvent, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import Icon from "../components/Icon";
import { useScrollReveal } from "../hooks/useScrollReveal";
import type { ContactMessageInput } from "../models/contactMessage";
import { ApiError } from "../services/apiClient";
import { contactService } from "../services/contactService";

const EMPTY_FORM: ContactMessageInput = { name: "", email: "", subject: "", message: "" };

export default function ContactPage() {
  // /contact?subject=... (e.g. from the shop) pre-fills the subject
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState<ContactMessageInput>({ ...EMPTY_FORM, subject: searchParams.get("subject")?.slice(0, 200) ?? "" });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useScrollReveal();

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setInvalidFields(invalidFields.filter((field) => field !== name));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSent(false);
    try {
      await contactService.send(form); // POST /api/contact-messages
      setSent(true);
      setForm(EMPTY_FORM);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.detail);
        setInvalidFields(err.fields);
      } else {
        setError("Erreur inattendue");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass = (name: string) => (invalidFields.includes(name) ? "form-input error" : "form-input");

  return (
    <main className="contact-page">
      <div className="container">
        <div className="contact-header">
          <div className="section-label reveal" style={{ justifyContent: "center" }}>
            Nous contacter
          </div>
          <h1 className="section-title reveal">
            Contactez-<span>nous</span>
          </h1>
          <p className="section-subtitle reveal">
            Une question, une remarque ou une demande particulière ? Écrivez-nous avec le formulaire ou contactez-nous
            directement.
          </p>
        </div>

        <div className="contact-layout">
          <div className="contact-form-card reveal-left">
            <form className="contact-form" onSubmit={handleSubmit}>
              {sent && (
                <div className="alert alert-success" role="status">
                  Merci ! Votre message a bien été envoyé, nous vous répondrons sous 24 h.
                </div>
              )}
              <div className="form-row">
                <label className="form-group">
                  <span className="form-label">Nom complet</span>
                  <input name="name" className={inputClass("name")} value={form.name} onChange={handleChange} required maxLength={150} placeholder="Votre nom" />
                </label>
                <label className="form-group">
                  <span className="form-label">E-mail</span>
                  <input name="email" type="email" className={inputClass("email")} value={form.email} onChange={handleChange} required maxLength={150} placeholder="vous@exemple.com" />
                </label>
              </div>
              <label className="form-group">
                <span className="form-label">Sujet</span>
                <input name="subject" className={inputClass("subject")} value={form.subject} onChange={handleChange} required maxLength={200} placeholder="L'objet de votre message" />
              </label>
              <label className="form-group">
                <span className="form-label">Message</span>
                <textarea name="message" className={inputClass("message")} value={form.message} onChange={handleChange} required maxLength={5000} rows={5} placeholder="Dites-nous en plus…" />
              </label>
              <ErrorMessage message={error} />
              <button type="submit" className="btn btn-primary btn-lg" style={{ width: "100%" }} disabled={submitting}>
                {submitting ? "Envoi…" : "Envoyer le message →"}
              </button>
            </form>
          </div>

          <div className="contact-info-side reveal-right">
            <div className="info-card">
              <div className="info-icon">
                <Icon name="pin" size={22} />
              </div>
              <div>
                <h4>Nous rendre visite</h4>
                <p>
                  Zone Industrielle, Rue du Sport
                  <br />
                  La Marsa, Tunis 2078
                  <br />
                  Tunisie
                </p>
              </div>
            </div>
            <div className="info-card">
              <div className="info-icon">
                <Icon name="phone" size={22} />
              </div>
              <div>
                <h4>Nous appeler</h4>
                <p>
                  <a href="tel:+21671000000">+216 71 000 000</a>
                  <br />
                  Tous les jours : 8 h – 22 h
                </p>
              </div>
            </div>
            <div className="info-card">
              <div className="info-icon">
                <Icon name="mail" size={22} />
              </div>
              <div>
                <h4>Nous écrire</h4>
                <p>
                  <a href="mailto:contact@padelpro.tn">contact@padelpro.tn</a>
                  <br />
                  Réponse sous 24 h
                </p>
              </div>
            </div>
            <div className="map-card">
              {/* OpenStreetMap: no API key and no advertising cookies */}
              <iframe
                title="Plan d'accès : La Marsa, Tunis"
                src="https://www.openstreetmap.org/export/embed.html?bbox=10.300%2C36.865%2C10.350%2C36.895&layer=mapnik&marker=36.878%2C10.324"
                loading="lazy"
              ></iframe>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
