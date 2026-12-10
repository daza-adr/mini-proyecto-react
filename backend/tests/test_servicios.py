import os
import unittest

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Servicio
from app.routes.servicios import (
    crear_servicio,
    desactivar_servicio,
    listar_servicios,
    ver_servicio,
)
from app.schemas import ServicioCreate


class ServiceRouteTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        self.db.add_all([
            Servicio(
                id=1,
                nombre="Asesoría",
                descripcion="Ayuda para elegir un juego.",
                caracteristicas_json='["Por género"]',
                condiciones="Servicio de demostración.",
                activo=True,
            ),
            Servicio(
                id=2,
                nombre="Servicio desactivado",
                descripcion="No debe mostrarse públicamente.",
                caracteristicas_json="[]",
                condiciones="No disponible.",
                activo=False,
            ),
        ])
        self.db.commit()

    def test_public_service_list_only_returns_active_services(self):
        services = listar_servicios(self.db)

        self.assertEqual([service["nombre"] for service in services], ["Asesoría"])

    def test_public_detail_hides_deactivated_services(self):
        with self.assertRaises(HTTPException) as error:
            ver_servicio(2, self.db)

        self.assertEqual(error.exception.status_code, 404)

    def test_admin_delete_deactivates_instead_of_removing_record(self):
        desactivar_servicio(1, self.db)

        self.assertIsNotNone(self.db.get(Servicio, 1))
        self.assertFalse(self.db.get(Servicio, 1).activo)
        self.assertEqual(listar_servicios(self.db), [])

    def test_create_persists_service_features_as_json_and_returns_list(self):
        service = crear_servicio(
            ServicioCreate(
                nombre="Novedades",
                descripcion="Noticias y recomendaciones.",
                caracteristicas=["Nuevos juegos", "Recomendaciones"],
                condiciones="Servicio de demostración.",
            ),
            self.db,
        )

        self.assertEqual(
            service["caracteristicas"],
            ["Nuevos juegos", "Recomendaciones"],
        )
        self.assertEqual(
            self.db.get(Servicio, service["id"]).caracteristicas_json,
            '["Nuevos juegos", "Recomendaciones"]',
        )


if __name__ == "__main__":
    unittest.main()
