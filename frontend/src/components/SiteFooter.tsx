import { Link } from "react-router-dom";
import Icon from "./Icon";

/** Public footer: club presentation, links and contact details. */
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="logo">
              <img src="/images/logo.png" alt="PadelPro" className="logo-icon" />
              PADEL<span className="logo-accent">PRO</span>
            </Link>
            <p>
              La référence du padel en Tunisie : 7 terrains de qualité professionnelle, des coachs diplômés et une
              communauté de passionnés.
            </p>
            <div className="footer-social">
              <a href="https://www.instagram.com" aria-label="Instagram" target="_blank" rel="noreferrer">
                <Icon name="instagram" />
              </a>
              <a href="https://www.facebook.com" aria-label="Facebook" target="_blank" rel="noreferrer">
                <Icon name="facebook" />
              </a>
              <a href="https://x.com" aria-label="X" target="_blank" rel="noreferrer">
                <Icon name="x" />
              </a>
            </div>
          </div>
          <div className="footer-col">
            <h4>Navigation</h4>
            <Link to="/">Accueil</Link>
            <Link to="/courts">Nos terrains</Link>
            <Link to="/shop">Boutique</Link>
            <Link to="/booking">Réserver</Link>
            <Link to="/about">À propos</Link>
            <Link to="/contact">Contact</Link>
          </div>
          <div className="footer-col">
            <h4>Services</h4>
            <Link to="/courts">Jeu libre</Link>
            <Link to="/contact">Tournois</Link>
            <Link to="/contact">Coaching privé</Link>
            <Link to="/contact">Abonnements</Link>
          </div>
          <div className="footer-col">
            <h4>Contact</h4>
            <a href="mailto:contact@padelpro.tn">contact@padelpro.tn</a>
            <a href="tel:+21671000000">+216 71 000 000</a>
            <Link to="/contact">La Marsa, Tunis</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} PadelPro. Tous droits réservés.</span>
          <Link to="/admin">Espace staff</Link>
        </div>
      </div>
    </footer>
  );
}
