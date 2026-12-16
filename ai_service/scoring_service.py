"""
PadelPro — micro-service de scoring (FastAPI).

Calcule le « score de priorité de confirmation » (0–100) d'une réservation en attente.
Il aide la réception à décider quelles réservations confirmer tout de suite et quel
client appeler d'abord.

Formule (détaillée et justifiée dans docs/algorithme_scoring.md) :

    score_base            = 50
    bonus_fidelite        = min(reservations_terminees × 5, 25)
    penalite_annulations  = min(annulations × 10, 30)
    bonus_urgence         = 15 si jours ≤ 1, 10 si jours ≤ 3, 5 si jours ≤ 7, sinon 0
    bonus_duree           = 5 si duree_heures ≥ 2, sinon 0

    score = clamp(score_base + bonus_fidelite − penalite_annulations
                  + bonus_urgence + bonus_duree, 0, 100)

Niveaux : score ≥ 75 → HAUTE, 50 à 74 → MOYENNE, < 50 → BASSE.

Lancement en développement :  uvicorn scoring_service:app --reload --port 8000
Documentation Swagger :       http://localhost:8000/docs
"""

from fastapi import FastAPI
from pydantic import BaseModel, Field

# ------------------------------------------------------------------------------
# Coefficients of the formula (named constants so they are easy to explain)
# ------------------------------------------------------------------------------
BASE_SCORE = 50                  # neutral client with no history
LOYALTY_POINTS_PER_BOOKING = 5   # +5 per completed booking...
LOYALTY_CAP = 25                 # ...capped at +25
CANCELLATION_POINTS = 10         # -10 per cancellation...
CANCELLATION_CAP = 30            # ...capped at -30
LONG_SLOT_HOURS = 2              # a slot of 2 h or more...
LONG_SLOT_BONUS = 5              # ...earns +5
HIGH_LEVEL_THRESHOLD = 75        # score >= 75  -> HAUTE
MEDIUM_LEVEL_THRESHOLD = 50      # score >= 50  -> MOYENNE (otherwise BASSE)

RECOMMENDATIONS = {
    "HAUTE": "Confirmer immédiatement : client fiable et créneau proche.",
    "MOYENNE": "Confirmer après un appel ou un SMS de rappel au client.",
    "BASSE": "Appeler le client avant de confirmer : risque d'annulation élevé.",
}

app = FastAPI(
    title="PadelPro — Service de scoring",
    version="1.0.0",
    description="Score de priorité de confirmation (0–100) d'une réservation en attente.",
)


# ------------------------------------------------------------------------------
# Contract (French field names, as in the course template)
# ------------------------------------------------------------------------------
class ScoringRequest(BaseModel):
    reservation_id: int = Field(..., ge=1)
    reservations_terminees: int = Field(..., ge=0, le=1000, description="Réservations 'Completed' du client")
    annulations: int = Field(..., ge=0, le=1000, description="Réservations 'Cancelled' du client")
    jours_avant_reservation: int = Field(..., ge=0, le=365, description="Jours entre aujourd'hui et la date réservée")
    duree_heures: float = Field(..., gt=0, le=12, description="Durée du créneau en heures")

    # Example shown in Swagger: the nominal case (expected score 65 / MOYENNE)
    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "reservation_id": 1,
                    "reservations_terminees": 3,
                    "annulations": 1,
                    "jours_avant_reservation": 2,
                    "duree_heures": 1.5,
                }
            ]
        }
    }


class ScoringResponse(BaseModel):
    reservation_id: int
    score_priorite: int = Field(..., ge=0, le=100)
    niveau: str  # "HAUTE" | "MOYENNE" | "BASSE"
    recommandation: str
    details_calcul: dict[str, int]  # every term of the formula, for transparency


# ------------------------------------------------------------------------------
# Pure calculation (no HTTP): tests call these functions directly
# ------------------------------------------------------------------------------
def urgency_bonus(days_before: int) -> int:
    """Bonus d'urgence : plus le créneau est proche, plus il faut décider vite."""
    if days_before <= 1:
        return 15
    if days_before <= 3:
        return 10
    if days_before <= 7:
        return 5
    return 0


def level_for(score: int) -> str:
    """Traduit un score 0–100 en niveau HAUTE / MOYENNE / BASSE."""
    if score >= HIGH_LEVEL_THRESHOLD:
        return "HAUTE"
    if score >= MEDIUM_LEVEL_THRESHOLD:
        return "MOYENNE"
    return "BASSE"


def calculer(request: ScoringRequest) -> ScoringResponse:
    """Applique la formule du score de priorité et renvoie le détail de chaque terme."""
    loyalty_bonus = min(request.reservations_terminees * LOYALTY_POINTS_PER_BOOKING, LOYALTY_CAP)
    cancellation_penalty = min(request.annulations * CANCELLATION_POINTS, CANCELLATION_CAP)
    urgency = urgency_bonus(request.jours_avant_reservation)
    duration_bonus = LONG_SLOT_BONUS if request.duree_heures >= LONG_SLOT_HOURS else 0

    raw_score = BASE_SCORE + loyalty_bonus - cancellation_penalty + urgency + duration_bonus
    # Clamp to 0–100 so the score stays bounded even if coefficients change later
    score = max(0, min(100, raw_score))
    level = level_for(score)

    return ScoringResponse(
        reservation_id=request.reservation_id,
        score_priorite=score,
        niveau=level,
        recommandation=RECOMMENDATIONS[level],
        details_calcul={
            "score_base": BASE_SCORE,
            "bonus_fidelite": loyalty_bonus,
            "penalite_annulations": cancellation_penalty,
            "bonus_urgence": urgency,
            "bonus_duree": duration_bonus,
            "score_brut": raw_score,
        },
    )


# ------------------------------------------------------------------------------
# HTTP routes
# ------------------------------------------------------------------------------
@app.get("/", summary="Vérifier que le service répond")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "PadelPro scoring", "version": "1.0.0"}


@app.post(
    "/calculer-score",
    response_model=ScoringResponse,
    summary="Calculer le score de priorité de confirmation d'une réservation",
)
def calculer_score(request: ScoringRequest) -> ScoringResponse:
    # Pydantic has already validated the body (422 if invalid); we only apply the formula.
    return calculer(request)
