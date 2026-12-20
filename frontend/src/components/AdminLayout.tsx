import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import Icon from "./Icon";

const MAIN_LINKS = [
  { to: "/admin", label: "Tableau de bord", icon: "dashboard" },
  { to: "/admin/reservations", label: "Réservations", icon: "calendar" },
  { to: "/admin/clients", label: "Clients", icon: "users" },
  { to: "/admin/messages", label: "Messages", icon: "inbox" },
];

const MANAGEMENT_LINKS = [
  { to: "/admin/courts", label: "Terrains", icon: "building" },
  { to: "/admin/promo-codes", label: "Codes promo", icon: "ticket" },
];

/** Layout of the staff area: fixed sidebar on the left (drawer on mobile), page on the right. */
export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile drawer and go back to the top when the page changes
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  // "end" on /admin only: otherwise "Tableau de bord" would stay active on every staff page
  const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? "sidebar-link active" : "sidebar-link");

  return (
    <div className="admin-layout">
      <div className="bg-glow"></div>
      <div className="bg-grid"></div>

      <header className="admin-mobile-header">
        <button
          type="button"
          className={menuOpen ? "admin-hamburger active" : "admin-hamburger"}
          aria-label="Ouvrir ou fermer le menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
        <span className="admin-mobile-title">PADELPRO STAFF</span>
      </header>

      <aside className={menuOpen ? "admin-sidebar open" : "admin-sidebar"}>
        <div className="sidebar-accent-bar"></div>
        <div className="sidebar-brand">
          <Link to="/admin" className="sidebar-logo">
            <img src="/images/logo.png" alt="" className="sidebar-logo-img" />
            PADEL<span className="logo-accent">PRO</span>
          </Link>
        </div>
        <div className="sidebar-divider"></div>

        <nav className="sidebar-nav" aria-label="Espace staff">
          <div className="sidebar-nav-label">Principal</div>
          {MAIN_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/admin"} className={linkClass}>
              <Icon name={link.icon} /> <span>{link.label}</span>
            </NavLink>
          ))}
          <div className="sidebar-nav-label">Gestion</div>
          {MANAGEMENT_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              <Icon name={link.icon} /> <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-divider"></div>
        <div className="sidebar-bottom">
          <Link to="/" className="sidebar-link">
            <Icon name="eye" /> <span>Voir le site</span>
          </Link>
        </div>
      </aside>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
