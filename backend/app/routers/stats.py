from fastapi import APIRouter, Depends, Query

from app.dependencies import get_current_admin, get_stats_service
from app.schemas.stats import DashboardStats, TopClient
from app.services.stats_service import StatsService

router = APIRouter(prefix="/api/stats", tags=["Statistiques"], dependencies=[Depends(get_current_admin)])


@router.get("/dashboard", response_model=DashboardStats, summary="Indicateurs du tableau de bord staff")
def dashboard(service: StatsService = Depends(get_stats_service)):
    return service.dashboard()


@router.get(
    "/top-clients",
    response_model=list[TopClient],
    summary="Meilleurs clients : le plus de réservations confirmées ou terminées",
)
def top_clients(limit: int = Query(5, ge=1, le=20), service: StatsService = Depends(get_stats_service)):
    return service.top_clients(limit)
