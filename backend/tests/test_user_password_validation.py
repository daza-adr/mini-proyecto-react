import unittest

from pydantic import ValidationError

from app.schemas import UsuarioCreate, UsuarioUpdate


class UserPasswordValidationTests(unittest.TestCase):
    def test_registration_accepts_password_meeting_requirements(self):
        usuario = UsuarioCreate(
            nombre="Ada Lovelace",
            email="ada@example.com",
            password="ClaveSegura1",
        )

        self.assertEqual(usuario.password, "ClaveSegura1")

    def test_registration_rejects_password_missing_a_character_type(self):
        for password in ("solominuscula1", "SOLOMAYUSCULA1", "SinNumero"):
            with self.subTest(password=password):
                with self.assertRaises(ValidationError):
                    UsuarioCreate(
                        nombre="Ada Lovelace",
                        email="ada@example.com",
                        password=password,
                    )

    def test_password_updates_use_the_same_requirements(self):
        with self.assertRaises(ValidationError):
            UsuarioUpdate(password="sinmayuscula1")

        usuario = UsuarioUpdate(password="NuevaClave1")
        self.assertEqual(usuario.password, "NuevaClave1")

    def test_registration_enforces_the_utf8_byte_limit(self):
        password_at_limit = "Aa1" + "é" * 34 + "a"
        password_over_limit = "Aa1" + "é" * 34 + "ab"

        usuario = UsuarioCreate(
            nombre="Ada Lovelace",
            email="ada@example.com",
            password=password_at_limit,
        )
        self.assertEqual(len(usuario.password.encode("utf-8")), 72)

        with self.assertRaises(ValidationError):
            UsuarioCreate(
                nombre="Ada Lovelace",
                email="ada@example.com",
                password=password_over_limit,
            )


if __name__ == "__main__":
    unittest.main()
