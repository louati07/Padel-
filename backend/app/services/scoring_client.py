"""HTTP client of the scoring micro-service (ai_service)."""

import httpx

from app.exceptions import ScoringUnavailableError


class ScoringClient:
    def __init__(self, base_url: str, timeout_seconds: float = 3.0) -> None:
        # In Docker the URL is http://ai-service:8000 (service name), never localhost
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds

    def compute_score(self, payload: dict) -> dict:
        """POST /calculer-score. Any network error, timeout or error status -> ScoringUnavailableError."""
        try:
            response = httpx.post(f"{self.base_url}/calculer-score", json=payload, timeout=self.timeout_seconds)
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise ScoringUnavailableError("Service de scoring indisponible") from error
        return response.json()
