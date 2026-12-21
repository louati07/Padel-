import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useScrollProgress } from "../../hooks/useScrollProgress";
import { prefersReducedMotion } from "../../utils/motion";
import Icon from "../Icon";

/**
 * Opening of the site: a drone video in full screen. While scrolling, the title opens like a
 * curtain, the video shrinks into a card and a sentence appears on it (see home.css, --p).
 */
export default function HeroVideo({ courtCount }: { courtCount: number }) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(!prefersReducedMotion());
  useScrollProgress(sectionRef);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  }

  return (
    <section className="hero" ref={sectionRef}>
      <div className="hero-sticky">
        <div className="hero-frame">
          <video
            ref={videoRef}
            poster="/images/home/hero-poster.webp"
            autoPlay={playing}
            muted
            loop
            playsInline
            aria-hidden="true"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          >
            <source src="/video/hero-mobile.mp4" type="video/mp4" media="(max-width: 768px)" />
            <source src="/video/hero.mp4" type="video/mp4" />
          </video>
          <div className="hero-shade"></div>
        </div>

        <h1 className="hero-title">
          <span className="hero-line">
            <span>Élevez</span>
          </span>{" "}
          <span className="hero-line">
            <span>votre jeu</span>
          </span>
        </h1>

        <div className="hero-foot">
          <p>Le club de padel de référence en Tunisie. Choisissez un terrain, un créneau, et venez jouer.</p>
          <Link to="/booking" className="btn btn-primary btn-lg">
            Réserver un terrain
          </Link>
        </div>

        <p className="hero-statement">
          {courtCount} terrains : couverts, en plein air ou panoramiques. Le vôtre se réserve en quelques secondes.
        </p>

        <button type="button" className="hero-pause" onClick={togglePlay} aria-label={playing ? "Mettre la vidéo en pause" : "Lire la vidéo"}>
          <Icon name={playing ? "pause" : "play"} size={18} />
        </button>
      </div>
    </section>
  );
}
