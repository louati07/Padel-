import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CountUp from "../components/CountUp";
import CourtStack from "../components/home/CourtStack";
import HeroVideo from "../components/home/HeroVideo";
import RacketStory from "../components/home/RacketStory";
import { useScrollReveal } from "../hooks/useScrollReveal";
import type { Court } from "../models/court";
import type { Product } from "../models/product";
import { courtService } from "../services/courtService";
import { productService } from "../services/productService";

const ACTIVITIES = [
  {
    title: "Jouer",
    text: "Louez un terrain à l'heure, à deux ou à quatre, quel que soit votre niveau.",
    image: "/images/home/rackets.webp",
    link: "/courts",
    linkLabel: "Voir les terrains",
  },
  {
    title: "Défier",
    text: "Des tournois toutes les semaines et tous les mois, du débutant au confirmé.",
    image: "/images/home/smash.webp",
    link: "/contact",
    linkLabel: "Demander le calendrier",
  },
  {
    title: "Progresser",
    text: "Des cours seul ou en groupe avec nos coachs diplômés, tous les jours.",
    image: "/images/home/coach.webp",
    link: "/contact",
    linkLabel: "Réserver une séance",
  },
];

// Only offers that the application really supports (promo codes entered at booking time).
const OFFERS = [
  { title: "Un code, une remise", text: "Saisissez le code reçu du club au moment de réserver : la remise est déduite du total." },
  { title: "Le prix avant de valider", text: "Il se calcule en direct selon le terrain et la durée. Pas de surprise à l'arrivée." },
  { title: "Un code pour les gagnants", text: "Remportez un tournoi et repartez avec une réduction sur votre prochaine réservation." },
];

// Left to right in the 3D scene: silver, lime, gold (see RacketCanvas)
const RACKET_ORDER = ["silver", "lime", "gold"];
const racketRank = (product: Product) => RACKET_ORDER.findIndex((style) => product.image_url?.includes(style));

export default function HomePage() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [rackets, setRackets] = useState<Product[]>([]);

  useScrollReveal();

  // If the API is down, the page still works: it only loses the courts and the prices
  useEffect(() => {
    courtService
      .list(true)
      .then(setCourts)
      .catch(() => undefined);
    productService
      .list(true)
      .then((products) =>
        setRackets(
          products
            .filter((product) => product.category === "Racket" && racketRank(product) >= 0)
            .sort((a, b) => racketRank(a) - racketRank(b))
            .slice(0, 3),
        ),
      )
      .catch(() => undefined);
  }, []);

  const courtCount = courts.length || 7; // 7 in the demo data

  return (
    <div className="home">
      <HeroVideo courtCount={courtCount} />
      <CourtStack courts={courts} />
      <RacketStory rackets={rackets} />

      <section className="activities">
        <div className="container">
          <h2 className="home-title reveal">Venez pour jouer, restez pour gagner</h2>
          <div className="activity-panels">
            {ACTIVITIES.map((activity) => (
              <Link key={activity.title} to={activity.link} className="activity-panel">
                <img src={activity.image} alt="" loading="lazy" />
                <div className="activity-text">
                  <h3>{activity.title}</h3>
                  <p>{activity.text}</p>
                  <span className="home-link">{activity.linkLabel}</span>
                </div>
              </Link>
            ))}
          </div>

          <dl className="club-stats">
            <div>
              <dt>Terrains</dt>
              <dd>
                <CountUp target={courtCount} />
              </dd>
            </div>
            <div>
              <dt>Membres</dt>
              <dd>
                <CountUp target={500} suffix="+" />
              </dd>
            </div>
            <div>
              <dt>Tournois</dt>
              <dd>
                <CountUp target={50} suffix="+" />
              </dd>
            </div>
            <div>
              <dt>Coachs</dt>
              <dd>
                <CountUp target={12} />
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="offers">
        <div className="container">
          <h2 className="home-title reveal">Payez moins, jouez plus</h2>
          <ul>
            {OFFERS.map((offer) => (
              <li key={offer.title} className="reveal">
                <h3>{offer.title}</h3>
                <p>{offer.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="closing">
        <img src="/images/home/net.webp" alt="" loading="lazy" />
        <div className="closing-text">
          <h2>À vous de jouer</h2>
          <Link to="/booking" className="btn btn-primary btn-lg">
            Réserver un terrain
          </Link>
        </div>
      </section>
    </div>
  );
}
