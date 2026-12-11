import json
import logging
import os
import re
import unicodedata
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import OrdenPago, Servicio, Usuario, Videojuego
from ..permissions import get_permission_settings, require_customer_feature
from ..schemas import ChatbotConsulta, ChatbotRespuesta
from ..security import get_optional_current_user

router = APIRouter(prefix="/chatbot", tags=["chatbot"])
logger = logging.getLogger(__name__)

WHATSAPP_PHONE = "573243628343"
STORE_LOCATION_URL = (
    "https://www.openstreetmap.org/?mlat=6.2480&mlon=-75.5720"
    "#map=16/6.2480/-75.5720"
)

FAQS = [
    {"categoria": "Productos", "pregunta": "¿Qué juegos tienen?"},
    {"categoria": "Productos", "pregunta": "¿Cuál es el precio y la disponibilidad?"},
    {"categoria": "Servicios", "pregunta": "¿Qué servicios ofrecen?"},
    {"categoria": "Compras", "pregunta": "¿Cómo hago una compra?"},
    {"categoria": "Pagos", "pregunta": "¿Qué medios de pago usan?"},
    {"categoria": "Pedidos", "pregunta": "¿Cuál es el estado de mi pedido?"},
    {"categoria": "Contacto", "pregunta": "¿Cuál es el horario de atención?"},
    {"categoria": "Contacto", "pregunta": "¿Dónde están ubicados?"},
]

ORDER_STATUSES = {
    "PENDING": "pendiente",
    "PROCESSING": "en preparación",
    "SHIPPED": "enviado",
    "DELIVERED": "entregado",
    "CANCELLED": "cancelado",
}

PAYMENT_STATUSES = {
    "PENDING": "pendiente",
    "APPROVED": "aprobado",
    "DECLINED": "rechazado",
    "VOIDED": "cancelado",
    "ERROR": "con error",
}


def _normalize(value: str) -> str:
    normalized = unicodedata.normalize("NFD", value)
    without_accents = "".join(
        character for character in normalized
        if unicodedata.category(character) != "Mn"
    )
    return re.sub(r"[^a-z0-9]+", " ", without_accents.casefold()).strip()


def _format_cop(amount: int) -> str:
    return f"$ {amount:,}".replace(",", ".")


def _response(
    text: str,
    action: str | None = None,
    url: str | None = None,
) -> dict:
    return {
        "respuesta": text,
        "accion_texto": action,
        "accion_url": url,
    }


def _whatsapp_link(message: str) -> str:
    return f"https://wa.me/{WHATSAPP_PHONE}?text={quote(message)}"


def _product_answer(question: str, db: Session) -> dict:
    products = db.scalars(select(Videojuego).order_by(Videojuego.id)).all()
    normalized_question = _normalize(question)
    words = [
        word for word in normalized_question.split()
        if len(word) > 2 and word not in {
            "cual", "cuales", "precio", "precios", "cuesta", "vale",
            "disponible", "disponibilidad", "producto", "productos",
            "juego", "juegos", "tienen", "venden", "caracteristicas",
            "descripcion", "genero", "plataforma", "quiero", "saber",
        }
    ]
    matches = [
        product for product in products
        if any(word in _normalize(product.nombre) for word in words)
    ]
    broad_question = bool(re.search(
        r"\b(que|cual|cuales|catalogo|juegos|productos|precio|precios|disponible|disponibilidad)\b",
        normalized_question,
    ))
    selected_products = matches[:3] if matches else (products[:5] if broad_question else [])
    if not selected_products:
        return _response(
            "No encontré ese título en el catálogo publicado. Dime el nombre de otro juego o revisa los productos. Los precios e inventario son de demostración.",
            "Ver catálogo",
            "#productos",
        )

    wants_details = bool(re.search(
        r"\b(caracteristicas|descripcion|genero|plataforma|de que trata)\b",
        normalized_question,
    ))
    lines = []
    for product in selected_products:
        summary = (
            f"• {product.nombre}: {_format_cop(product.precio_tienda)} · "
            f"{product.genero} · {product.plataforma} · lanzamiento {product.anio}"
        )
        lines.append(
            f"{summary}\n  {product.descripcion}"
            if wants_details or matches
            else summary
        )
    more_count = len(products) - len(selected_products) if not matches else 0
    more_note = f"\nY {more_count} títulos más en el catálogo." if more_count > 0 else ""
    return _response(
        f"{chr(10).join(lines)}{more_note}\nLa disponibilidad y los precios son de demostración; confírmalos antes de comprar.",
        "Explorar productos",
        "#productos",
    )


def _service_answer(db: Session) -> dict:
    services = db.scalars(
        select(Servicio)
        .where(Servicio.activo.is_(True))
        .order_by(Servicio.id)
    ).all()
    if not services:
        return _response(
            "No hay servicios publicados en este momento. Consulta con el equipo por WhatsApp.",
            "Consultar por WhatsApp",
            _whatsapp_link("Hola, DAZA GameStore. Quiero consultar los servicios disponibles."),
        )

    lines = []
    for service in services:
        features = service.caracteristicas_json
        try:
            parsed_features = json.loads(features)
        except (json.JSONDecodeError, TypeError) as error:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Las características guardadas para este servicio no son válidas.",
            ) from error
        if not isinstance(parsed_features, list) or not all(
            isinstance(feature, str) for feature in parsed_features
        ):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Las características guardadas para este servicio no son válidas.",
            )
        price = (
            f"Precio: {_format_cop(service.precio_centavos // 100)}."
            if service.precio_centavos is not None
            else "Precio: no publicado."
        )
        lines.append(
            f"• {service.nombre}: {service.descripcion} "
            f"Características: {', '.join(parsed_features)}. {price} "
            f"Condiciones: {service.condiciones}"
        )
    return _response(
        f"{chr(10).join(lines)}\nSon servicios de demostración; confirma sus condiciones con el equipo.",
        "Consultar servicios",
        "#servicios",
    )


def _order_answer(
    question: str,
    user_id: int | None,
    can_view_orders: bool,
    db: Session,
) -> dict:
    if not can_view_orders:
        return _response(
            "La consulta de pedidos está desactivada por el administrador.",
            "Ver productos",
            "#productos",
        )
    if user_id is None:
        return _response(
            "Para proteger tu información, solo puedo consultar pedidos de una cuenta autenticada. Inicia sesión y vuelve a preguntarme.",
            "Iniciar sesión",
            "#login",
        )
    if db.get(Usuario, user_id) is None:
        return _response(
            "Tu cuenta ya no está disponible. Inicia sesión nuevamente para consultar tus pedidos.",
            "Iniciar sesión",
            "#login",
        )

    orders = db.scalars(
        select(OrdenPago)
        .where(OrdenPago.usuario_id == user_id)
        .order_by(OrdenPago.fecha_creacion.desc())
    ).all()
    if not orders:
        return _response(
            "No encuentro pedidos asociados a tu cuenta todavía.",
            "Ver productos",
            "#productos",
        )

    normalized_question = _normalize(question)
    order = next(
        (
            item for item in orders
            if _normalize(item.referencia) in normalized_question
        ),
        None,
    )
    selected_orders = [order] if order else orders[:3]
    lines = [
        f"• {item.referencia}: pedido "
        f"{ORDER_STATUSES.get(item.estado_pedido, item.estado_pedido)}; pago "
        f"{PAYMENT_STATUSES.get(item.estado, item.estado)}; "
        f"{_format_cop(item.monto_centavos // 100)}"
        for item in selected_orders
    ]
    return _response(
        f"{chr(10).join(lines)}",
        "Ver historial completo",
        "#mis-pedidos",
    )


def _simulated_general_answer(question: str, history: list | None = None) -> dict:
    normalized_question = _normalize(question)
    if re.search(r"\b(hola|buenas|buenos dias|buenas tardes|buenas noches)\b", normalized_question):
        answer = (
            "¡Hola! Estoy funcionando en modo simulado. Puedo conversar y ayudarte "
            "a explorar ideas; ¿sobre qué tema te gustaría hablar?"
        )
    elif re.search(r"\b(gracias|muchas gracias|te agradezco)\b", normalized_question):
        answer = "¡Con gusto! ¿Quieres seguir conversando o necesitas ayuda con algo de la tienda?"
    elif re.search(r"\b(quien eres|como funcionas)\b", normalized_question):
        answer = (
            "Soy el asistente virtual de DAZA GameStore. En este momento uso un "
            "modo simulado local, así que puedo mantener una conversación sencilla, "
            "pero no consulto fuentes externas ni verifico datos generales."
        )
    elif re.search(r"\b(recomiendame|recomendacion|que me recomiendas|sugiereme)\b", normalized_question):
        answer = (
            "Puedo ayudarte a comparar opciones. Cuéntame qué te gusta, qué buscas "
            "y qué aspectos son más importantes para ti."
        )
    else:
        previous_user_message = next(
            (
                item.texto.strip()
                for item in reversed(history or [])
                if item.rol == "user" and item.texto.strip()
            ),
            None,
        )
        context = (
            f"Retomando lo que comentabas —«{previous_user_message}»—, "
            if previous_user_message
            else ""
        )
        answer = (
            f"{context}entiendo que quieres hablar de «{question}». Estoy en modo "
            "simulado: puedo ayudarte a ordenar ideas y explorar opciones, pero "
            "no verifico datos externos. ¿Qué parte del tema te interesa revisar primero?"
        )
    return _response(answer)


def _general_answer(question: str, history: list | None = None) -> dict:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return _simulated_general_answer(question, history)

    model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{quote(model, safe='')}:generateContent"
    )
    contents = []
    for item in history or []:
        role = "model" if item.rol == "assistant" else "user"
        text = item.texto.strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": question}]})

    payload = {
        "systemInstruction": {
            "parts": [{
                "text": (
                    "Eres el asistente de DAZA GameStore. Responde en español, "
                    "de forma clara, amable y breve. Puedes conversar sobre "
                    "temas generales y mantener el contexto de esta conversación. "
                    "No inventes precios, disponibilidad, "
                    "pedidos, políticas ni datos comerciales de la tienda; "
                    "indica que no tienes esa información y sugiere contactar "
                    "al equipo."
                ),
            }],
        },
        "contents": contents,
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 512},
    }
    request = Request(
        f"{endpoint}?key={quote(api_key, safe='')}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=15) as response:
            result = json.loads(response.read())
    except HTTPError as error:
        logger.error("Gemini rechazó la consulta (HTTP %s).", error.code)
        error.close()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="El servicio de chat no pudo procesar la consulta.",
        ) from error
    except (URLError, TimeoutError, OSError) as error:
        logger.exception("No se pudo conectar con el servicio de chat.")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="No fue posible conectar con el servicio de chat. Inténtalo más tarde.",
        ) from error
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        logger.exception("Gemini devolvió una respuesta JSON no válida.")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="El servicio de chat devolvió una respuesta no válida.",
        ) from error

    try:
        answer = result["candidates"][0]["content"]["parts"][0]["text"].strip()
    except (KeyError, IndexError, TypeError, AttributeError) as error:
        logger.error("Gemini devolvió una respuesta sin texto.")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="El servicio de chat no devolvió una respuesta utilizable.",
        ) from error
    if not answer:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="El servicio de chat devolvió una respuesta vacía.",
        )
    return _response(answer[:4000])


@router.get(
    "/faqs",
    dependencies=[Depends(require_customer_feature("chatbot"))],
)
def consultar_preguntas_frecuentes():
    return {"preguntas_frecuentes": FAQS}


@router.post(
    "/consultas",
    response_model=ChatbotRespuesta,
    dependencies=[Depends(require_customer_feature("chatbot"))],
)
def procesar_consulta(
    datos: ChatbotConsulta,
    usuario_id: int | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    settings = get_permission_settings(db)
    question = datos.pregunta
    text = _normalize(question)

    if re.search(
        r"\b(estado (de(l)? )?(mis? )?(pedido|pedidos|orden|ordenes)|mis pedidos|seguimiento|rastrear pedido|numero de pedido|pedido [a-z0-9]{8,})\b",
        text,
    ):
        return _order_answer(
            question,
            usuario_id,
            settings.cliente_historial_pedidos,
            db,
        )
    if re.search(r"\b(servicio|servicios|asesoria|recomendacion|acompanamiento)\b", text):
        return _service_answer(db)
    if re.search(r"\b(pago|pagar|pagos|tarjeta|metodo de pago)\b", text):
        return _response(
            "El checkout permite simular la aprobación del pago. No solicita datos de tarjeta ni realiza cobros.",
            "Cómo comprar",
            "#como-comprar",
        )
    if re.search(r"\b(horario|horarios|abren|abierto|cierran|atencion)\b", text):
        return _response(
            "No hay un horario de atención publicado para confirmarte. Escríbenos por WhatsApp para consultar disponibilidad.",
            "Preguntar por WhatsApp",
            _whatsapp_link("Hola, DAZA GameStore. ¿Me comparten su horario de atención?"),
        )
    if re.search(r"\b(ubicacion|direccion|donde estan|donde queda|localizacion|sede)\b", text):
        return _response(
            "La web muestra un punto de ubicación de referencia en el mapa, pero no publica una dirección postal confirmada. Verifica con el equipo antes de desplazarte.",
            "Ver mapa de referencia",
            STORE_LOCATION_URL,
        )
    if re.search(r"\b(contacto|contactar|whatsapp|telefono|llamar)\b", text):
        return _response(
            f"Puedes contactar a DAZA GameStore por WhatsApp al +{WHATSAPP_PHONE}.",
            "Abrir WhatsApp",
            _whatsapp_link("Hola, DAZA GameStore. Tengo una consulta."),
        )
    if re.search(r"\b(comprar|compra|checkout|carrito|proceso de compra|como hago una compra)\b", text):
        return _response(
            "Explora el catálogo, agrega productos al carrito e inicia sesión para continuar. En el checkout confirma tus datos y el total; después puedes confirmar el pago simulado. Luego consulta el pedido en “Mis pedidos”. No se realiza ningún cobro.",
            "Ir al catálogo",
            "#productos",
        )
    if re.search(r"\b(quienes son|empresa|tienda|daza|informacion general|sobre ustedes)\b", text):
        return _response(
            "DAZA GameStore publica un catálogo de videojuegos para PS5, detalles de productos y servicios informativos. La disponibilidad, los precios y las condiciones comerciales deben confirmarse directamente con el equipo.",
            "Conocer la tienda",
            "#quienes-somos",
        )
    if re.search(
        r"\b(producto|productos|juego|juegos|catalogo|precio|precios|cuesta|vale|disponible|disponibilidad|tienen|venden|caracteristicas|descripcion|genero|plataforma)\b",
        text,
    ):
        return _product_answer(question, db)

    return _general_answer(question, datos.historial)
