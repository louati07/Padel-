import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import ErrorMessage from "../../components/ErrorMessage";
import Icon from "../../components/Icon";
import { ApiError } from "../../services/apiClient";

/** Staff login page (/admin/login), same look as the original site. */
export default function LoginPage() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(searchParams.has("expired") ? "Votre session a expiré, veuillez vous reconnecter." : null);
  const [submitting, setSubmitting] = useState(false);

  // Page asked for before being sent here (see RequireAuth), otherwise the dashboard
  const from = (location.state as { from?: string } | null)?.from ?? "/admin";

  if (admin) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(username, password);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.detail : "Erreur inattendue");
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-body">
      <div className="bg-glow"></div>
      <div className="bg-grid"></div>
      <div className="login-container">
        <div className="login-card">
          <div className="login-accent-bar"></div>
          <div className="login-logo-wrap">
            <img src="/images/logo.png" alt="" className="login-logo-img" />
            <div className="login-logo-text">
              PADEL<span>PRO</span>
            </div>
          </div>
          <p className="login-subtitle">Portail d'accès staff</p>

          <form onSubmit={handleSubmit}>
            <label className="login-field form-group">
              <span className="form-label">
                <Icon name="user" size={14} /> Identifiant
              </span>
              <input
                className="form-input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
                autoFocus
              />
            </label>
            <label className="login-field form-group">
              <span className="form-label">
                <Icon name="shield" size={14} /> Mot de passe
              </span>
              <input
                className="form-input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            <ErrorMessage message={error} />
            <button type="submit" className="login-btn" disabled={submitting}>
              {submitting ? "Connexion…" : "Se connecter →"}
            </button>
          </form>

          <div className="login-footer">
            <Icon name="shield" size={12} /> Accès réservé au personnel du club · <Link to="/">Retour au site</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
