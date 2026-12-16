from app.exceptions import ConflictError, NotFoundError
from app.models import Court
from app.repositories.court_repository import CourtRepository
from app.schemas.court import CourtCreate, CourtRead, CourtUpdate


class CourtService:
    def __init__(self, courts: CourtRepository) -> None:
        self.courts = courts

    def list_all(self, active: bool | None = None) -> list[CourtRead]:
        return [CourtRead.model_validate(court) for court in self.courts.find_all(active)]

    def get(self, court_id: int) -> CourtRead:
        return CourtRead.model_validate(self._get_or_404(court_id))

    def create(self, data: CourtCreate) -> CourtRead:
        name = data.name.strip()
        if self.courts.get_by_name(name):  # R14
            raise ConflictError(f"Un terrain nommé « {name} » existe déjà.")
        court = Court(**data.model_dump(exclude={"name"}), name=name)
        return CourtRead.model_validate(self.courts.save(court))

    def update(self, court_id: int, data: CourtUpdate) -> CourtRead:
        court = self._get_or_404(court_id)
        name = data.name.strip()
        same_name = self.courts.get_by_name(name)
        if same_name and same_name.id != court_id:  # R14, ignoring the court itself
            raise ConflictError(f"Un terrain nommé « {name} » existe déjà.")
        court.name = name
        court.surface_type = data.surface_type
        court.hourly_rate = data.hourly_rate
        court.is_active = data.is_active
        court.image_url = data.image_url
        return CourtRead.model_validate(self.courts.save(court))

    def delete(self, court_id: int) -> None:
        court = self._get_or_404(court_id)
        if self.courts.has_reservations(court_id):  # R13 (FK ON DELETE RESTRICT)
            raise ConflictError("Ce terrain a des réservations : impossible de le supprimer. Désactivez-le plutôt.")
        self.courts.delete(court)

    def _get_or_404(self, court_id: int) -> Court:
        court = self.courts.get(court_id)
        if court is None:
            raise NotFoundError(f"Terrain #{court_id} introuvable.")
        return court
