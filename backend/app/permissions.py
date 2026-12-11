from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .database import get_db
from .models import ConfiguracionPermisos, PermisosEmpleado, PermisosUsuario
from .schemas import PermisosResponse
from .security import get_optional_current_user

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


def serialize_account_permissions(
    settings,
    fields,
    defaults: dict[str, bool] | None = None,
) -> dict[str, bool]:
    if settings is not None:
        return {field: bool(getattr(settings, field)) for field in fields}
    if defaults is not None:
        return {field: bool(defaults.get(field, True)) for field in fields}
    return {field: True for field in fields}


def customer_account_permission_enabled(
    db: Session,
    user_id: int,
    feature: str,
) -> bool:
    permission_field = CUSTOMER_PERMISSION_FIELDS.get(feature)
    if permission_field is None:
        raise ValueError(f"Unknown customer feature: {feature}")
    settings = db.get(PermisosUsuario, user_id)
    if settings is not None:
        return bool(getattr(settings, permission_field))
    return bool(getattr(get_permission_settings(db), permission_field))


@router.get("/configuracion", response_model=PermisosResponse)
def consultar_permisos(db: Session = Depends(get_db)):
    return serialize_permissions(get_permission_settings(db))


def require_customer_feature(feature: str):
    permission_field = CUSTOMER_PERMISSION_FIELDS.get(feature)
    if permission_field is None:
        raise ValueError(f"Unknown customer feature: {feature}")

    def dependency(
        db: Session = Depends(get_db),
        user_id: int | None = Depends(get_optional_current_user),
    ):
        global_settings = get_permission_settings(db)
        account_settings = (
            db.get(PermisosUsuario, user_id)
            if user_id is not None
            else None
        )
        enabled = (
            bool(getattr(account_settings, permission_field))
            if account_settings is not None
            else bool(getattr(global_settings, permission_field))
        )
        if not enabled:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "El administrador desactivó esta función para tu cuenta."
                    if account_settings is not None
                    else "Esta función no está habilitada para las cuentas sin permisos individuales."
                ),
            )

    return dependency
