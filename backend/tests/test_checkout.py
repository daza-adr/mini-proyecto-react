import os
import json
import hashlib
import unittest
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from fastapi import HTTPException

from app.models import OrdenPago, Usuario
from app.routes.checkout import (
    _integrity_signature,
    _sandbox_config,
    crear_sesion_checkout,
    recibir_evento_wompi,
    verificar_transaccion,
)
from app.schemas import CheckoutItem, CheckoutRequest, WompiEventRequest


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
    def test_checkout_amount_comes_from_server_catalog_prices(self):
        first_product = type(
            "Product",
            (),
            {"id": 1, "nombre": "Juego 1", "precio_tienda": 200000},
        )()
        second_product = type(
            "Product",
            (),
            {"id": 2, "nombre": "Juego 2", "precio_tienda": 125000},
        )()

        class FakeDb:
            order = None

            def scalars(self, _statement):
                return type("Result", (), {"all": lambda _self: [first_product, second_product]})()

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

        config = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
            "FRONTEND_URL": "https://store.example.com",
        }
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
        with patch.dict(os.environ, config, clear=False), patch(
            "app.routes.checkout.secrets.token_hex",
            return_value="a" * 32,
        ):
            result = crear_sesion_checkout(request, db, usuario_id=7)

        self.assertEqual(result["amount_in_cents"], 52500000)
        self.assertEqual(result["subtotal_pesos"], 525000)
        self.assertEqual(result["costos_adicionales_pesos"], 0)
        self.assertEqual(result["total_pesos"], 525000)
        self.assertEqual(result["reference"], "a" * 32)
        self.assertEqual(db.order.monto_centavos, result["amount_in_cents"])
        self.assertEqual(db.order.usuario_id, 7)
        self.assertEqual(db.order.estado_pedido, "PENDING")
        self.assertEqual(db.order.nombre_completo, "Cliente de prueba")
        self.assertEqual(db.order.direccion_entrega, "Calle 1 # 2-3")
        self.assertEqual(db.order.correo_cliente, "buyer@example.com")
        self.assertEqual(db.order.ciudad, "Bogotá")
        self.assertEqual(db.order.departamento, "Cundinamarca")
        self.assertIn('"quantity": 2', db.order.detalle_pedido)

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

    def test_verification_persists_wompi_payment_states(self):
        config = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
        }

        for index, state in enumerate(("PENDING", "APPROVED", "DECLINED", "VOIDED")):
            with self.subTest(state=state):
                transaction_id = f"transaction-{index}"
                order = OrdenPago(
                    referencia="order-reference",
                    monto_centavos=500000,
                    estado="PENDING",
                )

                class FakeDb:
                    def get(self, _model, _reference):
                        return order

                    def commit(self):
                        pass

                payload = {
                    "data": {
                        "id": transaction_id,
                        "reference": "order-reference",
                        "amount_in_cents": 500000,
                        "currency": "COP",
                        "status": state,
                        "status_message": f"Provider status {state}",
                    },
                }
                response = type(
                    "Response",
                    (),
                    {
                        "__enter__": lambda self: self,
                        "__exit__": lambda self, *_args: None,
                        "read": lambda self: json.dumps(payload).encode(),
                    },
                )()
                with patch.dict(os.environ, config, clear=False), patch(
                    "app.routes.checkout.urlopen",
                    return_value=response,
                ):
                    result = verificar_transaccion(transaction_id, FakeDb())

                self.assertEqual(result["status"], state)
                self.assertEqual(result["status_message"], f"Provider status {state}")
                self.assertEqual(order.estado, state)

    def test_signed_webhook_rechecks_transaction_and_persists_state_idempotently(self):
        events_secret = "test_events_example"
        transaction_data = {"id": "transaction-id", "status": "APPROVED"}
        timestamp = 1234567890
        checksum = hashlib.sha256(
            f"{transaction_data['id']}{transaction_data['status']}{timestamp}{events_secret}".encode()
        ).hexdigest()
        event = WompiEventRequest(
            event="transaction.updated",
            data={"transaction": transaction_data},
            environment="test",
            signature={
                "properties": ["transaction.id", "transaction.status"],
                "checksum": checksum,
            },
            timestamp=timestamp,
        )
        order = OrdenPago(
            referencia="order-reference",
            monto_centavos=500000,
            estado="PENDING",
        )

        class FakeDb:
            def get(self, _model, _reference):
                return order

            def commit(self):
                pass

        provider_result = {
            "data": {
                "id": "transaction-id",
                "reference": "order-reference",
                "amount_in_cents": 500000,
                "currency": "COP",
                "status": "APPROVED",
            },
        }
        config = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
            "WOMPI_EVENTS_SECRET": events_secret,
        }
        with patch.dict(os.environ, config, clear=False), patch(
            "app.routes.checkout._get_wompi_transaction",
            return_value=provider_result,
        ) as get_transaction:
            first_result = recibir_evento_wompi(event, checksum, FakeDb())
            repeated_result = recibir_evento_wompi(event, checksum, FakeDb())

        self.assertTrue(first_result["processed"])
        self.assertEqual(first_result["transaction"]["status"], "APPROVED")
        self.assertEqual(repeated_result, first_result)
        self.assertEqual(get_transaction.call_count, 2)
        self.assertEqual(order.estado, "APPROVED")

    def test_webhook_rejects_an_invalid_checksum_before_provider_lookup(self):
        event = WompiEventRequest(
            event="transaction.updated",
            data={"transaction": {"id": "transaction-id", "status": "APPROVED"}},
            environment="test",
            signature={
                "properties": ["transaction.id", "transaction.status"],
                "checksum": "0" * 64,
            },
            timestamp=1234567890,
        )
        config = {
            "WOMPI_ENVIRONMENT": "sandbox",
            "WOMPI_PUBLIC_KEY": "pub_test_example",
            "WOMPI_PRIVATE_KEY": "prv_test_example",
            "WOMPI_INTEGRITY_SECRET": "test_integrity_example",
            "WOMPI_EVENTS_SECRET": "test_events_example",
        }
        with patch.dict(os.environ, config, clear=False), patch(
            "app.routes.checkout._get_wompi_transaction",
        ) as get_transaction:
            with self.assertRaises(HTTPException) as error:
                recibir_evento_wompi(event, None, object())

        self.assertEqual(error.exception.status_code, 401)
        get_transaction.assert_not_called()


if __name__ == "__main__":
    unittest.main()
