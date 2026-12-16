import { NavLink } from "react-router-dom";

const PUBLIC_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/courts", label: "Terrains" },
  { to: "/booking", label: "Réserver" },
];

const STAFF_LINKS = [
  { to: "/admin", label: "Tableau de bord" },
  { to: "/admin/reservations", label: "Réservations" },
  { to: "/admin/courts", label: "Terrains" },
  { to: "/admin/clients", label: "Clients" },
  { to: "/admin/promo-codes", label: "Codes promo" },
];

export default function Navbar() {
  // "end" = the link is active only on its exact path (so "/" is not active everywhere)
  const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? "nav-link active" : "nav-link");

  return (
    <header className="site-header">
      <div className="container header-inner">
        <NavLink to="/" className="logo">
          PADEL<span>PRO</span>
        </NavLink>
        <nav className="main-nav" aria-label="Navigation publique">
          {PUBLIC_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <nav className="staff-nav" aria-label="Espace staff">
          <span className="staff-label">Espace staff</span>
          {STAFF_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
