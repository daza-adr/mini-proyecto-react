import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import EstadoCatalogo, Servicio, Videojuego


DEFAULT_VIDEOJUEGOS = (
    {
        "nombre": "Astro Bot",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Plataformas · Aventura",
        "anio": 2024,
        "descripcion": "Acompaña a Astro en una aventura de plataformas por mundos llenos de secretos.",
        "imagen_url": "asset:astro-bot",
        "precio_referencia": 299900,
        "precio_tienda": 229900,
        "copias": "Sin cifra pública incluida",
    },
    {
        "nombre": "Demon's Souls",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Acción · RPG",
        "anio": 2020,
        "descripcion": "Un desafiante remake de acción y rol ambientado en el reino de Boletaria.",
        "imagen_url": "asset:demons-souls",
        "precio_referencia": 299900,
        "precio_tienda": 219900,
        "copias": "Sin cifra pública incluida",
    },
    {
        "nombre": "Ratchet & Clank: Rift Apart",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Acción · Plataformas",
        "anio": 2021,
        "descripcion": "Ratchet y Clank viajan entre dimensiones en una aventura de acción y plataformas.",
        "imagen_url": "asset:ratchet-rift-apart",
        "precio_referencia": 279900,
        "precio_tienda": 199900,
        "copias": "Más de 1,1 millones",
        "ventas_fecha": "Cifra reportada en 2021",
    },
    {
        "nombre": "Returnal",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Acción · Ciencia ficción",
        "anio": 2021,
        "descripcion": "Una astronauta queda atrapada en un planeta cambiante y revive un ciclo de supervivencia.",
        "imagen_url": "asset:returnal",
        "precio_referencia": 279900,
        "precio_tienda": 189900,
        "copias": "Sin cifra pública incluida",
    },
    {
        "nombre": "Marvel's Spider-Man 2",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Acción · Aventura",
        "anio": 2023,
        "descripcion": "Peter Parker y Miles Morales protegen Nueva York frente a nuevas amenazas.",
        "imagen_url": "asset:spiderman-2",
        "precio_referencia": 299900,
        "precio_tienda": 239900,
        "copias": "Más de 11 millones",
        "ventas_fecha": "Cifra reportada en 2024",
    },
    {
        "nombre": "Stellar Blade",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Acción · Ciencia ficción",
        "anio": 2024,
        "descripcion": "Eve lucha por recuperar la Tierra en una aventura de acción de ciencia ficción.",
        "imagen_url": "asset:stellar-blade",
        "precio_referencia": 299900,
        "precio_tienda": 229900,
        "copias": "Más de 3 millones",
        "ventas_fecha": "Cifra reportada en 2025",
    },
    {
        "nombre": "Rise of the Ronin",
        "plataforma": "Exclusivo de consola · PS5",
        "genero": "Acción · RPG",
        "anio": 2024,
        "descripcion": "Un RPG de acción ambientado en Japón durante los últimos años del periodo Edo.",
        "imagen_url": "asset:rise-of-the-ronin",
        "precio_referencia": 299900,
        "precio_tienda": 219900,
        "copias": "Sin cifra pública incluida",
    },
    {
        "nombre": "Grand Theft Auto VI (GTA 6)",
        "plataforma": "PS5 · También disponible en Xbox Series X|S",
        "genero": "Acción · Mundo abierto",
        "anio": 2026,
        "descripcion": "Jason y Lucia se abren camino en Leonida, un estado de mundo abierto inspirado en Florida.",
        "imagen_url": "asset:gta-vi",
        "precio_referencia": 399900,
        "precio_tienda": 349900,
        "copias": "Sin cifra pública incluida",
        "url_oficial": "https://www.rockstargames.com/VI",
    },
)

DEFAULT_SERVICIOS = (
    {
        "nombre": "Asesoría para elegir tu juego",
        "descripcion": "Orientación de demostración para encontrar un título según tus géneros e intereses.",
        "caracteristicas": [
            "Recomendaciones por género",
            "Información de plataforma",
            "Atención personalizada",
        ],
        "condiciones": "Servicio de ejemplo. La atención, cobertura y disponibilidad deben confirmarse con DAZA GameStore.",
        "icono": "◈",
    },
    {
        "nombre": "Acompañamiento de compra",
        "descripcion": "Ayuda de demostración para resolver preguntas sobre el catálogo y el proceso de compra.",
        "caracteristicas": [
            "Consulta de productos",
            "Información del proceso",
            "Atención a preguntas",
        ],
        "condiciones": "Servicio de ejemplo. No constituye una promesa de entrega, garantía ni soporte técnico.",
        "icono": "⌁",
    },
    {
        "nombre": "Novedades y recomendaciones",
        "descripcion": "Consulta de demostración para conocer novedades y posibles lanzamientos de videojuegos.",
        "caracteristicas": [
            "Novedades del catálogo",
            "Sugerencias de títulos",
            "Consultas por WhatsApp",
        ],
        "condiciones": "Servicio de ejemplo y sin precio publicado. Contenido y condiciones deben confirmarse antes de contratar.",
        "icono": "✳",
    },
)


def seed_videojuegos(db: Session) -> None:
    if db.get(EstadoCatalogo, 1) is not None:
        return

    db.add(EstadoCatalogo(id=1))
    db.add_all(Videojuego(**datos) for datos in DEFAULT_VIDEOJUEGOS)
    db.commit()


def seed_servicios(db: Session) -> None:
    if db.scalar(select(Servicio.id).limit(1)) is not None:
        return

    db.add_all(
        Servicio(
            nombre=service["nombre"],
            descripcion=service["descripcion"],
            caracteristicas_json=json.dumps(
                service["caracteristicas"],
                ensure_ascii=False,
            ),
            condiciones=service["condiciones"],
            icono=service["icono"],
        )
        for service in DEFAULT_SERVICIOS
    )
    db.commit()
