import os
import json
import unittest
from datetime import datetime, timezone
from io import BytesIO
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import OrdenPago, Servicio, Usuario, Videojuego
from app.routes.chatbot import consultar_preguntas_frecuentes, procesar_consulta
from fastapi import HTTPException
from app.schemas import ChatbotConsulta


class ChatbotRouteTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        self.db.add_all([
            Usuario(
                id=7,
                nombre="Ana",
                email="ana@example.com",
                password_hash="hash",
            ),
            Usuario(
                id=8,
                nombre="Luis",
                email="luis@example.com",
                password_hash="hash",
            ),
            Videojuego(
                id=1,
                nombre="Astro Bot",
                plataforma="PS5",
                genero="Plataformas",
                anio=2024,
                descripcion="Una aventura de plataformas.",
                imagen_url="https://example.com/astro.jpg",
                precio_referencia=299900,
                precio_tienda=229900,
            ),
            Servicio(
                id=1,
                nombre="Asesoría",
                descripcion="Ayuda para elegir un juego.",
                caracteristicas_json='["Recomendaciones por género"]',
                condiciones="Servicio de demostración.",
                precio_centavos=None,
                icono="◈",
                activo=True,
            ),
            OrdenPago(
                referencia="ana-approved",
                usuario_id=7,
                fecha_creacion=datetime(2026, 1, 10, tzinfo=timezone.utc),
                estado_pedido="PROCESSING",
                monto_centavos=25000000,
                estado="APPROVED",
                detalle_pedido="[]",
            ),
            OrdenPago(
                referencia="luis-pending",
                usuario_id=8,
                fecha_creacion=datetime(2026, 1, 11, tzinfo=timezone.utc),
                estado_pedido="PENDING",
                monto_centavos=10000000,
                estado="PENDING",
                detalle_pedido="[]",
            ),
        ])
        self.db.commit()

    def test_faq_endpoint_returns_prompts_for_frontend(self):
        result = consultar_preguntas_frecuentes()

        self.assertTrue(result["preguntas_frecuentes"])
        self.assertTrue(all(
            isinstance(item["pregunta"], str)
            for item in result["preguntas_frecuentes"]
        ))

    def test_product_answer_uses_current_database_price_and_details(self):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Cuál es el precio de Astro Bot?"),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("Astro Bot", result["respuesta"])
        self.assertIn("$ 229.900", result["respuesta"])
        self.assertIn("Una aventura de plataformas.", result["respuesta"])

    def test_general_price_faq_returns_catalog_products(self):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Cuál es el precio y la disponibilidad?"),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("Astro Bot", result["respuesta"])
        self.assertIn("demostración", result["respuesta"])

    def test_service_answer_reads_published_services(self):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Qué servicios ofrecen?"),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("Asesoría", result["respuesta"])
        self.assertIn("Recomendaciones por género", result["respuesta"])
        self.assertIn("Servicio de demostración.", result["respuesta"])

    def test_order_answer_only_discloses_the_authenticated_users_orders(self):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Cuál es el estado de mis pedidos?"),
            usuario_id=7,
            db=self.db,
        )

        self.assertIn("ana-approved", result["respuesta"])
        self.assertNotIn("luis-pending", result["respuesta"])

    def test_order_answer_does_not_disclose_orders_without_authentication(self):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Cuál es el estado de mi pedido?"),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("cuenta autenticada", result["respuesta"])
        self.assertNotIn("ana-approved", result["respuesta"])
        self.assertNotIn("luis-pending", result["respuesta"])

    @patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"})
    @patch("app.routes.chatbot.urlopen")
    def test_unmatched_question_uses_gemini_without_account_or_order_data(self, mocked_urlopen):
        mocked_urlopen.return_value = BytesIO(
            b'{"candidates":[{"content":{"parts":[{"text":"La materia oscura es un tema de cosmologia."}]}}]}',
        )

        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Qué es la materia oscura?"),
            usuario_id=7,
            db=self.db,
        )

        self.assertIn("materia oscura", result["respuesta"])
        request = mocked_urlopen.call_args.args[0]
        self.assertIn("key=test-key", request.full_url)
        self.assertEqual(
            json.loads(request.data)["contents"],
            [{"role": "user", "parts": [{"text": "¿Qué es la materia oscura?"}]}],
        )

    @patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"})
    @patch("app.routes.chatbot.urlopen")
    def test_unmatched_question_sends_recent_conversation_context(self, mocked_urlopen):
        mocked_urlopen.return_value = BytesIO(
            b'{"candidates":[{"content":{"parts":[{"text":"Claro, puedo continuar explicandolo."}]}}]}',
        )

        result = procesar_consulta(
            ChatbotConsulta(
                pregunta="¿Puedes explicarlo más?",
                historial=[
                    {"rol": "user", "texto": "¿Qué son los agujeros negros?"},
                    {"rol": "assistant", "texto": "Son regiones donde la gravedad es muy intensa."},
                ],
            ),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("continuar", result["respuesta"])
        request = mocked_urlopen.call_args.args[0]
        contents = json.loads(request.data)["contents"]
        self.assertEqual(contents[0]["role"], "user")
        self.assertEqual(contents[1]["role"], "model")
        self.assertEqual(contents[2]["role"], "user")

    @patch.dict(os.environ, {}, clear=True)
    @patch("app.routes.chatbot.urlopen")
    def test_unmatched_question_uses_local_simulation_without_gemini(self, mocked_urlopen):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Qué es la materia oscura?"),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("modo simulado", result["respuesta"])
        self.assertIn("materia oscura", result["respuesta"])
        mocked_urlopen.assert_not_called()

    @patch("app.routes.chatbot.urlopen")
    def test_programmed_answer_does_not_call_gemini(self, mocked_urlopen):
        result = procesar_consulta(
            ChatbotConsulta(pregunta="¿Cuál es el precio de Astro Bot?"),
            usuario_id=None,
            db=self.db,
        )

        self.assertIn("Astro Bot", result["respuesta"])
        mocked_urlopen.assert_not_called()


if __name__ == "__main__":
    unittest.main()
