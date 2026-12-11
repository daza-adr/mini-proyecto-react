import json
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import OrdenPago, Usuario, Videojuego
from ..permissions import require_customer_feature
from ..schemas import CheckoutRequest
from ..security import get_current_user

router = APIRouter(prefix="/checkout", tags=["checkout"])

PAYMENT_STATUS_MESSAGES = {
    "PENDING": "El pago simulado está pendiente.",
    "APPROVED": "El pago fue aprobado para esta demostración. No se realizó ningún cobro.",
    "DECLINED": "El pago simulado fue rechazado.",
    "VOIDED": "El pago simulado fue cancelado.",
    "ERROR": "No se pudo completar la simulación del pago.",
}


def _serialize_payment(order: OrdenPago) -> dict:
    return {
        "reference": order.referencia,
        "amount_in_cents": order.monto_centavos,
        "currency": "COP",
        "status": order.estado,
        "status_message": PAYMENT_STATUS_MESSAGES[order.estado],
    }


@router.post(
    "/session",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_customer_feature("shopping"))],
)
def crear_sesion_checkout(
    datos: CheckoutRequest,
    db: Session = Depends(get_db),
    usuario_id: int = Depends(get_current_user),
):
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta asociada a la sesión ya no existe.",
        )

    ids = [item.product_id for item in datos.items]
    products = db.scalars(
        select(Videojuego).where(Videojuego.id.in_(ids))
    ).all()
    products_by_id = {product.id: product for product in products}

    if len(products_by_id) != len(ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uno o más videojuegos ya no están disponibles en el catálogo.",
        )

    order_details = [
        {
            "product_id": item.product_id,
            "name": products_by_id[item.product_id].nombre,
            "quantity": item.quantity,
            "unit_price": products_by_id[item.product_id].precio_tienda,
            "line_total": products_by_id[item.product_id].precio_tienda * item.quantity,
        }
        for item in datos.items
    ]
    subtotal_pesos = sum(item["line_total"] for item in order_details)
    costos_adicionales_pesos = 0
    total_pesos = subtotal_pesos + costos_adicionales_pesos
    if total_pesos <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="El total del pedido debe ser mayor que cero.",
        )

    reference = secrets.token_hex(16)
    order = OrdenPago(
        referencia=reference,
        usuario_id=usuario.id,
        estado_pedido="PENDING",
        estado="PENDING",
        monto_centavos=total_pesos * 100,
        subtotal_centavos=subtotal_pesos * 100,
        costos_adicionales_centavos=costos_adicionales_pesos * 100,
        detalle_pedido=json.dumps(order_details, ensure_ascii=False),
        nombre_completo=datos.nombre_completo,
        correo_cliente=usuario.email,
        telefono_cliente=datos.telefono,
        direccion_entrega=datos.direccion,
        ciudad=datos.ciudad,
        departamento=datos.departamento,
    )
    db.add(order)
    db.commit()

    return {
        **_serialize_payment(order),
        "subtotal_pesos": subtotal_pesos,
        "costos_adicionales_pesos": costos_adicionales_pesos,
        "total_pesos": total_pesos,
        "items": order_details,
    }


@router.post(
    "/orders/{reference}/simulate-payment",
    dependencies=[Depends(require_customer_feature("shopping"))],
)
def simular_pago(
    reference: str,
    usuario_id: int = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.scalar(
        select(OrdenPago).where(
            OrdenPago.referencia == reference,
            OrdenPago.usuario_id == usuario_id,
        )
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pedido no encontrado en esta cuenta.",
        )
    if order.estado not in {"PENDING", "APPROVED"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El pedido ya tiene un estado de pago que no se puede simular.",
        )

    if order.estado == "PENDING":
        order.estado = "APPROVED"
        db.commit()
    return _serialize_payment(order)


@router.get(
    "/orders/{reference}",
    dependencies=[Depends(require_customer_feature("shopping"))],
)
def consultar_pago(
    reference: str,
    db: Session = Depends(get_db),
):
    order = db.get(OrdenPago, reference)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontró un pedido con esa referencia.",
        )
    return _serialize_payment(order)
