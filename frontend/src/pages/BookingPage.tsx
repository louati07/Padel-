import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ErrorMessage from "../components/ErrorMessage";
import type { Court } from "../models/court";
import type { BookingResult } from "../models/reservation";
import { ApiError } from "../services/apiClient";
import { bookingService } from "../services/bookingService";
import { courtService } from "../services/courtService";
import { formatMoney, hoursBetween, todayIso } from "../utils/format";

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

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setInvalidFields(invalidFields.filter((field) => field !== name));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const booking = await bookingService.create({
        ...form,
        court_id: Number(form.court_id),
        promo_code: form.promo_code.trim() || null,
      });
      setResult(booking);
      window.scrollTo({ top: 0, behavior: "smooth" }); // show the success message
      setForm(EMPTY_FORM);
      setInvalidFields([]);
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
    <div className="booking-layout">
      <section>
        <h1 className="page-title">Réserver un terrain</h1>
        <p className="page-subtitle">
          Votre réservation est enregistrée « en attente » puis confirmée par l'accueil du club.
        </p>

        {result && (
          <div className="alert alert-success" role="status">
            <strong>{result.message}</strong>
            <p>
              Statut : en attente de confirmation. <Link to="/admin/reservations">Voir dans l'espace staff</Link>
            </p>
          </div>
        )}

        <form className="card form-grid" onSubmit={handleSubmit}>
          <label className="form-group">
            <span className="form-label">Prénom</span>
            <input name="first_name" className={inputClass("first_name")} value={form.first_name} onChange={handleChange} required maxLength={100} />
          </label>
          <label className="form-group">
            <span className="form-label">Nom</span>
            <input name="last_name" className={inputClass("last_name")} value={form.last_name} onChange={handleChange} required maxLength={100} />
          </label>
          <label className="form-group">
            <span className="form-label">E-mail</span>
            <input name="email" type="email" className={inputClass("email")} value={form.email} onChange={handleChange} required maxLength={150} />
          </label>
          <label className="form-group">
            <span className="form-label">Téléphone</span>
            <input name="phone" className={inputClass("phone")} value={form.phone} onChange={handleChange} maxLength={30} placeholder="+216 …" />
          </label>
          <label className="form-group full">
            <span className="form-label">Terrain</span>
            <select name="court_id" className={inputClass("court_id")} value={form.court_id} onChange={handleChange} required>
              <option value="">— Choisir un terrain —</option>
              {courts.map((court) => (
                <option key={court.id} value={court.id}>
                  {court.name} ({formatMoney(court.hourly_rate)}/h)
                </option>
              ))}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">Date</span>
            <input name="booking_date" type="date" min={todayIso()} className={inputClass("booking_date")} value={form.booking_date} onChange={handleChange} required />
          </label>
          <label className="form-group">
            <span className="form-label">Code promo (facultatif)</span>
            <input name="promo_code" className={inputClass("promo_code")} value={form.promo_code} onChange={handleChange} maxLength={50} />
          </label>
          <label className="form-group">
            <span className="form-label">Début</span>
            <input name="start_time" type="time" className={inputClass("start_time")} value={form.start_time} onChange={handleChange} required />
          </label>
          <label className="form-group">
            <span className="form-label">Fin</span>
            <input name="end_time" type="time" className={inputClass("end_time")} value={form.end_time} onChange={handleChange} required />
          </label>

          <div className="price-preview full">
            <span>Prix estimé (hors code promo)</span>
            <strong>{selectedCourt && hours > 0 ? `${Number(hours.toFixed(2))} h × ${formatMoney(selectedCourt.hourly_rate)} = ${formatMoney(previewPrice)}` : "—"}</strong>
          </div>

          <div className="full">
            <ErrorMessage message={error} />
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Envoi…" : "Réserver"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
