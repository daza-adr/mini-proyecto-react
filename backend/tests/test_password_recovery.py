import hashlib
import json
import os
import time
import unittest
from types import SimpleNamespace
from urllib.error import HTTPError
from unittest.mock import Mock, patch

from fastapi import HTTPException

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from app.auth import verify_password
from app.models import PasswordResetToken, PermisosUsuario, Usuario
from app.password_reset import send_password_reset_email, validate_email_configuration
from app.routes.usuarios import (
    PASSWORD_RESET_TOKEN_SECONDS,
    restablecer_contrasena,
    solicitar_recuperacion,
)
from app.schemas import PasswordResetConfirm, PasswordResetRequest


class PasswordRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ,
            {
                "RESEND_API_KEY": "test-api-key",
                "RESEND_FROM_EMAIL": "DAZA <noreply@example.com>",
                "FRONTEND_URL": "https://store.example.com",
            },
        )
        self.environment.start()
        self.addCleanup(self.environment.stop)

    def test_request_sends_one_time_link_and_returns_generic_message(self):
        user = Usuario(id=7, email="ana@example.com")
        db = Mock()
        db.scalar.return_value = user

        with patch("app.routes.usuarios.send_password_reset_email") as send_email:
            result = solicitar_recuperacion(
                PasswordResetRequest(email="ana@example.com"),
                db,
            )

        token = send_email.call_args.args[1]
        reset_record = db.add.call_args.args[0]
        self.assertEqual(send_email.call_args.args[0], user.email)
        self.assertEqual(
            reset_record.token_hash,
            hashlib.sha256(token.encode("utf-8")).hexdigest(),
        )
        self.assertEqual(reset_record.user_id, user.id)
        self.assertGreaterEqual(
            reset_record.expires_at,
            int(time.time()) + PASSWORD_RESET_TOKEN_SECONDS - 1,
        )
        self.assertIn("Si existe una cuenta", result["message"])

    def test_reset_email_is_sent_through_resend_https_api(self):
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=None)

        with patch("app.password_reset.urlopen", return_value=response) as urlopen_mock:
            send_password_reset_email("ana@example.com", "reset-token")

        request = urlopen_mock.call_args.args[0]
        payload = json.loads(request.data.decode("utf-8"))
        self.assertEqual(request.full_url, "https://api.resend.com/emails")
        self.assertEqual(request.get_method(), "POST")
        self.assertEqual(request.get_header("Authorization"), "Bearer test-api-key")
        self.assertEqual(payload["from"], "DAZA <noreply@example.com>")
        self.assertEqual(payload["to"], ["ana@example.com"])
        self.assertIn(
            "https://store.example.com/#recuperar-contrasena?token=reset-token",
            payload["text"],
        )
        self.assertEqual(urlopen_mock.call_args.kwargs["timeout"], 15)

    def test_password_reset_allows_http_only_for_local_development(self):
        with patch.dict(os.environ, {"FRONTEND_URL": "http://localhost:5173"}):
            validate_email_configuration()

        with patch.dict(os.environ, {"FRONTEND_URL": "http://store.example.com"}):
            with self.assertRaises(HTTPException) as error:
                validate_email_configuration()

        self.assertEqual(error.exception.status_code, 503)

    def test_unknown_email_returns_same_message_without_sending_email(self):
        db = Mock()
        db.scalar.return_value = None

        with patch("app.routes.usuarios.send_password_reset_email") as send_email:
            result = solicitar_recuperacion(
                PasswordResetRequest(email="missing@example.com"),
                db,
            )

        send_email.assert_not_called()
        self.assertIn("Si existe una cuenta", result["message"])

    def test_failed_email_delivery_removes_the_new_reset_token(self):
        user = Usuario(id=7, email="ana@example.com")
        db = Mock()
        db.scalar.return_value = user

        with self.assertLogs("app.routes.usuarios", level="ERROR"):
            with patch(
                "app.routes.usuarios.send_password_reset_email",
                side_effect=OSError("Resend unavailable"),
            ):
                with self.assertRaises(HTTPException) as error:
                    solicitar_recuperacion(
                        PasswordResetRequest(email="ana@example.com"),
                        db,
                    )

        self.assertEqual(error.exception.status_code, 503)
        self.assertIn("conectar", error.exception.detail)
        self.assertEqual(db.execute.call_count, 2)
        self.assertEqual(db.commit.call_count, 2)

    def test_resend_rejection_reports_remitter_configuration_without_leaking_provider_data(self):
        user = Usuario(id=7, email="ana@example.com")
        db = Mock()
        db.scalar.return_value = user
        provider_error = HTTPError(
            "https://api.resend.com/emails",
            403,
            "Forbidden",
            {},
            None,
        )

        with self.assertLogs("app.routes.usuarios", level="ERROR"):
            with patch(
                "app.routes.usuarios.send_password_reset_email",
                side_effect=provider_error,
            ):
                with self.assertRaises(HTTPException) as error:
                    solicitar_recuperacion(
                        PasswordResetRequest(email="ana@example.com"),
                        db,
                    )

        self.assertEqual(error.exception.status_code, 503)
        self.assertIn("RESEND_FROM_EMAIL", error.exception.detail)
        self.assertNotIn("Forbidden", error.exception.detail)
        self.assertEqual(db.execute.call_count, 2)
        self.assertEqual(db.commit.call_count, 2)

    def test_reset_updates_password_and_consumes_token(self):
        token = "single-use-reset-token"
        user = Usuario(id=7, email="ana@example.com", password_hash="old-hash")
        reset_record = PasswordResetToken(
            token_hash=hashlib.sha256(token.encode("utf-8")).hexdigest(),
            user_id=user.id,
            expires_at=int(time.time()) + 60,
        )
        db = Mock()
        db.scalar.return_value = reset_record
        db.get.side_effect = lambda model, _key: (
            user if model is Usuario
            else SimpleNamespace(cliente_registro_inicio_sesion=True)
            if model is PermisosUsuario
            else None
        )

        result = restablecer_contrasena(
            PasswordResetConfirm(token=token, password="NuevaClave123"),
            db,
        )

        self.assertTrue(verify_password("NuevaClave123", user.password_hash))
        db.delete.assert_called_once_with(reset_record)
        db.commit.assert_called_once()
        self.assertIn("correctamente", result["message"])

    def test_expired_token_is_deleted_and_rejected(self):
        reset_record = PasswordResetToken(
            token_hash=hashlib.sha256(b"expired-token").hexdigest(),
            user_id=7,
            expires_at=int(time.time()) - 1,
        )
        db = Mock()
        db.scalar.return_value = reset_record

        with self.assertRaises(HTTPException) as error:
            restablecer_contrasena(
                PasswordResetConfirm(
                    token="expired-token",
                    password="NuevaClave123",
                ),
                db,
            )

        self.assertEqual(error.exception.status_code, 400)
        db.delete.assert_called_once_with(reset_record)
        db.commit.assert_called_once()

    def test_password_reset_requires_registration_password_rules(self):
        with self.assertRaises(ValueError):
            PasswordResetConfirm(token="valid-token", password="weak-password")


if __name__ == "__main__":
    unittest.main()
