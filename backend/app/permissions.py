from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .database import get_db
from .models import ConfiguracionPermisos
from .schemas import PermisosResponse

router = APIRouter(tags=["permisos"])

EMPLOYEE_PERMISSION_FIELDS = {
    "dashboard": "empleado_dashboard",
    "orders": "empleado_pedidos",
    "catalog": "empleado_catalogo",
    "customers": "empleado_clientes",
    "services": "empleado_servicios",
}

CUSTOMER_PERMISSION_FIELDS = {
    "registration_login": "cliente_registro_inicio_sesion",
    "shopping": "cliente_compras",
    "order_history": "cliente_historial_pedidos",
    "chatbot": "cliente_chatbot",
}


def get_permission_settings(db: Session) -> ConfiguracionPermisos:
    settings = db.get(ConfiguracionPermisos, 1)
    if settings is None:
        settings = ConfiguracionPermisos(id=1)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def serialize_permissions(settings: ConfiguracionPermisos) -> dict[str, bool]:
    return {
        field: bool(getattr(settings, field))
        for field in (
            *EMPLOYEE_PERMISSION_FIELDS.values(),
            *CUSTOMER_PERMISSION_FIELDS.values(),
        )
    }


@router.get("/configuracion", response_model=PermisosResponse)
def consultar_permisos(db: Session = Depends(get_db)):
    return serialize_permissions(get_permission_settings(db))


def require_customer_feature(feature: str):
    permission_field = CUSTOMER_PERMISSION_FIELDS.get(feature)
    if permission_field is None:
        raise ValueError(f"Unknown customer feature: {feature}")

    def dependency(db: Session = Depends(get_db)):
        settings = get_permission_settings(db)
        if not getattr(settings, permission_field):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Esta función está desactivada por el administrador.",
            )

    return dependency
