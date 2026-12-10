import hmac
import os
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError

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
