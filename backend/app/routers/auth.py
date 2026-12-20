from fastapi import APIRouter, Depends, Response, status
from fastapi.security import HTTPAuthorizationCredentials

from app.dependencies import bearer_scheme, get_auth_service, get_current_admin
from app.routers.errors import ERROR_RESPONSES
from app.schemas.admin import AdminRead, LoginRequest, LoginResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["Connexion staff"], responses=ERROR_RESPONSES)


@router.post("/login", response_model=LoginResponse, summary="Se connecter (renvoie un jeton à envoyer dans Authorization: Bearer)")
def login(data: LoginRequest, auth: AuthService = Depends(get_auth_service)):
    return auth.login(data.username, data.password)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Se déconnecter (le jeton n'est plus valable)")
def logout(
    admin: AdminRead = Depends(get_current_admin),  # 401 if the token is not valid
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    auth: AuthService = Depends(get_auth_service),
):
    auth.logout(credentials.credentials)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=AdminRead, summary="Compte connecté (identifiant et rôle)")
def me(admin: AdminRead = Depends(get_current_admin)):
    return admin
