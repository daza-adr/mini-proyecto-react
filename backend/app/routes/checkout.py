import hashlib
import hmac
import json
import os
import re
import secrets
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import OrdenPago, Usuario, Videojuego
from ..schemas import CheckoutRequest, WompiEventRequest
from ..security import get_current_user

router = APIRouter(prefix="/checkout", tags=["checkout"])

STATUS_MESSAGES = {
    "PENDING": "El pago sigue pendiente de confirmación.",
    "APPROVED": "El pago fue aprobado en Sandbox.",
    "DECLINED": "El pago fue rechazado por Wompi.",
    "VOIDED": "El pago fue cancelado o anulado.",
    "ERROR": "Wompi reportó un error al procesar el pago.",
}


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


def _event_secret() -> str:
    secret = os.getenv("WOMPI_EVENTS_SECRET", "").strip()
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Configura el secreto de eventos de Wompi en el servidor.",
        )
    return secret


def _verify_event_checksum(
    event: WompiEventRequest,
    events_secret: str,
    header_checksum: str | None,
) -> None:
    checksum = event.signature.checksum
    if not re.fullmatch(r"[0-9a-fA-F]{64}", checksum):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La firma del evento de Wompi no es válida.",
        )
    if header_checksum:
        normalized_header = header_checksum.strip()
        if (
            not re.fullmatch(r"[0-9a-fA-F]{64}", normalized_header)
            or not hmac.compare_digest(
                checksum.lower(),
                normalized_header.lower(),
            )
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="La firma del encabezado no coincide con el evento.",
            )

    values = []
    for property_path in event.signature.properties:
        value: object = event.data
        for key in property_path.split("."):
            if not isinstance(value, dict) or key not in value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="El evento contiene una propiedad de firma desconocida.",
                )
            value = value[key]
        if isinstance(value, bool) or not isinstance(value, (str, int, float)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El evento contiene un valor de firma no válido.",
            )
        values.append(str(value))

    signed_content = "".join(values) + str(event.timestamp) + events_secret
    expected_checksum = hashlib.sha256(
        signed_content.encode("utf-8"),
    ).hexdigest()
    if not hmac.compare_digest(expected_checksum, checksum.lower()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No se pudo verificar el origen del evento de Wompi.",
        )


def _get_wompi_transaction(transaction_id: str, private_key: str) -> dict:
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

    if not isinstance(provider_result, dict):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Wompi devolvio una respuesta de pago no valida.",
        )
    return provider_result


def _save_wompi_transaction(
    transaction_id: str,
    provider_result: dict,
    db: Session,
) -> dict:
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
        "status_message": (
            transaction.get("status_message")
            if isinstance(transaction.get("status_message"), str)
            else STATUS_MESSAGES[order.estado]
        ),
    }


@router.post("/session", status_code=status.HTTP_201_CREATED)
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

    subtotal_pesos = sum(
        products_by_id[item.product_id].precio_tienda * item.quantity
        for item in datos.items
    )
    costos_adicionales_pesos = 0
    total_pesos = subtotal_pesos + costos_adicionales_pesos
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
    order = OrdenPago(
        referencia=reference,
        usuario_id=usuario.id,
        estado_pedido="PENDING",
        monto_centavos=amount_in_cents,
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
        "subtotal_pesos": subtotal_pesos,
        "costos_adicionales_pesos": costos_adicionales_pesos,
        "total_pesos": total_pesos,
        "items": order_details,
        "email": usuario.email,
        "nombre_completo": datos.nombre_completo,
        "telefono": datos.telefono,
    }


@router.get("/transactions/{transaction_id}")
def verificar_transaccion(
    transaction_id: str,
    db: Session = Depends(get_db),
):
    _, private_key, _ = _sandbox_config()
    provider_result = _get_wompi_transaction(transaction_id, private_key)
    return _save_wompi_transaction(transaction_id, provider_result, db)


@router.post("/webhooks/wompi")
def recibir_evento_wompi(
    event: WompiEventRequest,
    x_event_checksum: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    _, private_key, _ = _sandbox_config()
    if event.environment != "test":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El webhook solo procesa eventos del ambiente Sandbox.",
        )
    _verify_event_checksum(event, _event_secret(), x_event_checksum)

    if event.event != "transaction.updated":
        return {"received": True, "processed": False}

    transaction = event.data.get("transaction")
    transaction_id = transaction.get("id") if isinstance(transaction, dict) else None
    if not isinstance(transaction_id, str) or not transaction_id.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El evento no contiene un identificador de transacción válido.",
        )

    provider_result = _get_wompi_transaction(transaction_id, private_key)
    result = _save_wompi_transaction(transaction_id, provider_result, db)
    return {"received": True, "processed": True, "transaction": result}
