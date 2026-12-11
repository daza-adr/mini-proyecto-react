import os
import unittest
from datetime import datetime, timezone

os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost/test")

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from fastapi import HTTPException

from app.database import Base
from app.models import OrdenPago, Usuario
from app.routes.pedidos import (
    actualizar_estado_pedido,
    datos_dashboard_pedidos,
    listar_mis_pedidos,
    listar_pedidos_admin,
    reporte_pedidos_admin,
    ver_mi_pedido,
)
from app.schemas import PedidoEstadoUpdate


class OrderRouteTests(unittest.TestCase):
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
            OrdenPago(
                referencia="ana-approved",
                usuario_id=7,
                fecha_creacion=datetime(2026, 1, 10, tzinfo=timezone.utc),
                estado_pedido="PROCESSING",
                monto_centavos=25000000,
                subtotal_centavos=25000000,
                costos_adicionales_centavos=0,
                estado="APPROVED",
                detalle_pedido='[{"product_id":1,"name":"Juego","quantity":1,"line_total":250000}]',
                nombre_completo="Ana Cliente",
                correo_cliente="ana@example.com",
            ),
            OrdenPago(
                referencia="luis-pending",
                usuario_id=8,
                fecha_creacion=datetime(2026, 1, 11, tzinfo=timezone.utc),
                estado_pedido="PENDING",
                monto_centavos=10000000,
                subtotal_centavos=10000000,
                costos_adicionales_centavos=0,
                estado="PENDING",
                detalle_pedido='[{"product_id":2,"name":"Juego 2","quantity":1,"line_total":100000}]',
                nombre_completo="Luis Cliente",
                correo_cliente="luis@example.com",
            ),
        ])
        self.db.commit()

    def test_customer_history_returns_only_orders_owned_by_token_user(self):
        orders = listar_mis_pedidos(usuario_id=7, db=self.db)

        self.assertEqual([order["referencia"] for order in orders], ["ana-approved"])
        self.assertEqual(orders[0]["estado_pago"], "APPROVED")
        self.assertEqual(orders[0]["items"][0]["name"], "Juego")

    def test_customer_order_detail_is_limited_to_the_owner(self):
        order = ver_mi_pedido("ana-approved", usuario_id=7, db=self.db)
        self.assertEqual(order["referencia"], "ana-approved")

        with self.assertRaises(HTTPException) as error:
            ver_mi_pedido("ana-approved", usuario_id=8, db=self.db)
        self.assertEqual(error.exception.status_code, 404)

    def test_admin_can_search_by_customer_and_filter_payment_status(self):
        orders = listar_pedidos_admin(
            busqueda="luis",
            estado_pedido=None,
            estado_pago="PENDING",
            fecha_desde=None,
            fecha_hasta=None,
            _admin="admin",
            db=self.db,
        )

        self.assertEqual([order["referencia"] for order in orders], ["luis-pending"])

    def test_report_counts_approved_sales_separately_from_order_status(self):
        report = reporte_pedidos_admin(
            fecha_desde=None,
            fecha_hasta=None,
            _admin="admin",
            db=self.db,
        )

        self.assertEqual(report["total_pedidos"], 2)
        self.assertEqual(report["pedidos_aprobados"], 1)
        self.assertEqual(report["ingresos_aprobados_centavos"], 25000000)
        self.assertEqual(report["pedidos_por_estado"]["PROCESSING"], 1)
        self.assertEqual(report["pagos_por_estado"]["PENDING"], 1)

    def test_dashboard_returns_order_reference_without_customer_personal_data(self):
        orders = datos_dashboard_pedidos(
            fecha_desde=None,
            fecha_hasta=None,
            _staff={"role": "admin"},
            db=self.db,
        )

        self.assertEqual(
            [order["referencia"] for order in orders],
            ["luis-pending", "ana-approved"],
        )
        self.assertNotIn("cliente", orders[0])

    def test_admin_updates_commercial_state_without_changing_payment_state(self):
        order = actualizar_estado_pedido(
            "ana-approved",
            PedidoEstadoUpdate(estado_pedido="SHIPPED"),
            _admin="admin",
            db=self.db,
        )

        self.assertEqual(order["estado_pedido"], "SHIPPED")
        self.assertEqual(order["estado_pago"], "APPROVED")


if __name__ == "__main__":
    unittest.main()
