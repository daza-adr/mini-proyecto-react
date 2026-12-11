import json
from datetime import date, datetime, time, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import OrdenPago, Usuario
from ..schemas import CheckoutRequest, PedidoEstadoUpdate
from ..permissions import require_customer_feature
from ..security import get_current_user, require_staff_permission
from .checkout import crear_sesion_checkout

router = APIRouter(tags=["pedidos"])

PaymentStatus = Literal["PENDING", "APPROVED", "DECLINED", "VOIDED", "ERROR"]
OrderStatus = Literal[
    "PENDING",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
]


@router.post(
    "/pedidos",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_customer_feature("shopping"))],
)
def crear_pedido(
    datos: CheckoutRequest,
    usuario_id: int = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return crear_sesion_checkout(datos, db, usuario_id)


def _serialize_order(order: OrdenPago) -> dict:
    items = json.loads(order.detalle_pedido)
    if not isinstance(items, list):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="El detalle guardado para este pedido no es válido.",
        )
    return {
        "referencia": order.referencia,
        "fecha_creacion": order.fecha_creacion.isoformat(),
        "estado_pedido": order.estado_pedido,
        "estado_pago": order.estado,
        "subtotal_centavos": order.subtotal_centavos,
        "costos_adicionales_centavos": order.costos_adicionales_centavos,
        "monto_centavos": order.monto_centavos,
        "items": items,
        "cliente": {
            "usuario_id": order.usuario_id,
            "nombre_completo": order.nombre_completo,
            "correo": order.correo_cliente,
            "telefono": order.telefono_cliente,
            "direccion": order.direccion_entrega,
            "ciudad": order.ciudad,
            "departamento": order.departamento,
        },
    }


def _date_filters(
    fecha_desde: date | None,
    fecha_hasta: date | None,
) -> list:
    if fecha_desde and fecha_hasta and fecha_desde > fecha_hasta:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La fecha inicial no puede ser posterior a la fecha final.",
        )
    filters = []
    if fecha_desde:
        filters.append(
            OrdenPago.fecha_creacion
            >= datetime.combine(fecha_desde, time.min, tzinfo=timezone.utc)
        )
    if fecha_hasta:
        filters.append(
            OrdenPago.fecha_creacion
            < datetime.combine(
                fecha_hasta + timedelta(days=1),
                time.min,
                tzinfo=timezone.utc,
            )
        )
    return filters


def _admin_filters(
    busqueda: str | None,
    estado_pedido: OrderStatus | None,
    estado_pago: PaymentStatus | None,
    fecha_desde: date | None,
    fecha_hasta: date | None,
) -> list:
    filters = _date_filters(fecha_desde, fecha_hasta)
    if busqueda and busqueda.strip():
        term = f"%{busqueda.strip()}%"
        filters.append(or_(
            OrdenPago.referencia.ilike(term),
            OrdenPago.nombre_completo.ilike(term),
            OrdenPago.correo_cliente.ilike(term),
        ))
    if estado_pedido:
        filters.append(OrdenPago.estado_pedido == estado_pedido)
    if estado_pago:
        filters.append(OrdenPago.estado == estado_pago)
    return filters


@router.get(
    "/usuarios/me/pedidos",
    dependencies=[Depends(require_customer_feature("order_history"))],
)
def listar_mis_pedidos(
    usuario_id: int = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if db.get(Usuario, usuario_id) is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta asociada a la sesión ya no existe.",
        )
    orders = db.scalars(
        select(OrdenPago)
        .where(OrdenPago.usuario_id == usuario_id)
        .order_by(OrdenPago.fecha_creacion.desc())
    ).all()
    return [_serialize_order(order) for order in orders]


@router.get(
    "/usuarios/me/pedidos/{referencia}",
    dependencies=[Depends(require_customer_feature("order_history"))],
)
def ver_mi_pedido(
    referencia: str,
    usuario_id: int = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.scalar(
        select(OrdenPago).where(
            OrdenPago.referencia == referencia,
            OrdenPago.usuario_id == usuario_id,
        )
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pedido no encontrado en esta cuenta.",
        )
    return _serialize_order(order)


@router.get("/admin/pedidos")
def listar_pedidos_admin(
    busqueda: str | None = Query(default=None, max_length=120),
    estado_pedido: OrderStatus | None = None,
    estado_pago: PaymentStatus | None = None,
    fecha_desde: date | None = None,
    fecha_hasta: date | None = None,
    _admin: dict = Depends(require_staff_permission("orders")),
    db: Session = Depends(get_db),
):
    orders = db.scalars(
        select(OrdenPago)
        .where(*_admin_filters(
            busqueda,
            estado_pedido,
            estado_pago,
            fecha_desde,
            fecha_hasta,
        ))
        .order_by(OrdenPago.fecha_creacion.desc())
    ).all()
    return [_serialize_order(order) for order in orders]


@router.get("/admin/pedidos/reportes")
def reporte_pedidos_admin(
    fecha_desde: date | None = None,
    fecha_hasta: date | None = None,
    _admin: dict = Depends(require_staff_permission("dashboard")),
    db: Session = Depends(get_db),
):
    filters = _date_filters(fecha_desde, fecha_hasta)
    total_orders = db.scalar(
        select(func.count()).select_from(OrdenPago).where(*filters)
    ) or 0
    approved_filters = [*filters, OrdenPago.estado == "APPROVED"]
    approved_orders = db.scalar(
        select(func.count()).select_from(OrdenPago).where(*approved_filters)
    ) or 0
    revenue_centavos = db.scalar(
        select(func.coalesce(func.sum(OrdenPago.monto_centavos), 0))
        .where(*approved_filters)
    ) or 0
    order_status_rows = db.execute(
        select(OrdenPago.estado_pedido, func.count())
        .where(*filters)
        .group_by(OrdenPago.estado_pedido)
    ).all()
    payment_status_rows = db.execute(
        select(OrdenPago.estado, func.count())
        .where(*filters)
        .group_by(OrdenPago.estado)
    ).all()
    return {
        "total_pedidos": total_orders,
        "pedidos_aprobados": approved_orders,
        "ingresos_aprobados_centavos": revenue_centavos,
        "pedidos_por_estado": dict(order_status_rows),
        "pagos_por_estado": dict(payment_status_rows),
    }


@router.get("/admin/pedidos/dashboard")
def datos_dashboard_pedidos(
    fecha_desde: date | None = None,
    fecha_hasta: date | None = None,
    _staff: dict = Depends(require_staff_permission("dashboard")),
    db: Session = Depends(get_db),
):
    orders = db.scalars(
        select(OrdenPago)
        .where(*_date_filters(fecha_desde, fecha_hasta))
        .order_by(OrdenPago.fecha_creacion.desc())
    ).all()
    result = []
    for order in orders:
        items = json.loads(order.detalle_pedido)
        if not isinstance(items, list):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="El detalle guardado para este pedido no es válido.",
            )
        result.append({
            "referencia": order.referencia,
            "fecha_creacion": order.fecha_creacion.isoformat(),
            "estado_pago": order.estado,
            "monto_centavos": order.monto_centavos,
            "items": [
                {
                    "product_id": item["product_id"],
                    "name": item["name"],
                    "quantity": item["quantity"],
                    "line_total": item["line_total"],
                }
                for item in items
            ],
        })
    return result


@router.get("/admin/pedidos/{referencia}")
def ver_pedido_admin(
    referencia: str,
    _admin: dict = Depends(require_staff_permission("orders")),
    db: Session = Depends(get_db),
):
    order = db.get(OrdenPago, referencia)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pedido no encontrado.",
        )
    return _serialize_order(order)


@router.patch("/admin/pedidos/{referencia}")
def actualizar_estado_pedido(
    referencia: str,
    datos: PedidoEstadoUpdate,
    _admin: dict = Depends(require_staff_permission("orders")),
    db: Session = Depends(get_db),
):
    order = db.get(OrdenPago, referencia)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pedido no encontrado.",
        )
    order.estado_pedido = datos.estado_pedido
    db.commit()
    db.refresh(order)
    return _serialize_order(order)
