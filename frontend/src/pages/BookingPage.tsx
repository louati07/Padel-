import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import Icon from "../components/Icon";
import type { Court } from "../models/court";
import type { BookingResult } from "../models/reservation";
import { ApiError } from "../services/apiClient";
import { bookingService } from "../services/bookingService";
import { courtService } from "../services/courtService";
import { SURFACE_LABELS, formatDate, formatHours, formatMoney, hoursBetween, todayIso } from "../utils/format";

interface BookingForm {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  court_id: string; // <select> values are strings; converted to a number on submit
  booking_date: string;
  start_time: string;
  end_time: string;
  promo_code: string;
}

const EMPTY_FORM: BookingForm = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  court_id: "",
  booking_date: "",
  start_time: "",
  end_time: "",
  promo_code: "",
};

const REQUIRED_FIELDS: (keyof BookingForm)[] = ["first_name", "last_name", "email", "court_id", "booking_date", "start_time", "end_time"];

/** Which fields to outline in red, from the API error. */
function invalidFieldsFor(error: ApiError): string[] {
  if (error.fields.length > 0) return error.fields; // 422: Pydantic names the fields
  const text = error.detail.toLowerCase();
  if (text.includes("heure") || text.includes("créneau")) return ["start_time", "end_time"];
  if (text.includes("passé")) return ["booking_date"];
  if (text.includes("promo")) return ["promo_code"];
  if (text.includes("terrain")) return ["court_id"];
  return [];
}

export default function BookingPage() {
  const [searchParams] = useSearchParams();
  const [courts, setCourts] = useState<Court[]>([]);
  const [form, setForm] = useState<BookingForm>({ ...EMPTY_FORM, court_id: searchParams.get("court") ?? "" });
  const [result, setResult] = useState<BookingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    courtService
      .list(true)
      .then(setCourts)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.detail : "Erreur inattendue"));
  }, []);

  // Live preview (display only, the real price is computed by the server with Decimal)
  const selectedCourt = courts.find((court) => court.id === Number(form.court_id));
  const hours = hoursBetween(form.start_time, form.end_time);
  const previewPrice = selectedCourt ? hours * selectedCourt.hourly_rate : 0;

  // Step indicator: 1 = filling in, 2 = everything filled in (check before sending), 3 = booked
  const formComplete = REQUIRED_FIELDS.every((field) => form[field].trim() !== "");
  const step = result ? 3 : formComplete ? 2 : 1;
  const stepClass = (n: number) => (n < step ? "step done" : n === step ? "step active" : "step");

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setInvalidFields(invalidFields.filter((field) => field !== name));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const booking = await bookingService.create({
        ...form,
        court_id: Number(form.court_id),
        promo_code: form.promo_code.trim() || null,
      });
      setResult(booking);
      setForm(EMPTY_FORM);
      setInvalidFields([]);
      window.scrollTo({ top: 0, behavior: "smooth" }); // show the confirmation
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.detail);
        setInvalidFields(invalidFieldsFor(err));
      } else {
        setError("Erreur inattendue");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass = (name: string) => (invalidFields.includes(name) ? "form-input error" : "form-input");

  return (
    <main className="booking-page">
      <div className="container">
        <div className="booking-header">
          <div className="eyebrow">PadelPro</div>
          <h1>
            Réservez<span> votre terrain</span>
          </h1>
        </div>

        <div className="booking-steps">
          <div className={stepClass(1)}>
            <div className="step-num">1</div> Informations
          </div>
          <div className={stepClass(2)}>
            <div className="step-num">2</div> Vérification
          </div>
          <div className={stepClass(3)}>
            <div className="step-num">3</div> Confirmation
          </div>
        </div>

        <div className="booking-card">
          {result ? (
            <div className="booking-summary visible" role="status">
              <div className="alert alert-success">{result.message}</div>
              <div className="summary-title">Récapitulatif</div>
              <div className="summary-grid">
                <div className="summary-item">
                  <span className="s-label">Terrain</span>
                  <span className="s-value">
                    {result.reservation.court.name} ({SURFACE_LABELS[result.reservation.court.surface_type]})
                  </span>
                </div>
                <div className="summary-item">
                  <span className="s-label">Date</span>
                  <span className="s-value">{formatDate(result.reservation.booking_date)}</span>
                </div>
                <div className="summary-item">
                  <span className="s-label">Horaire</span>
                  <span className="s-value">
                    {result.reservation.start_time} – {result.reservation.end_time} ({formatHours(result.duration_hours)})
                  </span>
                </div>
                <div className="summary-item">
                  <span className="s-label">Statut</span>
                  <span className="s-value">En attente de confirmation par l'accueil</span>
                </div>
                <div className="summary-item">
                  <span className="s-label">Prix de base</span>
                  <span className="s-value">{formatMoney(result.base_price)}</span>
                </div>
                <div className="summary-item">
                  <span className="s-label">Remise</span>
                  <span className="s-value">
                    {result.discount_percent > 0 ? `-${result.discount_percent} % (${formatMoney(result.discount_amount)})` : "Aucune"}
                  </span>
                </div>
              </div>
              <div className="summary-total">
                <span className="total-label">Total à payer</span>
                <span className="total-value">{formatMoney(result.total_price)}</span>
              </div>
              <button type="button" className="btn btn-secondary" style={{ marginTop: 20 }} onClick={() => setResult(null)}>
                Nouvelle réservation
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-section-title">Vos informations</div>
                <label className="form-group">
                  <span className="form-label">Prénom</span>
                  <input name="first_name" className={inputClass("first_name")} value={form.first_name} onChange={handleChange} required maxLength={100} placeholder="ex. Ahmed" />
                </label>
                <label className="form-group">
                  <span className="form-label">Nom</span>
                  <input name="last_name" className={inputClass("last_name")} value={form.last_name} onChange={handleChange} required maxLength={100} placeholder="ex. Ben Ali" />
                </label>
                <label className="form-group">
                  <span className="form-label">E-mail</span>
                  <input name="email" type="email" className={inputClass("email")} value={form.email} onChange={handleChange} required maxLength={150} placeholder="vous@exemple.com" />
                </label>
                <label className="form-group">
                  <span className="form-label">Téléphone</span>
                  <input name="phone" type="tel" className={inputClass("phone")} value={form.phone} onChange={handleChange} maxLength={30} placeholder="+216 XX XXX XXX" />
                </label>

                <div className="divider"></div>
                <div className="form-section-title">Votre réservation</div>
                <label className="form-group full">
                  <span className="form-label">Terrain</span>
                  <select name="court_id" className={inputClass("court_id")} value={form.court_id} onChange={handleChange} required>
                    <option value="">Choisir un terrain…</option>
                    {courts.map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.name} — {SURFACE_LABELS[court.surface_type]} ({formatMoney(court.hourly_rate)}/h)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-group full">
                  <span className="form-label">Date</span>
                  <input name="booking_date" type="date" min={todayIso()} className={inputClass("booking_date")} value={form.booking_date} onChange={handleChange} required />
                </label>
                <label className="form-group">
                  <span className="form-label">Début</span>
                  <input name="start_time" type="time" className={inputClass("start_time")} value={form.start_time} onChange={handleChange} required />
                </label>
                <label className="form-group">
                  <span className="form-label">Fin</span>
                  <input name="end_time" type="time" className={inputClass("end_time")} value={form.end_time} onChange={handleChange} required />
                </label>

                <div className="divider"></div>
                <label className="form-group full">
                  <span className="form-label">Code promo (facultatif)</span>
                  <span className="promo-wrap">
                    <span className="promo-icon">
                      <Icon name="ticket" size={16} />
                    </span>
                    <input name="promo_code" className={inputClass("promo_code")} value={form.promo_code} onChange={handleChange} maxLength={50} placeholder="Saisissez votre code" />
                  </span>
                </label>

                <div className="price-preview">
                  <div className="price-left">
                    <div className="price-label">Total estimé</div>
                    <div className="price-sub">
                      {selectedCourt && hours > 0
                        ? `${formatHours(hours)} × ${formatMoney(selectedCourt.hourly_rate)}`
                        : "Choisissez un terrain et un créneau"}
                    </div>
                  </div>
                  <div className="price-right">
                    <div className="price-amount">{selectedCourt && hours > 0 ? previewPrice.toFixed(2) : "—"}</div>
                    <div className="price-unit">{selectedCourt && hours > 0 ? "TND, avant code promo" : ""}</div>
                  </div>
                </div>

                <div className="full">
                  <ErrorMessage message={error} />
                </div>
                <button type="submit" className="btn-submit" disabled={submitting}>
                  {submitting ? "Envoi…" : "Confirmer la réservation →"}
                </button>
              </div>
            </form>
          )}
        </div>
        <p className="booking-footer">Réservation enregistrée en attente · Confirmée ensuite par l'accueil du club</p>
      </div>
    </main>
  );
}
