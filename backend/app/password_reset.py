import os
import smtplib
import ssl
from email.message import EmailMessage
from urllib.parse import urlparse

from fastapi import HTTPException, status


def _required_setting(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"El servicio de correo no está configurado ({name}).",
        )
    return value


def _email_settings() -> tuple[str, int, str, str, str, str]:
    host = _required_setting("SMTP_HOST")
    username = _required_setting("SMTP_USERNAME")
    password = _required_setting("SMTP_PASSWORD")
    sender = _required_setting("SMTP_FROM_EMAIL")
    frontend_url = _required_setting("FRONTEND_URL")
    parsed_url = urlparse(frontend_url)
    if parsed_url.scheme not in {"http", "https"} or not parsed_url.netloc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="FRONTEND_URL debe ser una URL HTTP o HTTPS válida.",
        )

    try:
        port = int(_required_setting("SMTP_PORT"))
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMTP_PORT debe ser un número válido.",
        ) from error
    if not 1 <= port <= 65535:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMTP_PORT debe ser un número válido.",
        )
    return host, port, username, password, sender, frontend_url


def validate_email_configuration() -> None:
    _email_settings()


def send_password_reset_email(email: str, token: str) -> None:
    host, port, username, password, sender, frontend_url = _email_settings()

    reset_url = (
        f"{frontend_url.rstrip('/')}/#recuperar-contrasena?token={token}"
    )
    message = EmailMessage()
    message["Subject"] = "Restablece tu contraseña de DAZA GameStore"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        "Recibimos una solicitud para cambiar la contraseña de tu cuenta "
        "de DAZA GameStore.\n\n"
        f"Para elegir una contraseña nueva, abre este enlace (válido por 30 minutos):\n"
        f"{reset_url}\n\n"
        "Si no solicitaste este cambio, puedes ignorar este correo."
    )

    with smtplib.SMTP(host, port, timeout=15) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(username, password)
        smtp.send_message(message)
