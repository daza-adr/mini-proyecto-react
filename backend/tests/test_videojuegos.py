import os
import unittest
from unittest.mock import Mock

from pydantic import ValidationError

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from app.schemas import VideojuegoCreate
from app.models import EstadoCatalogo, Videojuego
from app.seed import DEFAULT_VIDEOJUEGOS, seed_videojuegos


class VideojuegoSchemaTests(unittest.TestCase):
    def test_strips_text_and_accepts_public_image_urls(self):
        videojuego = VideojuegoCreate(
            nombre="  Juego nuevo  ",
            plataforma=" PS5 ",
            genero=" Aventura ",
            anio=2025,
            descripcion="  Una aventura nueva. ",
            imagen_url=" https://images.example.com/game.jpg ",
            precio_referencia=100000,
            precio_tienda=80000,
        )

        self.assertEqual(videojuego.nombre, "Juego nuevo")
        self.assertEqual(videojuego.imagen_url, "https://images.example.com/game.jpg")

    def test_rejects_non_public_image_urls(self):
        with self.assertRaises(ValidationError):
            VideojuegoCreate(
                nombre="Juego nuevo",
                plataforma="PS5",
                genero="Aventura",
                anio=2025,
                descripcion="Una aventura nueva.",
                imagen_url="javascript:alert(1)",
                precio_referencia=100000,
                precio_tienda=80000,
            )

    def test_rejects_invalid_year_and_non_positive_prices(self):
        for field, value in (("anio", 1960), ("precio_tienda", 0)):
            with self.subTest(field=field):
                values = {
                    "nombre": "Juego nuevo",
                    "plataforma": "PS5",
                    "genero": "Aventura",
                    "anio": 2025,
                    "descripcion": "Una aventura nueva.",
                    "imagen_url": "https://images.example.com/game.jpg",
                    "precio_referencia": 100000,
                    "precio_tienda": 80000,
                }
                values[field] = value
                with self.assertRaises(ValidationError):
                    VideojuegoCreate(**values)


class VideojuegoSeedTests(unittest.TestCase):
    def test_seeds_current_catalog_only_when_table_is_empty(self):
        db = Mock()
        db.get.return_value = None
        inserted = []
        db.add_all.side_effect = lambda games: inserted.extend(games)
        db.add.side_effect = lambda state: inserted.append(state)

        seed_videojuegos(db)

        self.assertEqual(sum(isinstance(item, Videojuego) for item in inserted), 8)
        self.assertTrue(any(isinstance(item, EstadoCatalogo) for item in inserted))
        self.assertEqual(len(DEFAULT_VIDEOJUEGOS), 8)
        db.commit.assert_called_once()

    def test_does_not_reseed_after_catalog_has_been_initialized(self):
        db = Mock()
        db.get.return_value = EstadoCatalogo(id=1)

        seed_videojuegos(db)

        db.add_all.assert_not_called()
        db.commit.assert_not_called()


if __name__ == "__main__":
    unittest.main()
