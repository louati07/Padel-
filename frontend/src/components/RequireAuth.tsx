import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

interface Props {
  children: ReactNode;
  superAdminOnly?: boolean;
}

/** Shows the page only to a logged-in staff member (and only to a SuperAdmin if asked). */
export default function RequireAuth({ children, superAdminOnly = false }: Props) {
  const { admin, checking } = useAuth();
  const location = useLocation();

  if (checking) {
    return <p className="empty-state">Chargement…</p>;
  }
  if (!admin) {
    // Remember the page asked for, to come back to it after logging in
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  if (superAdminOnly && admin.role !== "SuperAdmin") {
    return (
      <div className="card empty-state">
        <h3>Accès réservé au SuperAdmin</h3>
        <p>Votre compte réceptionniste ne permet pas d'ouvrir cette page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
