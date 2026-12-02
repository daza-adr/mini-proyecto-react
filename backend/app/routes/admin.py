from fastapi import APIRouter, Depends

from ..schemas import AdminLogin
from ..security import ACCESS_TOKEN_MINUTES, authenticate_admin

router = APIRouter(prefix="/admin", tags=["administración"])


@router.post("/login")
def iniciar_sesion(datos: AdminLogin):
    token = authenticate_admin(datos.username, datos.password)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
    }
