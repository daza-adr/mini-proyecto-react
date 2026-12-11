import os
import unittest
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from fastapi import HTTPException

from app.models import OrdenPago, Usuario
from app.routes.checkout import (
    consultar_pago,
    crear_sesion_checkout,
    simular_pago,
)
from app.schemas import CheckoutItem, CheckoutRequest


class CheckoutRequestTests(unittest.TestCase):
    def test_normalizes_email_and_rejects_duplicate_products(self):
        request = CheckoutRequest(
            nombre_completo="  Cliente de prueba  ",
            email="  STORE@example.com ",
            telefono="3001234567",
            direccion="  Calle 1 # 2-3  ",
            ciudad=" Bogotá ",
            departamento=" Cundinamarca ",
            items=[CheckoutItem(product_id=1, quantity=2)],
        )
        self.assertEqual(request.email, "store@example.com")
        self.assertEqual(request.nombre_completo, "Cliente de prueba")
        self.assertEqual(request.direccion, "Calle 1 # 2-3")

        with self.assertRaises(ValueError):
            CheckoutRequest(
                nombre_completo="Cliente de prueba",
                email="store@example.com",
                telefono="3001234567",
                direccion="Calle 1 # 2-3",
                ciudad="Bogotá",
                departamento="Cundinamarca",
                items=[
                    CheckoutItem(product_id=1, quantity=1),
                    CheckoutItem(product_id=1, quantity=2),
                ],
            )

    def test_requires_valid_contact_and_shipping_information(self):
        with self.assertRaises(ValueError):
            CheckoutRequest(
                nombre_completo="Cliente",
                email="buyer@example.com",
                telefono="12345",
                direccion="Calle 1",
                ciudad="Bogotá",
                departamento="Cundinamarca",
                items=[CheckoutItem(product_id=1, quantity=1)],
            )


class CheckoutRouteTests(unittest.TestCase):
    def test_checkout_uses_catalog_prices_and_creates_pending_order(self):
        products = [
            type("Product", (), {"id": 1, "nombre": "Juego 1", "precio_tienda": 200000})(),
            type("Product", (), {"id": 2, "nombre": "Juego 2", "precio_tienda": 125000})(),
        ]

        class FakeDb:
            order = None

            def scalars(self, _statement):
                return type("Result", (), {"all": lambda _self: products})()

            def get(self, model, _identifier):
                if model is Usuario:
                    return Usuario(
                        id=7,
                        nombre="Cliente",
                        apellido="de prueba",
                        email="buyer@example.com",
                    )
                return None

            def add(self, order):
                self.order = order

            def commit(self):
                pass

        request = CheckoutRequest(
            nombre_completo="Cliente de prueba",
            email="spoofed@example.com",
            telefono="3001234567",
            direccion="Calle 1 # 2-3",
            ciudad="Bogotá",
            departamento="Cundinamarca",
            items=[
                CheckoutItem(product_id=1, quantity=2),
                CheckoutItem(product_id=2, quantity=1),
            ],
        )
        db = FakeDb()
        with patch("app.routes.checkout.secrets.token_hex", return_value="a" * 32):
            result = crear_sesion_checkout(request, db, usuario_id=7)

        self.assertEqual(result["total_pesos"], 525000)
        self.assertEqual(result["reference"], "a" * 32)
        self.assertEqual(result["status"], "PENDING")
        self.assertEqual(db.order.monto_centavos, 52500000)
        self.assertEqual(db.order.usuario_id, 7)
        self.assertEqual(db.order.estado_pedido, "PENDING")
        self.assertEqual(db.order.estado, "PENDING")
        self.assertEqual(db.order.correo_cliente, "buyer@example.com")
        self.assertIn('"quantity": 2', db.order.detalle_pedido)

    def test_simulation_marks_only_own_order_as_approved_and_is_idempotent(self):
        order = OrdenPago(
            referencia="order-reference",
            usuario_id=7,
            monto_centavos=500000,
            estado="PENDING",
        )

        class FakeDb:
            commits = 0

            def scalar(self, _statement):
                return order

            def commit(self):
                self.commits += 1

        db = FakeDb()
        result = simular_pago("order-reference", usuario_id=7, db=db)
        self.assertEqual(result["status"], "APPROVED")
        self.assertEqual(result["reference"], "order-reference")
        self.assertIn("No se realizó ningún cobro", result["status_message"])
        self.assertEqual(db.commits, 1)

        repeated_result = simular_pago("order-reference", usuario_id=7, db=db)
        self.assertEqual(repeated_result, result)
        self.assertEqual(db.commits, 1)

    def test_simulation_does_not_allow_access_to_another_users_order(self):
        class FakeDb:
            def scalar(self, _statement):
                return None

        with self.assertRaises(HTTPException) as error:
            simular_pago("order-reference", usuario_id=8, db=FakeDb())
        self.assertEqual(error.exception.status_code, 404)

    def test_payment_status_lookup_returns_order_reference(self):
        order = OrdenPago(
            referencia="order-reference",
            monto_centavos=500000,
            estado="APPROVED",
        )

        class FakeDb:
            def get(self, _model, _reference):
                return order

        result = consultar_pago("order-reference", FakeDb())
        self.assertEqual(result["reference"], "order-reference")
        self.assertEqual(result["status"], "APPROVED")

    def test_payment_status_lookup_rejects_unknown_order(self):
        class FakeDb:
            def get(self, _model, _reference):
                return None

        with self.assertRaises(HTTPException) as error:
            consultar_pago("missing-reference", FakeDb())
        self.assertEqual(error.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
