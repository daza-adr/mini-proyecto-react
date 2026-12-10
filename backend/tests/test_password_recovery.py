import hashlib
import os
import time
import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from app.auth import verify_password
from app.models import PasswordResetToken, Usuario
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
                "SMTP_HOST": "smtp.example.com",
                "SMTP_PORT": "587",
                "SMTP_USERNAME": "mailer@example.com",
                "SMTP_PASSWORD": "test-password",
                "SMTP_FROM_EMAIL": "mailer@example.com",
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
        db.get.return_value = user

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
