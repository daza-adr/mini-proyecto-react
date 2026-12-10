import hashlib
import json
import os
import secrets
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import OrdenPago, Videojuego
from ..schemas import CheckoutRequest

router = APIRouter(prefix="/checkout", tags=["checkout"])


def _sandbox_config() -> tuple[str, str, str]:
    if os.getenv("WOMPI_ENVIRONMENT", "sandbox").strip().lower() != "sandbox":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="El checkout esta habilitado unicamente para pruebas sandbox.",
        )

    public_key = os.getenv("WOMPI_PUBLIC_KEY", "").strip()
    private_key = os.getenv("WOMPI_PRIVATE_KEY", "").strip()
    integrity_secret = os.getenv("WOMPI_INTEGRITY_SECRET", "").strip()
    if (
        not public_key.startswith("pub_test_")
        or not private_key.startswith("prv_test_")
        or not integrity_secret.startswith("test_integrity_")
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Configura las tres llaves de prueba de Wompi en el servidor.",
        )
    return public_key, private_key, integrity_secret


def _integrity_signature(
    reference: str,
    amount_in_cents: int,
    integrity_secret: str,
) -> str:
    message = f"{reference}{amount_in_cents}COP{integrity_secret}"
    return hashlib.sha256(message.encode("utf-8")).hexdigest()


@router.post("/session", status_code=status.HTTP_201_CREATED)
def crear_sesion_checkout(
    datos: CheckoutRequest,
    db: Session = Depends(get_db),
):
    public_key, _, integrity_secret = _sandbox_config()
    ids = [item.product_id for item in datos.items]
    products = db.scalars(
        select(Videojuego).where(Videojuego.id.in_(ids))
    ).all()
    products_by_id = {product.id: product for product in products}

    if len(products_by_id) != len(ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uno o mas videojuegos ya no estan disponibles en el catalogo.",
        )

    total_pesos = sum(
        products_by_id[item.product_id].precio_tienda * item.quantity
        for item in datos.items
    )
    if total_pesos <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="El total del pedido debe ser mayor que cero.",
        )

    frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
    if not frontend_url.startswith("https://") and not frontend_url.startswith("http://localhost"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Configura FRONTEND_URL antes de habilitar los pagos.",
        )

    amount_in_cents = total_pesos * 100
    reference = secrets.token_hex(16)
    order = OrdenPago(
        referencia=reference,
        monto_centavos=amount_in_cents,
    )
    db.add(order)
    db.commit()

    return {
        "public_key": public_key,
        "currency": "COP",
        "amount_in_cents": amount_in_cents,
        "reference": reference,
        "signature": _integrity_signature(
            reference,
            amount_in_cents,
            integrity_secret,
        ),
        "redirect_url": f"{frontend_url}/#pago-resultado",
        "environment": "sandbox",
        "total_pesos": total_pesos,
        "email": datos.email,
    }


@router.get("/transactions/{transaction_id}")
def verificar_transaccion(
    transaction_id: str,
    db: Session = Depends(get_db),
):
    _, private_key, _ = _sandbox_config()
    url = (
        "https://sandbox.wompi.co/v1/transactions/"
        f"{quote(transaction_id, safe='')}"
    )
    request = Request(
        url,
        headers={
            "Accept": "application/json",
            "Authorization": f"Bearer {private_key}",
        },
    )

    try:
        with urlopen(request, timeout=10) as response:
            provider_result = json.loads(response.read())
    except (HTTPError, URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="No fue posible consultar el estado del pago con Wompi.",
        ) from error
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Wompi devolvio una respuesta de pago no valida.",
        ) from error

    transaction = provider_result.get("data")
    if not isinstance(transaction, dict):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Wompi no devolvio los datos de la transaccion.",
        )

    reference = transaction.get("reference")
    order = db.get(OrdenPago, reference) if isinstance(reference, str) else None
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontro un pedido para esta transaccion.",
        )
    if (
        transaction.get("id") != transaction_id
        or transaction.get("amount_in_cents") != order.monto_centavos
        or transaction.get("currency") != "COP"
        or transaction.get("status") not in {
            "PENDING", "APPROVED", "DECLINED", "VOIDED", "ERROR",
        }
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Los datos de la transaccion no coinciden con el pedido.",
        )
    if order.transaccion_wompi_id not in (None, transaction_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El pedido ya esta asociado a otra transaccion.",
        )

    order.transaccion_wompi_id = transaction_id
    order.estado = transaction["status"]
    db.commit()
    return {
        "transaction_id": transaction_id,
        "reference": reference,
        "amount_in_cents": order.monto_centavos,
        "currency": "COP",
        "status": order.estado,
    }
