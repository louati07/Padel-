import { useEffect, useState } from "react";
import type { ScoreResult } from "../models/score";
import { ApiError } from "../services/apiClient";
import { reservationService } from "../services/reservationService";

interface Props {
  reservationId: number;
  /** Change this number to force a new computation (e.g. after a status change). */
  refreshKey: number;
}

type ScoreState =
  | { kind: "loading" }
  | { kind: "ok"; result: ScoreResult }
  | { kind: "unavailable"; message: string };

const DETAIL_LABELS: Record<string, string> = {
  score_base: "Score de base",
  bonus_fidelite: "Bonus fidélité",
  penalite_annulations: "Pénalité annulations",
  bonus_urgence: "Bonus urgence",
  bonus_duree: "Bonus durée",
  score_brut: "Score brut",
};

/** Priority badge of a pending reservation: green HAUTE, orange MOYENNE, red BASSE, grey if unavailable. */
export default function ScoreBadge({ reservationId, refreshKey }: Props) {
  const [state, setState] = useState<ScoreState>({ kind: "loading" });
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    let cancelled = false; // ignore the answer if the component disappeared meanwhile
    setState({ kind: "loading" });
    reservationService
      .getScore(reservationId)
      .then((result) => {
        if (!cancelled) setState({ kind: "ok", result });
      })
      .catch((error: unknown) => {
        const message = error instanceof ApiError && error.status === 503 ? "Scoring indisponible" : "Score indisponible";
        if (!cancelled) setState({ kind: "unavailable", message });
      });
    return () => {
      cancelled = true;
    };
  }, [reservationId, refreshKey]);

  if (state.kind === "loading") {
    return <span className="score-badge score-loading">…</span>;
  }
  if (state.kind === "unavailable") {
    return <span className="score-badge score-unavailable">{state.message}</span>;
  }

  const { result } = state;
  return (
    <div className="score-cell">
      <span className={`score-badge score-${result.niveau.toLowerCase()}`} title={result.recommandation}>
        {result.niveau} · {result.score_priorite}
      </span>
      <button type="button" className="link-button" onClick={() => setShowDetails(!showDetails)}>
        {showDetails ? "Masquer" : "Détails"}
      </button>
      {showDetails && (
        <div className="score-details">
          <p className="score-reco">{result.recommandation}</p>
          <ul>
            {Object.entries(result.details_calcul).map(([key, value]) => (
              <li key={key}>
                <span>{DETAIL_LABELS[key] ?? key}</span>
                <strong>{key === "penalite_annulations" && value > 0 ? `−${value}` : value}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
