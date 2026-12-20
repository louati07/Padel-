import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CountUp from "../components/CountUp";
import Icon from "../components/Icon";
import { useScrollReveal } from "../hooks/useScrollReveal";
import { courtService } from "../services/courtService";

const SLIDES = [
  { src: "/images/hero-1.jpg", alt: "Terrain de padel couvert" },
  { src: "/images/hero-2.jpg", alt: "Terrain de padel en plein air" },
  { src: "/images/hero-3.jpg", alt: "Terrain de padel panoramique" },
];

const SERVICES = [
  {
    icon: "ball",
    title: "Jeu libre",
    text: "Réservez l'un de nos terrains professionnels à l'heure : couvert, plein air ou panoramique, pour tous les niveaux.",
    link: "/courts",
    linkLabel: "Voir les terrains →",
  },
  {
    icon: "trophy",
    title: "Tournois",
    text: "Participez à nos tournois hebdomadaires et mensuels, du niveau débutant au niveau confirmé.",
    link: "/contact",
    linkLabel: "Se renseigner →",
  },
  {
    icon: "target",
    title: "Coaching privé",
    text: "Progressez avec nos coachs diplômés : cours collectifs ou individuels, tous les jours de la semaine.",
    link: "/contact",
    linkLabel: "Réserver une séance →",
  },
];

// Only offers that the application really supports (promo codes entered at booking time).
const OFFERS = [
  {
    badgeIcon: "flame",
    badge: "Code promo",
    title: "Remise immédiate",
    text: "Vous avez reçu un code du club ? Saisissez-le au moment de réserver : la remise est déduite directement du total.",
    footer: "À saisir dans le formulaire de réservation",
  },
  {
    badgeIcon: "star",
    badge: "Prix transparent",
    title: "Le prix avant de valider",
    text: "Le montant est calculé en direct selon le terrain et la durée choisis. Aucune surprise à votre arrivée au club.",
    footer: "Tarif horaire affiché sur chaque terrain",
  },
  {
    badgeIcon: "gamepad",
    badge: "Événements",
    title: "Codes offerts en tournoi",
    text: "Les gagnants de nos tournois reçoivent un code de réduction à utiliser sur leur prochaine réservation.",
    footer: "Renseignez-vous à l'accueil du club",
  },
];

export default function HomePage() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [courtCount, setCourtCount] = useState(7);

  useScrollReveal();

  // Number of active courts, read from the API (7 in the demo data)
  useEffect(() => {
    courtService
      .list(true)
      .then((courts) => setCourtCount(courts.length))
      .catch(() => undefined); // keep the default value if the API is down
  }, []);

  // Next photo every 5 seconds, except while the mouse is over the hero
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % SLIDES.length), 5000);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <>
      <section className="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <div className="hero-carousel">
          {SLIDES.map((image, index) => (
            <div key={image.src} className={index === slide ? "hero-slide active" : "hero-slide"}>
              <img src={image.src} alt={image.alt} />
            </div>
          ))}
        </div>
        <div className="hero-overlay"></div>
        <div className="container">
          <div className="hero-content">
            <div className="hero-label">L'expérience padel premium</div>
            <h1>
              Élevez<span>votre jeu</span>
            </h1>
            <p className="hero-desc">
              Le club de padel de référence en Tunisie : {courtCount} terrains professionnels, des coachs diplômés et
              une communauté passionnée. Réservez en ligne en quelques secondes.
            </p>
            <div className="hero-actions">
              <Link to="/booking" className="btn btn-primary btn-lg hero-cta">
                Réserver un terrain →
              </Link>
              <div className="hero-stat">
                <div className="hero-stat-item">
                  <div className="hero-stat-num">{courtCount}</div>
                  <div className="hero-stat-label">Terrains</div>
                </div>
                <div className="hero-stat-item">
                  <div className="hero-stat-num">500+</div>
                  <div className="hero-stat-label">Membres</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-dots">
          {SLIDES.map((image, index) => (
            <button
              key={image.src}
              type="button"
              className={index === slide ? "hero-dot active" : "hero-dot"}
              aria-label={`Photo ${index + 1}`}
              onClick={() => setSlide(index)}
            ></button>
          ))}
        </div>
      </section>

      <section className="services section">
        <div className="container">
          <div className="section-label reveal">Nos services</div>
          <h2 className="section-title reveal">
            Ce que nous <span>proposons</span>
          </h2>
          <div className="services-grid">
            {SERVICES.map((service) => (
              <div key={service.title} className="service-card reveal">
                <div className="service-icon">
                  <Icon name={service.icon} size={28} />
                </div>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
                <Link to={service.link} className="service-link">
                  {service.linkLabel}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="stats-bar">
        <div className="container">
          <div className="stats-grid">
            <div className="stat-item reveal">
              <CountUp target={courtCount} />
              <div className="stat-label">Terrains pro</div>
            </div>
            <div className="stat-item reveal">
              <CountUp target={500} suffix="+" />
              <div className="stat-label">Membres</div>
            </div>
            <div className="stat-item reveal">
              <CountUp target={50} suffix="+" />
              <div className="stat-label">Tournois</div>
            </div>
            <div className="stat-item reveal">
              <CountUp target={12} />
              <div className="stat-label">Coachs</div>
            </div>
          </div>
        </div>
      </section>

      <section className="promos section">
        <div className="container">
          <div className="section-label reveal">Offres</div>
          <h2 className="section-title reveal">
            Bons <span>plans</span>
          </h2>
          <div className="promos-grid">
            {OFFERS.map((offer) => (
              <div key={offer.title} className="promo-card reveal">
                <div className="promo-badge">
                  <Icon name={offer.badgeIcon} size={14} /> {offer.badge}
                </div>
                <h3>{offer.title}</h3>
                <p>{offer.text}</p>
                <div className="promo-code-display">
                  <Icon name="card" size={16} /> {offer.footer}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
