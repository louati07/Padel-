from pydantic import BaseModel, Field


class ScoreResult(BaseModel):
    """Answer of the scoring micro-service, passed through to the frontend."""

    reservation_id: int
    score_priorite: int = Field(..., ge=0, le=100)
    niveau: str  # HAUTE | MOYENNE | BASSE
    recommandation: str
    details_calcul: dict[str, int]
