import { useEffect, useRef } from "react";
import Icon from "../components/Icon";
import { useScrollReveal } from "../hooks/useScrollReveal";

const VALUES = [
  {
    icon: "handshake",
    title: "Fair-play",
    text: "L'esprit sportif est au cœur de tout ce que nous faisons : respect, honnêteté et compétition saine entre tous les membres.",
  },
  {
    icon: "globe",
    title: "Communauté",
    text: "Plus qu'un club, une famille : événements, tournois amicaux et programmes de coaching réunissent des joueurs de tous niveaux.",
  },
  {
    icon: "medal",
    title: "Excellence",
    text: "De l'entretien des terrains à l'équipe de coachs, nous soignons chaque détail pour offrir la meilleure expérience de padel.",
  },
];

const TEAM = [
  { photo: "/images/team-1.jpg", name: "Karim Mansour", badge: "Fondateur", role: "Directeur du club" },
  { photo: "/images/team-2.jpg", name: "Sonia Ben Youssef", badge: "Coach principale", role: "Responsable des coachs" },
  { photo: "/images/team-3.jpg", name: "Mehdi Trabelsi", badge: "Opérations", role: "Responsable des opérations" },
  { photo: "/images/team-4.jpg", name: "Amira Jebali", badge: "Coach", role: "Coach confirmée" },
];

export default function AboutPage() {
  const heroImage = useRef<HTMLImageElement>(null);

  useScrollReveal();

  // Light parallax effect: the hero photo moves slower than the page
  useEffect(() => {
    const onScroll = () => {
      if (heroImage.current) {
        heroImage.current.style.transform = `translateY(${window.scrollY * 0.3}px) scale(1.1)`;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <section className="about-hero">
        <img ref={heroImage} src="/images/about-hero.jpg" alt="Le club PadelPro" />
        <div className="about-hero-content">
          <div className="section-label" style={{ justifyContent: "center", color: "#fff" }}>
            Notre histoire
          </div>
          <h1>
            À propos de <span>PadelPro</span>
          </h1>
        </div>
      </section>

      <section className="history">
        <div className="container">
          <div className="history-grid">
            <div className="history-text reveal-left">
              <div className="section-label">Depuis 2020</div>
              <h2>
                Notre <span>histoire</span>
              </h2>
              <p>
                PadelPro est né en 2020 d'une idée simple : faire découvrir un padel de haut niveau en Tunisie. Ce qui
                n'était qu'un projet entre trois sportifs passionnés est devenu l'une des communautés de padel les plus
                actives du pays.
              </p>
              <p>
                Parti de deux terrains, le club compte aujourd'hui 7 terrains professionnels : couverts, en plein air et
                panoramiques.
              </p>
              <p>
                Plus de 500 membres, des tournois chaque semaine et des coachs diplômés : PadelPro accueille aussi bien
                les joueurs du dimanche que les compétiteurs.
              </p>
            </div>
            <div className="history-image reveal-right">
              <img src="/images/court-panoramic.jpg" alt="Terrain panoramique du club" />
            </div>
          </div>
        </div>
      </section>

      <section className="values">
        <div className="container">
          <div className="values-header">
            <div className="section-label reveal">Ce qui nous anime</div>
            <h2 className="section-title reveal">
              Nos <span>valeurs</span>
            </h2>
          </div>
          <div className="values-grid">
            {VALUES.map((value) => (
              <div key={value.title} className="value-card reveal">
                <div className="value-icon">
                  <Icon name={value.icon} size={28} />
                </div>
                <h3>{value.title}</h3>
                <p>{value.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="team">
        <div className="container">
          <div className="team-header">
            <div className="section-label reveal">L'équipe</div>
            <h2 className="section-title reveal">
              Notre <span>équipe</span>
            </h2>
          </div>
          <div className="team-grid">
            {TEAM.map((member) => (
              <div key={member.name} className="team-card reveal">
                <div className="team-photo">
                  <img src={member.photo} alt={member.name} loading="lazy" />
                  <span className="team-role-badge">{member.badge}</span>
                </div>
                <div className="team-info">
                  <h3>{member.name}</h3>
                  <p>{member.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
