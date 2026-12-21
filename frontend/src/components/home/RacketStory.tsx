import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useScrollProgress } from "../../hooks/useScrollProgress";
import type { Product } from "../../models/product";
import { formatMoney, productImage } from "../../utils/format";
import { prefersReducedMotion } from "../../utils/motion";

// three.js is heavy: it is downloaded only when the visitor gets close to this section
const RacketCanvas = lazy(async () => {
  await document.fonts.load("50px 'Bebas Neue'").catch(() => undefined); // font of the name drawn on the rackets
  // If the file cannot be downloaded, the section keeps its texts and the page keeps working
  return import("./RacketCanvas").catch(() => ({ default: () => <></> }));
});

// Same order as the anchors of RacketCanvas
const PARTS = [
  { name: "Les faces", text: "En fibre de carbone. Plus elles sont rigides, plus la balle part vite." },
  { name: "La mousse EVA", text: "Le cœur de la raquette. Souple, elle pardonne ; dense, elle frappe fort." },
  { name: "Le cadre", text: "38 mm d'épaisseur au maximum : c'est le règlement." },
  { name: "Le grip", text: "La seule pièce que vous touchez. Il se change dès qu'il glisse." },
];

const STAGES = [
  { until: 0.24, name: "intro" },
  { until: 0.68, name: "parts" },
  { until: 1.01, name: "range" },
];

function canUseWebGL(): boolean {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext(); // only a test: free it at once
  return context !== null;
}

/** Scroll story: a racket comes apart, then the three rackets of the shop are presented. */
export default function RacketStory({ rackets }: { rackets: Product[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const linesRef = useRef<SVGSVGElement>(null);
  const partsRef = useRef<HTMLUListElement>(null);
  const [animated] = useState(() => !prefersReducedMotion() && canUseWebGL());
  const [near, setNear] = useState(false);

  const onProgress = useCallback((value: number) => {
    progress.current = value;
    const stage = STAGES.find(({ until }) => value < until);
    sectionRef.current?.setAttribute("data-stage", stage?.name ?? "range");
  }, []);
  useScrollProgress(sectionRef, onProgress);

  // Start loading the 3D scene one and a half screens before it is needed
  useEffect(() => {
    if (!animated || !sectionRef.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "150% 0px" });
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [animated]);

  // Keyboard: the links of the last step exist from the start, so reaching one scrolls to that step
  function showRange() {
    const section = sectionRef.current;
    if (!animated || !section || section.dataset.stage === "range") return;
    requestAnimationFrame(() => section.scrollIntoView({ block: "end" })); // after the browser's own scroll
  }

  return (
    <section className={animated ? "racket-story" : "racket-story still"} ref={sectionRef} data-stage="intro">
      <div className="racket-sticky">
        {animated && near && (
          <Suspense fallback={null}>
            <RacketCanvas progress={progress} linesRef={linesRef} partsRef={partsRef} />
          </Suspense>
        )}

        <div className="racket-intro">
          <h2 className="home-title">Ce que cache une raquette</h2>
          <p>Quatre pièces, moins de 400 grammes.{animated && " Continuez à descendre pour l'ouvrir."}</p>
        </div>

        <svg className="racket-lines" ref={linesRef} aria-hidden="true">
          {PARTS.map((part) => (
            <line key={part.name} />
          ))}
        </svg>
        <ul className="racket-parts" ref={partsRef}>
          {PARTS.map((part) => (
            <li key={part.name}>
              <h3>{part.name}</h3>
              <p>{part.text}</p>
            </li>
          ))}
        </ul>

        <div className="racket-range" onFocus={showRange}>
          <h2 className="home-title">Trouvez la vôtre en boutique</h2>
          <ul>
            {rackets.map((racket) => (
              <li key={racket.id}>
                {!animated && <img src={productImage(racket)} alt="" loading="lazy" />}
                <Link to="/shop">
                  {racket.name.replace("Raquette ", "")}
                  <span>{formatMoney(racket.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/shop" className="btn btn-primary btn-lg">
            Voir la boutique
          </Link>
        </div>
      </div>
    </section>
  );
}
