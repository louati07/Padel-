// Mirrors ScoreResult (backend/app/schemas/score.py), computed by the scoring micro-service
export type ScoreLevel = "HAUTE" | "MOYENNE" | "BASSE";

export interface ScoreResult {
  reservation_id: number;
  score_priorite: number;
  niveau: ScoreLevel;
  recommandation: string;
  details_calcul: Record<string, number>;
}
