from fastapi import APIRouter, Depends

from app.dependencies import get_current_admin, get_stats_service
from app.schemas.stats import DashboardStats
from app.services.stats_service import StatsService

router = APIRouter(prefix="/api/stats", tags=["Statistiques"], dependencies=[Depends(get_current_admin)])


@router.get("/dashboard", response_model=DashboardStats, summary="Indicateurs du tableau de bord staff")
def dashboard(service: StatsService = Depends(get_stats_service)):
    return service.dashboard()
