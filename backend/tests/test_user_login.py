import os
import unittest
from unittest.mock import Mock, patch

import jwt
from fastapi import HTTPException

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from app.auth import hash_password
from app.models import Usuario
from app.routes.usuarios import iniciar_sesion_usuario
from app.schemas import UsuarioLogin


class UserLoginTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ,
            {"SECRET_KEY": "test-secret-key-with-at-least-32-bytes"},
        )
        self.environment.start()
        self.addCleanup(self.environment.stop)

    def test_registered_user_can_log_in(self):
        usuario = Usuario(
            id=7,
            nombre="Ana",
            apellido="López",
            tipo_documento="CC",
            numero_documento="12345678",
            direccion="Calle 1 # 2-3",
            telefono="+57 300 1234567",
            email="ana@example.com",
            password_hash=hash_password("password-segura"),
        )
        db = Mock()
        db.scalar.return_value = usuario

        result = iniciar_sesion_usuario(
            UsuarioLogin(email="ana@example.com", password="password-segura"),
            db,
        )

        self.assertEqual(result["user"].email, "ana@example.com")
        self.assertEqual(result["user"].apellido, "López")
        self.assertEqual(result["user"].tipo_documento, "CC")
        self.assertEqual(result["token_type"], "bearer")
        token_payload = jwt.decode(
            result["access_token"],
            os.environ["SECRET_KEY"],
            algorithms=["HS256"],
        )
        self.assertEqual(token_payload["sub"], "7")
        self.assertEqual(token_payload["role"], "user")

    def test_incorrect_password_is_rejected(self):
        usuario = Usuario(
            id=7,
            nombre="Ana",
            apellido="López",
            tipo_documento="CC",
            numero_documento="12345678",
            direccion="Calle 1 # 2-3",
            telefono="+57 300 1234567",
            email="ana@example.com",
            password_hash=hash_password("password-segura"),
        )
        db = Mock()
        db.scalar.return_value = usuario

        with self.assertRaises(HTTPException) as error:
            iniciar_sesion_usuario(
                UsuarioLogin(email="ana@example.com", password="incorrecta"),
                db,
            )

        self.assertEqual(error.exception.status_code, 401)

    def test_existing_user_without_new_profile_fields_can_log_in(self):
        usuario = Usuario(
            id=9,
            nombre="Eva",
            email="eva@example.com",
            password_hash=hash_password("password-segura"),
        )
        db = Mock()
        db.scalar.return_value = usuario

        result = iniciar_sesion_usuario(
            UsuarioLogin(email="eva@example.com", password="password-segura"),
            db,
        )

        self.assertIsNone(result["user"].apellido)
        self.assertIsNone(result["user"].numero_documento)

    def test_unknown_email_is_rejected(self):
        db = Mock()
        db.scalar.return_value = None

        with self.assertRaises(HTTPException) as error:
            iniciar_sesion_usuario(
                UsuarioLogin(email="ana@example.com", password="password-segura"),
                db,
            )

        self.assertEqual(error.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
