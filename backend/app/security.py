import hmac
import os
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from .database import get_db
from .models import Empleado

bearer_scheme = HTTPBearer(auto_error=False)
ACCESS_TOKEN_MINUTES = 60


def _required_setting(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"La variable de entorno {name} no está configurada.",
        )
    return value


def _secret_key() -> str:
    secret_key = _required_setting("SECRET_KEY")
    if len(secret_key.encode("utf-8")) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SECRET_KEY debe tener al menos 32 bytes.",
        )
    return secret_key


def create_admin_token(username: str) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    return jwt.encode(
        {"sub": username, "role": "admin", "exp": expires_at},
        _secret_key(),
        algorithm="HS256",
    )


def create_user_token(user_id: int) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    return jwt.encode(
        {"sub": str(user_id), "role": "user", "exp": expires_at},
        _secret_key(),
        algorithm="HS256",
    )


def create_employee_token(employee_id: int) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    return jwt.encode(
        {"sub": str(employee_id), "role": "employee", "exp": expires_at},
        _secret_key(),
        algorithm="HS256",
    )


def authenticate_admin(username: str, password: str) -> str:
    configured_username = _required_setting("ADMIN_USERNAME")
    configured_password = _required_setting("ADMIN_PASSWORD")
    username_matches = hmac.compare_digest(
        username.encode("utf-8"),
        configured_username.encode("utf-8"),
    )
    password_matches = hmac.compare_digest(
        password.encode("utf-8"),
        configured_password.encode("utf-8"),
    )
    if not username_matches or not password_matches:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return create_admin_token(configured_username)


def get_current_admin(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> str:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Debes iniciar sesión como administrador.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            _secret_key(),
            algorithms=["HS256"],
        )
    except InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión de administrador no es válida o ha caducado.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    username = payload.get("sub")
    if (
        payload.get("role") != "admin"
        or not isinstance(username, str)
        or not hmac.compare_digest(username, _required_setting("ADMIN_USERNAME"))
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión no pertenece al administrador configurado.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return username


def get_current_employee(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
    db: Session = Depends(get_db),
) -> Empleado:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Debes iniciar sesión como empleado.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            _secret_key(),
            algorithms=["HS256"],
        )
    except InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión de empleado no es válida o ha caducado.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    employee_id = payload.get("sub")
    if payload.get("role") != "employee" or not isinstance(employee_id, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión no pertenece a una cuenta de empleado.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        parsed_employee_id = int(employee_id)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión de empleado no es válida.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error
    employee = db.get(Empleado, parsed_employee_id)
    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta de empleado ya no está disponible.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return employee


def get_current_staff(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
    db: Session = Depends(get_db),
) -> dict[str, object]:
    if credentials is None:
        get_current_admin(credentials)

    try:
        payload = jwt.decode(
            credentials.credentials,
            _secret_key(),
            algorithms=["HS256"],
        )
    except InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión no es válida o ha caducado.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    if payload.get("role") == "admin":
        return {"role": "admin", "username": get_current_admin(credentials)}
    if payload.get("role") == "employee":
        employee = get_current_employee(credentials, db)
        return {"role": "employee", "employee": employee}
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="La sesión no pertenece al equipo de administración.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def require_staff_permission(permission: str):
    from .permissions import EMPLOYEE_PERMISSION_FIELDS, get_permission_settings
    from .models import PermisosEmpleado

    permission_field = EMPLOYEE_PERMISSION_FIELDS.get(permission)
    if permission_field is None:
        raise ValueError(f"Unknown employee permission: {permission}")

    def dependency(
        staff: dict = Depends(get_current_staff),
        db: Session = Depends(get_db),
    ) -> dict[str, object]:
        if staff["role"] == "admin":
            return staff
        settings = get_permission_settings(db)
        account_settings = db.get(PermisosEmpleado, staff["employee"].id)
        enabled = (
            bool(getattr(account_settings, permission_field))
            if account_settings is not None
            else bool(getattr(settings, permission_field))
        )
        if not enabled:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "El administrador desactivó esta función para tu cuenta."
                    if account_settings is not None
                    else "Esta función no está habilitada para las cuentas de empleado sin permisos individuales."
                ),
            )
        return staff

    return dependency


def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> int:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Debes iniciar sesión para consultar tus pedidos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            _secret_key(),
            algorithms=["HS256"],
        )
    except InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión de usuario no es válida o ha caducado.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    user_id = payload.get("sub")
    if payload.get("role") != "user" or not isinstance(user_id, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión no pertenece a una cuenta de cliente.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        parsed_user_id = int(user_id)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión de usuario no es válida.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error
    if parsed_user_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión de usuario no es válida.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return parsed_user_id


def get_optional_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> int | None:
    if credentials is None:
        return None
    return get_current_user(credentials)
