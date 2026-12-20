import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";

const LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/courts", label: "Terrains" },
  { to: "/shop", label: "Boutique" },
  { to: "/booking", label: "Réserver" },
  { to: "/about", label: "À propos" },
  { to: "/contact", label: "Contact" },
];

/** Public header: logo, links, "Réserver maintenant" button and a hamburger menu on mobile. */
export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Dark background once the page is scrolled down a little
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const closeMenu = () => setMenuOpen(false);
  // "end" = active only on the exact path (otherwise "/" would always be active)
  const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");

  return (
    <header className={scrolled ? "site-header scrolled" : "site-header"}>
      <div className="header-inner">
        <Link to="/" className="logo" onClick={closeMenu}>
          <img src="/images/logo.png" alt="PadelPro" className="logo-icon" />
          PADEL<span className="logo-accent">PRO</span>
        </Link>
        <nav className={menuOpen ? "main-nav open" : "main-nav"} aria-label="Navigation principale">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end className={linkClass} onClick={closeMenu}>
              {link.label}
            </NavLink>
          ))}
          <Link to="/booking" className="nav-cta" onClick={closeMenu}>
            Réserver maintenant
          </Link>
        </nav>
        <button
          type="button"
          className={menuOpen ? "hamburger active" : "hamburger"}
          aria-label="Ouvrir ou fermer le menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>
    </header>
  );
}
