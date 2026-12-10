import unittest

from pydantic import ValidationError

from app.schemas import UsuarioCreate, UsuarioUpdate

PROFILE_FIELDS = {
    "apellido": "Lovelace",
    "tipo_documento": "CC",
    "numero_documento": "12345678",
    "direccion": "Calle 1 # 2-3",
    "telefono": "+57 300 1234567",
    "acepta_tratamiento_datos": True,
    "acepta_tratamiento_datos": True,
}


class UserPasswordValidationTests(unittest.TestCase):
    def test_user_names_allow_between_two_and_thirty_characters(self):
        name_at_limit = "A" * 30
        usuario = UsuarioCreate(
            nombre=name_at_limit,
            **PROFILE_FIELDS,
            email="ada@example.com",
            password="ClaveSegura1",
        )
        self.assertEqual(usuario.nombre, name_at_limit)

        for invalid_name in ("A", f"{name_at_limit}A"):
            with self.subTest(nombre_length=len(invalid_name)):
                with self.assertRaises(ValidationError):
                    UsuarioCreate(
                        nombre=invalid_name,
                        **PROFILE_FIELDS,
                        email="ada@example.com",
                        password="ClaveSegura1",
                    )
                with self.assertRaises(ValidationError):
                    UsuarioUpdate(nombre=invalid_name)

    def test_registration_accepts_password_meeting_requirements(self):
        usuario = UsuarioCreate(
            nombre="Ada Lovelace",
            **PROFILE_FIELDS,
            email="ada@example.com",
            password="ClaveSegura1",
        )

        self.assertEqual(usuario.password, "ClaveSegura1")
        self.assertTrue(usuario.acepta_tratamiento_datos)

    def test_registration_rejects_missing_or_denied_data_processing_consent(self):
        registration_data = {
            "nombre": "Ada Lovelace",
            **PROFILE_FIELDS,
            "email": "ada@example.com",
            "password": "ClaveSegura1",
        }

        with self.assertRaises(ValidationError):
            UsuarioCreate(**{
                **registration_data,
                "acepta_tratamiento_datos": False,
            })

        with self.assertRaises(ValidationError):
            UsuarioCreate(**{
                key: value
                for key, value in registration_data.items()
                if key != "acepta_tratamiento_datos"
            })

    def test_registration_rejects_password_missing_a_character_type(self):
        for password in ("solominuscula1", "SOLOMAYUSCULA1", "SinNumero"):
            with self.subTest(password=password):
                with self.assertRaises(ValidationError):
                    UsuarioCreate(
                        nombre="Ada Lovelace",
                        **PROFILE_FIELDS,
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
            **PROFILE_FIELDS,
            email="ada@example.com",
            password=password_at_limit,
        )
        self.assertEqual(len(usuario.password.encode("utf-8")), 72)

        with self.assertRaises(ValidationError):
            UsuarioCreate(
                nombre="Ada Lovelace",
                **PROFILE_FIELDS,
                email="ada@example.com",
                password=password_over_limit,
            )

    def test_registration_requires_complete_profile_and_valid_document_type(self):
        with self.assertRaises(ValidationError):
            UsuarioCreate(
                nombre="Ada",
                email="ada@example.com",
                password="ClaveSegura1",
            )

        with self.assertRaises(ValidationError):
            UsuarioCreate(
                nombre="Ada",
                **{**PROFILE_FIELDS, "tipo_documento": "OTRO"},
                email="ada@example.com",
                password="ClaveSegura1",
            )

        usuario = UsuarioCreate(
            nombre=" Ada ",
            **{**PROFILE_FIELDS, "apellido": " Lovelace ", "telefono": " +57 300 1234567 "},
            email="ada@example.com",
            password="ClaveSegura1",
        )
        self.assertEqual(usuario.nombre, "Ada")
        self.assertEqual(usuario.apellido, "Lovelace")
        self.assertEqual(usuario.telefono, "+57 300 1234567")

    def test_partial_profile_updates_accept_valid_profile_fields(self):
        usuario = UsuarioUpdate(
            apellido=" Lovelace ",
            tipo_documento="CC",
            numero_documento="12345678",
            direccion="Calle 1 # 2-3",
            telefono="+57 300 1234567",
        )

        self.assertEqual(usuario.apellido, "Lovelace")
        self.assertEqual(usuario.tipo_documento, "CC")

        with self.assertRaises(ValidationError):
            UsuarioUpdate(tipo_documento="INVALIDO")


if __name__ == "__main__":
    unittest.main()
