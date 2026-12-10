import json
import os
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from fastapi import HTTPException, status


def _required_setting(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"El servicio de correo no está configurado ({name}).",
        )
    return value


def _email_settings() -> tuple[str, str, str]:
    api_key = _required_setting("RESEND_API_KEY")
    sender = _required_setting("RESEND_FROM_EMAIL")
    frontend_url = _required_setting("FRONTEND_URL")
    parsed_url = urlparse(frontend_url)
    is_https = parsed_url.scheme == "https" and bool(parsed_url.netloc)
    is_local_http = (
        parsed_url.scheme == "http"
        and parsed_url.hostname in {"localhost", "127.0.0.1", "::1"}
    )
    if not is_https and not is_local_http:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "FRONTEND_URL debe usar HTTPS; HTTP solo se permite "
                "para localhost en desarrollo."
            ),
        )
    return api_key, sender, frontend_url


def validate_email_configuration() -> None:
    _email_settings()


def send_password_reset_email(email: str, token: str) -> None:
    api_key, sender, frontend_url = _email_settings()
    reset_url = (
        f"{frontend_url.rstrip('/')}/#recuperar-contrasena?token={token}"
    )
    payload = {
        "from": sender,
        "to": [email],
        "subject": "Restablece tu contraseña de DAZA GameStore",
        "text": (
            "Recibimos una solicitud para cambiar la contraseña de tu cuenta "
            "de DAZA GameStore.\n\n"
            "Para elegir una contraseña nueva, abre este enlace "
            "(válido por 30 minutos):\n"
            f"{reset_url}\n\n"
            "Si no solicitaste este cambio, puedes ignorar este correo."
        ),
    }
    request = Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urlopen(request, timeout=15):
        pass
