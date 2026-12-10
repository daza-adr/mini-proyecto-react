import os
import unittest
import json
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from fastapi import HTTPException

from app.models import OrdenPago
from app.routes.checkout import (
    _integrity_signature,
    _sandbox_config,
    crear_sesion_checkout,
    verificar_transaccion,
)
from app.schemas import CheckoutItem, CheckoutRequest


class CheckoutConfigurationTests(unittest.TestCase):
    def test_sandbox_config_requires_test_keys(self):
        values = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
        }
        with patch.dict(os.environ, values, clear=False):
            self.assertEqual(
                _sandbox_config(),
                ("pub_test_example", "prv_test_example", "test_integrity_example"),
            )

    def test_sandbox_config_rejects_production_environment(self):
        with patch.dict(os.environ, {"WOMPI_ENVIRONMENT": "production"}, clear=False):
            with self.assertRaises(HTTPException) as error:
                _sandbox_config()
        self.assertEqual(error.exception.status_code, 503)

    def test_signature_matches_wompi_documentation_example(self):
        signature = _integrity_signature(
            "sk8-438k4-xmxm392-sn2m",
            2490000,
            "prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6",
        )
        self.assertEqual(
            signature,
            "37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5",
        )


class CheckoutRequestTests(unittest.TestCase):
    def test_normalizes_email_and_rejects_duplicate_products(self):
        request = CheckoutRequest(
            email="  STORE@example.com ",
            items=[CheckoutItem(product_id=1, quantity=2)],
        )
        self.assertEqual(request.email, "store@example.com")

        with self.assertRaises(ValueError):
            CheckoutRequest(
                email="store@example.com",
                items=[
                    CheckoutItem(product_id=1, quantity=1),
                    CheckoutItem(product_id=1, quantity=2),
                ],
            )


class CheckoutRouteTests(unittest.TestCase):
    def test_checkout_amount_comes_from_server_catalog_prices(self):
        first_product = type("Product", (), {"id": 1, "precio_tienda": 200000})()
        second_product = type("Product", (), {"id": 2, "precio_tienda": 125000})()

        class FakeDb:
            order = None

            def scalars(self, _statement):
                return type("Result", (), {"all": lambda _self: [first_product, second_product]})()

            def add(self, order):
                self.order = order

            def commit(self):
                pass

        config = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
            "FRONTEND_URL": "https://store.example.com",
        }
        request = CheckoutRequest(
            email="buyer@example.com",
            items=[
                CheckoutItem(product_id=1, quantity=2),
                CheckoutItem(product_id=2, quantity=1),
            ],
        )
        db = FakeDb()
        with patch.dict(os.environ, config, clear=False), patch(
            "app.routes.checkout.secrets.token_hex",
            return_value="a" * 32,
        ):
            result = crear_sesion_checkout(request, db)

        self.assertEqual(result["amount_in_cents"], 52500000)
        self.assertEqual(result["reference"], "a" * 32)
        self.assertEqual(db.order.monto_centavos, result["amount_in_cents"])

    def test_verification_rejects_transaction_amount_mismatch(self):
        order = OrdenPago(
            referencia="order-reference",
            monto_centavos=500000,
            estado="PENDING",
        )

        class FakeDb:
            def get(self, _model, _reference):
                return order

            def commit(self):
                self.fail("No debe persistir una transaccion con monto incorrecto")

            def fail(self, message):
                raise AssertionError(message)

        response = type(
            "Response",
            (),
            {
                "__enter__": lambda self: self,
                "__exit__": lambda self, *_args: None,
                "read": lambda self: json.dumps({
                    "data": {
                        "id": "transaction-id",
                        "reference": "order-reference",
                        "amount_in_cents": 500001,
                        "currency": "COP",
                        "status": "APPROVED",
                    },
                }).encode(),
            },
        )()
        config = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
        }
        with patch.dict(os.environ, config, clear=False), patch(
            "app.routes.checkout.urlopen",
            return_value=response,
        ):
            with self.assertRaises(HTTPException) as error:
                verificar_transaccion("transaction-id", FakeDb())

        self.assertEqual(error.exception.status_code, 409)


if __name__ == "__main__":
    unittest.main()
